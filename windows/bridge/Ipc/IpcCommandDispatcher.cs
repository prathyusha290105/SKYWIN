using System.Text.Json;
using Skywin.Bridge.Contracts;
using Skywin.Bridge.Services;

namespace Skywin.Bridge.Ipc;

/// <summary>
/// Strictly allowlisted dispatcher for Phase 2 read-only perception commands.
/// Arbitrary operations, shell execution, and input injection are forbidden.
/// </summary>
public sealed class IpcCommandDispatcher
{
    public const string BridgeVersion = "0.2.0";

    private readonly IWindowEnumerator _windowEnumerator;
    private readonly IScreenCaptureService _screenCapture;
    private readonly IInputControlService _inputControl;
    private readonly EmergencyStopService _emergencyStop;
    private readonly Func<bool> _isClientConnected;

    public IpcCommandDispatcher(
        IWindowEnumerator windowEnumerator,
        IScreenCaptureService screenCapture,
        IInputControlService inputControl,
        EmergencyStopService emergencyStop,
        Func<bool> isClientConnected)
    {
        _windowEnumerator = windowEnumerator;
        _screenCapture = screenCapture;
        _inputControl = inputControl;
        _emergencyStop = emergencyStop;
        _isClientConnected = isClientConnected;
    }

    public async Task<IpcResponse> DispatchAsync(IpcRequest request, CancellationToken cancellationToken)
    {
        string command = request.Command.Trim().ToLowerInvariant();
        try
        {
            return command switch
            {
                "ping" => HandlePing(request.RequestId),
                "get_status" => HandleGetStatus(request.RequestId),
                "enumerate_windows" => await HandleEnumerateWindowsAsync(request.RequestId, cancellationToken).ConfigureAwait(false),
                "enumerate_monitors" => await HandleEnumerateMonitorsAsync(request.RequestId, cancellationToken).ConfigureAwait(false),
                "start_capture_session" => await HandleStartCaptureAsync(request, cancellationToken).ConfigureAwait(false),
                "stop_capture_session" => await HandleStopCaptureAsync(request.RequestId).ConfigureAwait(false),
                "capture_frame" => await HandleCaptureFrameAsync(request, cancellationToken).ConfigureAwait(false),
                _ => IpcResponse.Failure(
                    request.RequestId,
                    "UNKNOWN_COMMAND",
                    $"Command '{request.Command}' is not permitted or does not exist in Phase 2 read-only bridge."
                ),
            };
        }
        catch (BridgeOperationException ex)
        {
            return IpcResponse.Failure(request.RequestId, ex.ErrorCode, ex.Message);
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[IPC] Command '{command}' failed: {ex.GetType().Name}: {ex.Message}");
            return IpcResponse.Failure(request.RequestId, "INTERNAL_ERROR", ex.Message);
        }
    }

    private IpcResponse HandlePing(string requestId)
    {
        return IpcResponse.Success(requestId, new
        {
            pong = true,
            version = BridgeVersion,
            read_only = true,
            timestamp = DateTimeOffset.UtcNow,
        });
    }

    private IpcResponse HandleGetStatus(string requestId)
    {
        CaptureSessionInfo? session = _screenCapture.ActiveSession;
        var status = new BridgeStatus(
            Version: BridgeVersion,
            IsConnectedToAgent: _isClientConnected(),
            ScreenCaptureActive: _screenCapture.IsCapturing,
            InputControlEnabled: _inputControl.IsEnabled,
            EmergencyStopActive: _emergencyStop.IsTriggered,
            Timestamp: DateTimeOffset.UtcNow,
            ActiveCaptureSessionId: session?.SessionId,
            ActiveCaptureTargetType: session?.TargetType,
            ActiveCaptureTargetHandle: session?.TargetHandleHex,
            ActiveCaptureTargetTitle: session?.TargetTitle,
            WindowsGraphicsCaptureSupported: _screenCapture.IsSupported
        );

        return IpcResponse.Success(requestId, status);
    }

    private async Task<IpcResponse> HandleEnumerateWindowsAsync(string requestId, CancellationToken cancellationToken)
    {
        IReadOnlyList<WindowDescriptor> windows = await _windowEnumerator
            .EnumerateVisibleWindowsAsync(cancellationToken)
            .ConfigureAwait(false);

        WindowDescriptor? activeWindow = windows.FirstOrDefault(w => w.IsActive);
        return IpcResponse.Success(requestId, new
        {
            windows,
            active_window = activeWindow,
            count = windows.Count,
            timestamp = DateTimeOffset.UtcNow,
        });
    }

    private async Task<IpcResponse> HandleEnumerateMonitorsAsync(string requestId, CancellationToken cancellationToken)
    {
        IReadOnlyList<MonitorDescriptor> monitors = await _windowEnumerator
            .EnumerateMonitorsAsync(cancellationToken)
            .ConfigureAwait(false);

        return IpcResponse.Success(requestId, new
        {
            monitors,
            count = monitors.Count,
            timestamp = DateTimeOffset.UtcNow,
        });
    }

