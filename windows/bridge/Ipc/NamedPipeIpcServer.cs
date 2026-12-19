using System.Buffers.Binary;
using System.IO.Pipes;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Skywin.Bridge.Contracts;
using Skywin.Bridge.Services;

namespace Skywin.Bridge.Ipc;

/// <summary>
/// Secure local named-pipe IPC server using 4-byte little-endian length-prefixed
/// UTF-8 JSON framing. Access is restricted to the current Windows user SID.
/// </summary>
public sealed class NamedPipeIpcServer
{
    public const string DefaultPipeName = "skywin-bridge-v1";
    private const int MaxRequestBytes = 64 * 1024;
    private const int MaxResponseBytes = 32 * 1024 * 1024;

    private static readonly Regex SafePipeNameRegex = new(
        @"^[a-zA-Z0-9._-]{3,64}$",
        RegexOptions.Compiled
    );

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
        PropertyNameCaseInsensitive = true,
        DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.Never,
    };

    private readonly string _pipeName;
    private readonly IpcCommandDispatcher _dispatcher;
    private int _clientConnected;

    public bool IsClientConnected => Volatile.Read(ref _clientConnected) == 1;

    public string PipeName => _pipeName;

    public NamedPipeIpcServer(string pipeName, IpcCommandDispatcher dispatcher)
    {
        if (!SafePipeNameRegex.IsMatch(pipeName))
        {
            throw new ArgumentException(
                $"Invalid pipe name '{pipeName}'. Only alphanumeric characters, '.', '_', and '-' (3-64 chars) are allowed.",
                nameof(pipeName)
            );
        }

        _pipeName = pipeName;
        _dispatcher = dispatcher;
    }

    /// <summary>
    /// Runs the accept loop until cancellation is requested.
    /// Supports clean client disconnect and automatic reconnection.
    /// </summary>
    public async Task RunAsync(CancellationToken cancellationToken)
    {
        Console.WriteLine($"[IPC] Listening on \\\\.\\pipe\\{_pipeName} (current user only, read-only protocol v{IpcResponse.CurrentProtocolVersion})");

        while (!cancellationToken.IsCancellationRequested)
        {
            using var pipe = CreateSecurePipeServer();
            try
            {
                await pipe.WaitForConnectionAsync(cancellationToken).ConfigureAwait(false);
                Volatile.Write(ref _clientConnected, 1);
                Console.WriteLine("[IPC] Client connected.");

                await HandleClientAsync(pipe, cancellationToken).ConfigureAwait(false);
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                break;
            }
            catch (IOException ex)
            {
                Console.WriteLine($"[IPC] Pipe I/O closed: {ex.Message}");
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine($"[IPC] Server error: {ex.Message}");
                await Task.Delay(250, cancellationToken).ConfigureAwait(false);
            }
            finally
            {
                if (Interlocked.Exchange(ref _clientConnected, 0) == 1)
                {
                    Console.WriteLine("[IPC] Client disconnected. Ready for reconnection.");
                }
            }
        }

        Console.WriteLine("[IPC] Server stopped.");
    }

    private NamedPipeServerStream CreateSecurePipeServer()
    {
        var pipeSecurity = new PipeSecurity();
        var currentUser = WindowsIdentity.GetCurrent().User
            ?? throw new InvalidOperationException("Unable to resolve current Windows user SID for named-pipe ACL.");

        // Allow only the current interactive user full read/write pipe access.
        pipeSecurity.AddAccessRule(
            new PipeAccessRule(
                currentUser,
                PipeAccessRights.ReadWrite | PipeAccessRights.CreateNewInstance,
                AccessControlType.Allow
            )
        );

        // Explicitly deny network logons.
        var networkSid = new SecurityIdentifier(WellKnownSidType.NetworkSid, null);
        pipeSecurity.AddAccessRule(
            new PipeAccessRule(
                networkSid,
                PipeAccessRights.FullControl,
                AccessControlType.Deny
            )
        );

        return NamedPipeServerStreamAcl.Create(
            pipeName: _pipeName,
            direction: PipeDirection.InOut,
            maxNumberOfServerInstances: 1,
            transmissionMode: PipeTransmissionMode.Byte,
            options: PipeOptions.Asynchronous,
            inBufferSize: 64 * 1024,
            outBufferSize: 256 * 1024,
            pipeSecurity: pipeSecurity
        );
    }

    private async Task HandleClientAsync(NamedPipeServerStream pipe, CancellationToken cancellationToken)
    {
        while (pipe.IsConnected && !cancellationToken.IsCancellationRequested)
        {
            byte[]? payload = await ReadFrameAsync(pipe, cancellationToken).ConfigureAwait(false);
            if (payload is null)
            {
                // Clean EOF from client disconnect.
                break;
            }

            IpcResponse response = await ProcessMessageAsync(payload, cancellationToken).ConfigureAwait(false);
            await WriteFrameAsync(pipe, response, cancellationToken).ConfigureAwait(false);
        }
    }

    private async Task<IpcResponse> ProcessMessageAsync(byte[] payload, CancellationToken cancellationToken)
    {
        IpcRequest? request;
        try
        {
            request = JsonSerializer.Deserialize<IpcRequest>(payload, JsonOptions);
        }
        catch (JsonException ex)
        {
            return IpcResponse.Failure("unknown", "INVALID_REQUEST", $"Malformed JSON request: {ex.Message}");
        }

        if (request is null)
        {
            return IpcResponse.Failure("unknown", "INVALID_REQUEST", "Empty request payload.");
        }

        var requestId = string.IsNullOrWhiteSpace(request.RequestId) ? "unknown" : request.RequestId.Trim();
        if (requestId.Length > 128)
        {
            return IpcResponse.Failure("unknown", "INVALID_REQUEST", "request_id exceeds 128 characters.");
        }

        if (!string.Equals(request.ProtocolVersion, IpcResponse.CurrentProtocolVersion, StringComparison.Ordinal))
        {
            return IpcResponse.Failure(
                requestId,
                "UNSUPPORTED_PROTOCOL",
                $"Unsupported protocol_version '{request.ProtocolVersion}'. Expected '{IpcResponse.CurrentProtocolVersion}'."
            );
        }

        if (string.IsNullOrWhiteSpace(request.Command))
        {
            return IpcResponse.Failure(requestId, "INVALID_REQUEST", "command field is required.");
        }

        return await _dispatcher.DispatchAsync(request with { RequestId = requestId }, cancellationToken)
            .ConfigureAwait(false);
    }

    private static async Task<byte[]?> ReadFrameAsync(Stream stream, CancellationToken cancellationToken)
    {
        var header = new byte[4];
        int headerRead = await ReadExactAsync(stream, header, cancellationToken).ConfigureAwait(false);
        if (headerRead == 0)
        {
            return null;
        }
        if (headerRead < 4)
        {
            throw new IOException("Truncated IPC frame header.");
        }

        int length = BinaryPrimitives.ReadInt32LittleEndian(header);
        if (length <= 0 || length > MaxRequestBytes)
        {
            throw new IOException($"Invalid IPC request frame length: {length} bytes (max {MaxRequestBytes}).");
        }

        var buffer = new byte[length];
        int bodyRead = await ReadExactAsync(stream, buffer, cancellationToken).ConfigureAwait(false);
        if (bodyRead < length)
        {
            throw new IOException($"Truncated IPC request payload ({bodyRead}/{length} bytes).");
        }

        return buffer;
    }

    private static async Task<int> ReadExactAsync(Stream stream, byte[] buffer, CancellationToken cancellationToken)
    {
        int totalRead = 0;
        while (totalRead < buffer.Length)
        {
            int read = await stream.ReadAsync(buffer.AsMemory(totalRead, buffer.Length - totalRead), cancellationToken)
                .ConfigureAwait(false);
            if (read == 0)
            {
                return totalRead;
            }
            totalRead += read;
        }
        return totalRead;
    }

    private static async Task WriteFrameAsync(Stream stream, IpcResponse response, CancellationToken cancellationToken)
    {
        byte[] jsonBytes = JsonSerializer.SerializeToUtf8Bytes(response, JsonOptions);
        if (jsonBytes.Length > MaxResponseBytes)
        {
            var fallback = IpcResponse.Failure(
                response.RequestId,
                "RESPONSE_TOO_LARGE",
                $"Response payload ({jsonBytes.Length} bytes) exceeds max limit ({MaxResponseBytes} bytes)."
            );
            jsonBytes = JsonSerializer.SerializeToUtf8Bytes(fallback, JsonOptions);
        }

        var header = new byte[4];
        BinaryPrimitives.WriteInt32LittleEndian(header, jsonBytes.Length);

        await stream.WriteAsync(header, cancellationToken).ConfigureAwait(false);
        await stream.WriteAsync(jsonBytes, cancellationToken).ConfigureAwait(false);
        await stream.FlushAsync(cancellationToken).ConfigureAwait(false);
    }
}