    private async Task<IpcResponse> HandleStartCaptureAsync(IpcRequest request, CancellationToken cancellationToken)
    {
        if (_emergencyStop.IsTriggered)
        {
            return IpcResponse.Failure(
                request.RequestId,
                "EMERGENCY_STOP_ACTIVE",
                "Emergency stop is active. Reset stop state before starting capture."
            );
        }

        if (!TryGetBool(request.Params, "user_activated", out bool userActivated) || !userActivated)
        {
            return IpcResponse.Failure(
                request.RequestId,
                "INVALID_REQUEST",
                "Screen capture requires explicit activation (params.user_activated = true)."
            );
        }

        string targetType = GetString(request.Params, "target_type")?.ToLowerInvariant() ?? string.Empty;
        if (targetType is not ("window" or "monitor"))
        {
            return IpcResponse.Failure(
                request.RequestId,
                "INVALID_REQUEST",
                "params.target_type must be 'window' or 'monitor'."
            );
        }

        if (!TryGetHandle(request.Params, "target_handle", out nint handle))
        {
            return IpcResponse.Failure(
                request.RequestId,
                "INVALID_REQUEST",
                "params.target_handle must be a valid non-zero handle integer or hex string."
            );
        }

        CaptureSessionInfo session = await _screenCapture
            .StartCaptureSessionAsync(targetType, handle, cancellationToken)
            .ConfigureAwait(false);

        return IpcResponse.Success(request.RequestId, session);
    }

    private async Task<IpcResponse> HandleStopCaptureAsync(string requestId)
    {
        await _screenCapture.StopCaptureAsync().ConfigureAwait(false);
        return IpcResponse.Success(requestId, new
        {
            stopped = true,
            screen_capture_active = _screenCapture.IsCapturing,
            timestamp = DateTimeOffset.UtcNow,
        });
    }

    private async Task<IpcResponse> HandleCaptureFrameAsync(IpcRequest request, CancellationToken cancellationToken)
    {
        if (_emergencyStop.IsTriggered)
        {
            return IpcResponse.Failure(
                request.RequestId,
                "EMERGENCY_STOP_ACTIVE",
                "Emergency stop is active. Frame capture is blocked."
            );
        }

        string? targetType = GetString(request.Params, "target_type")?.ToLowerInvariant();
        nint? targetHandle = null;
        if (request.Params is JsonElement p && p.ValueKind == JsonValueKind.Object && p.TryGetProperty("target_handle", out var handleProp) && handleProp.ValueKind != JsonValueKind.Null)
        {
            if (!TryGetHandle(request.Params, "target_handle", out nint parsedHandle))
            {
                return IpcResponse.Failure(
                    request.RequestId,
                    "INVALID_REQUEST",
                    "params.target_handle must be a valid non-zero handle integer or hex string."
                );
            }
            targetHandle = parsedHandle;
        }

        bool explicitActivation = TryGetBool(request.Params, "user_activated", out bool ua) && ua;
        if (!_screenCapture.IsCapturing && !explicitActivation)
        {
            return IpcResponse.Failure(
                request.RequestId,
                "CAPTURE_NOT_ACTIVE",
                "No capture session is active. Start a capture session or pass user_activated=true."
            );
        }

        CaptureFrameResult result = await _screenCapture
            .CaptureSingleFrameAsync(targetType, targetHandle, cancellationToken)
            .ConfigureAwait(false);

        return IpcResponse.Success(request.RequestId, result);
    }

    private static string? GetString(JsonElement? paramsElement, string propertyName)
    {
        if (paramsElement is not JsonElement obj || obj.ValueKind != JsonValueKind.Object)
        {
            return null;
        }
        return obj.TryGetProperty(propertyName, out JsonElement prop) && prop.ValueKind == JsonValueKind.String
            ? prop.GetString()
            : null;
    }

    private static bool TryGetBool(JsonElement? paramsElement, string propertyName, out bool value)
    {
        value = false;
        if (paramsElement is not JsonElement obj || obj.ValueKind != JsonValueKind.Object)
        {
            return false;
        }
        if (obj.TryGetProperty(propertyName, out JsonElement prop) && (prop.ValueKind == JsonValueKind.True || prop.ValueKind == JsonValueKind.False))
        {
            value = prop.GetBoolean();
            return true;
        }
        return false;
    }

    private static bool TryGetHandle(JsonElement? paramsElement, string propertyName, out nint handle)
    {
        handle = IntPtr.Zero;
        if (paramsElement is not JsonElement obj || obj.ValueKind != JsonValueKind.Object)
        {
            return false;
        }
        if (!obj.TryGetProperty(propertyName, out JsonElement prop))
        {
            return false;
        }

        if (prop.ValueKind == JsonValueKind.Number && prop.TryGetInt64(out long numeric) && numeric != 0)
        {
            handle = new nint(numeric);
            return true;
        }

        if (prop.ValueKind == JsonValueKind.String)
        {
            string? text = prop.GetString()?.Trim();
            if (string.IsNullOrEmpty(text))
            {
                return false;
            }
            if (text.StartsWith("0x", StringComparison.OrdinalIgnoreCase))
            {
                if (long.TryParse(text[2..], System.Globalization.NumberStyles.HexNumber, null, out long hexVal) && hexVal != 0)
                {
                    handle = new nint(hexVal);
                    return true;
                }
            }
            else if (long.TryParse(text, out long decVal) && decVal != 0)
            {
                handle = new nint(decVal);
                return true;
            }
        }

        return false;
    }
}
