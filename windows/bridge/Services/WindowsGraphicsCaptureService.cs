using System.Runtime.InteropServices;
using System.Text;
using Skywin.Bridge.Contracts;
using Windows.Graphics.Capture;
using Windows.Graphics.DirectX;
using Windows.Graphics.DirectX.Direct3D11;
using Windows.Graphics.Imaging;
using Windows.Storage.Streams;
using WinRT;

namespace Skywin.Bridge.Services;

/// <summary>
/// On-demand Windows Graphics Capture (WGC) service targeting Windows 10/11.
/// Captures single PNG frames with explicit session management and full resource cleanup.
/// Structured so continuous/adaptive capture can plug into the same session lifecycle.
/// </summary>
public sealed class WindowsGraphicsCaptureService : IScreenCaptureService
{
    private const int D3DDriverTypeHardware = 1;
    private const int D3DDriverTypeWarp = 5;
    private const int D3D11CreateDeviceBgraSupport = 0x20;
    private const int D3D11SdkVersion = 7;
    private const int CaptureTimeoutMs = 6000;

    private static readonly Guid GraphicsCaptureItemGuid = new("79C3F95B-31F7-4EC2-A464-632EF5D30760");
    private static readonly Guid DxgiDeviceGuid = new("54EC77FA-1377-44E6-8C32-88FD5F44C84C");

    [ComImport]
    [Guid("3628E81B-3CAC-4C60-B7F4-23CE0E0C3356")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IGraphicsCaptureItemInterop
    {
        [PreserveSig]
        int CreateForWindow(nint window, [In] ref Guid iid, out nint result);

        [PreserveSig]
        int CreateForMonitor(nint monitor, [In] ref Guid iid, out nint result);
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct RECT
    {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct MONITORINFOEXW
    {
        public int cbSize;
        public RECT rcMonitor;
        public RECT rcWork;
        public uint dwFlags;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)]
        public string szDevice;
    }

    [DllImport("d3d11.dll")]
    private static extern int D3D11CreateDevice(
        nint pAdapter,
        int driverType,
        nint software,
        int flags,
        nint pFeatureLevels,
        int featureLevels,
        int sdkVersion,
        out nint ppDevice,
        out int pFeatureLevel,
        out nint ppImmediateContext
    );

    [DllImport("d3d11.dll")]
    private static extern int CreateDirect3D11DeviceFromDXGIDevice(
        nint dxgiDevice,
        out nint graphicsDevice
    );

    [DllImport("user32.dll")]
    private static extern bool IsWindow(nint hWnd);

    [DllImport("user32.dll")]
    private static extern bool IsIconic(nint hWnd);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetWindowTextLengthW(nint hWnd);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetWindowTextW(nint hWnd, StringBuilder lpString, int nMaxCount);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern bool GetMonitorInfoW(nint hMonitor, ref MONITORINFOEXW lpmi);

    private readonly object _lock = new();
    private readonly SemaphoreSlim _captureGate = new(1, 1);
    private CaptureSessionInfo? _activeSession;
    private CaptureFrameMetadata? _latestMetadata;
    private bool _disposed;

    public bool IsSupported
    {
        get
        {
            try
            {
                return GraphicsCaptureSession.IsSupported();
            }
            catch
            {
                return false;
            }
        }
    }

    public bool IsCapturing
    {
        get
        {
            lock (_lock)
            {
                return _activeSession is { IsActive: true };
            }
        }
    }

    public CaptureSessionInfo? ActiveSession
    {
        get
        {
            lock (_lock)
            {
                return _activeSession;
            }
        }
    }

    public Task<CaptureSessionInfo> StartCaptureSessionAsync(
        string targetType,
        nint targetHandle,
        CancellationToken cancellationToken
    )
    {
        ThrowIfDisposed();
        EnsureCaptureSupported();

        string normalizedType = targetType.Trim().ToLowerInvariant();
        string targetTitle = ValidateAndDescribeTarget(normalizedType, targetHandle);

        var session = new CaptureSessionInfo(
            SessionId: $"cap_{Guid.NewGuid():N}"[..16],
            TargetType: normalizedType,
            TargetHandle: targetHandle.ToInt64(),
            TargetHandleHex: $"0x{targetHandle.ToInt64():X}",
            TargetTitle: targetTitle,
            IsActive: true,
            StartedAt: DateTimeOffset.UtcNow
        );

        lock (_lock)
        {
            _activeSession = session;
        }

        Console.WriteLine($"[CAPTURE] Session started: {session.SessionId} ({session.TargetType} {session.TargetHandleHex} '{session.TargetTitle}')");
        return Task.FromResult(session);
    }

    public Task StopCaptureAsync()
    {
        CaptureSessionInfo? previous;
        lock (_lock)
        {
            previous = _activeSession;
            _activeSession = null;
        }

        if (previous is not null)
        {
            Console.WriteLine($"[CAPTURE] Session stopped: {previous.SessionId}");
        }

        return Task.CompletedTask;
    }

    public Task<CaptureFrameMetadata?> GetLatestFrameMetadataAsync(CancellationToken cancellationToken)
    {
        lock (_lock)
        {
            return Task.FromResult(_latestMetadata);
        }
    }

    public async Task<CaptureFrameResult> CaptureSingleFrameAsync(
        string? targetType,
        nint? targetHandle,
        CancellationToken cancellationToken
    )
    {
        ThrowIfDisposed();
        EnsureCaptureSupported();

        await _captureGate.WaitAsync(cancellationToken).ConfigureAwait(false);
        try
        {
            CaptureSessionInfo? session = ActiveSession;
            string resolvedType;
            nint resolvedHandle;

            if (!string.IsNullOrWhiteSpace(targetType) && targetHandle is nint explicitHandle)
            {
                resolvedType = targetType.Trim().ToLowerInvariant();
                resolvedHandle = explicitHandle;
            }
            else if (session is not null)
            {
                resolvedType = session.TargetType;
                resolvedHandle = new nint(session.TargetHandle);
            }
            else
            {
                throw new BridgeOperationException(
                    "CAPTURE_NOT_ACTIVE",
                    "No active capture session and no explicit capture target provided."
                );
            }

            string targetTitle = ValidateAndDescribeTarget(resolvedType, resolvedHandle);

            var (pngBytes, width, height) = await CaptureWithWgcAsync(
                resolvedType,
                resolvedHandle,
                cancellationToken
            ).ConfigureAwait(false);

            var metadata = new CaptureFrameMetadata(
                Width: width,
                Height: height,
                PixelFormat: "B8G8R8A8_UNORM",
                MimeType: "image/png",
                TargetType: resolvedType,
                TargetHandle: resolvedHandle.ToInt64(),
                TargetHandleHex: $"0x{resolvedHandle.ToInt64():X}",
                TargetTitle: targetTitle,
                CaptureMethod: "Windows.Graphics.Capture",
                ByteLength: pngBytes.Length,
                CapturedAt: DateTimeOffset.UtcNow
            );

            lock (_lock)
            {
                _latestMetadata = metadata;
            }

            return new CaptureFrameResult(
                Metadata: metadata,
                ImageBase64: Convert.ToBase64String(pngBytes),
                SessionId: session?.SessionId
            );
        }
        finally
        {
            _captureGate.Release();
        }
    }

    private void EnsureCaptureSupported()
    {
        if (!IsSupported)
        {
            throw new BridgeOperationException(
                "CAPTURE_UNSUPPORTED",
                "Windows Graphics Capture is not supported in the current Windows session."
            );
        }
    }

    private static string ValidateAndDescribeTarget(string targetType, nint targetHandle)
    {
        if (targetHandle == IntPtr.Zero)
        {
            throw new BridgeOperationException("INVALID_REQUEST", "Target handle cannot be zero.");
        }

        if (targetType == "window")
        {
            if (!IsWindow(targetHandle))
            {
                throw new BridgeOperationException(
                    "WINDOW_NOT_FOUND",
                    $"Window handle 0x{targetHandle.ToInt64():X} no longer exists."
                );
            }

            if (IsIconic(targetHandle))
            {
                throw new BridgeOperationException(
                    "WINDOW_MINIMIZED",
                    $"Window 0x{targetHandle.ToInt64():X} is minimized and cannot be captured until restored."
                );
            }

            int len = GetWindowTextLengthW(targetHandle);
            if (len <= 0)
            {
                return $"Window 0x{targetHandle.ToInt64():X}";
            }

            var sb = new StringBuilder(len + 1);
            GetWindowTextW(targetHandle, sb, sb.Capacity);
            return sb.ToString().Trim();
        }

        if (targetType == "monitor")
        {
            var info = new MONITORINFOEXW
            {
                cbSize = Marshal.SizeOf<MONITORINFOEXW>(),
                szDevice = string.Empty,
            };

            if (!GetMonitorInfoW(targetHandle, ref info))
            {
                throw new BridgeOperationException(
                    "MONITOR_NOT_FOUND",
                    $"Monitor handle 0x{targetHandle.ToInt64():X} was not found."
                );
            }

            return string.IsNullOrWhiteSpace(info.szDevice)
                ? $"Monitor 0x{targetHandle.ToInt64():X}"
                : info.szDevice;
        }

        throw new BridgeOperationException(
            "INVALID_REQUEST",
            $"Unsupported target_type '{targetType}'. Expected 'window' or 'monitor'."
        );
    }

    private static async Task<(byte[] PngBytes, int Width, int Height)> CaptureWithWgcAsync(
        string targetType,
        nint targetHandle,
        CancellationToken cancellationToken
    )
    {
        nint d3dDevicePtr = IntPtr.Zero;
        nint d3dContextPtr = IntPtr.Zero;
        nint dxgiDevicePtr = IntPtr.Zero;
        nint winrtDevicePtr = IntPtr.Zero;

        IDirect3DDevice? direct3DDevice = null;
        Direct3D11CaptureFramePool? framePool = null;
        GraphicsCaptureSession? captureSession = null;
        GraphicsCaptureItem? item = null;

        try
        {
            // 1. Create Direct3D 11 device (hardware first, WARP software fallback).
            int hr = D3D11CreateDevice(
                IntPtr.Zero,
                D3DDriverTypeHardware,
                IntPtr.Zero,
                D3D11CreateDeviceBgraSupport,
                IntPtr.Zero,
                0,
                D3D11SdkVersion,
                out d3dDevicePtr,
                out _,
                out d3dContextPtr
            );
            if (hr < 0)
            {
                hr = D3D11CreateDevice(
                    IntPtr.Zero,
                    D3DDriverTypeWarp,
                    IntPtr.Zero,
                    D3D11CreateDeviceBgraSupport,
                    IntPtr.Zero,
                    0,
                    D3D11SdkVersion,
                    out d3dDevicePtr,
                    out _,
                    out d3dContextPtr
                );
                if (hr < 0)
                {
                    throw new BridgeOperationException(
                        "CAPTURE_FAILED",
                        $"Failed to initialize Direct3D11 device (HRESULT 0x{hr:X8})."
                    );
                }
            }

            Guid dxgiGuid = DxgiDeviceGuid;
            hr = Marshal.QueryInterface(d3dDevicePtr, in dxgiGuid, out dxgiDevicePtr);
            if (hr < 0 || dxgiDevicePtr == IntPtr.Zero)
            {
                throw new BridgeOperationException(
                    "CAPTURE_FAILED",
                    $"Failed to query IDXGIDevice (HRESULT 0x{hr:X8})."
                );
            }

            hr = CreateDirect3D11DeviceFromDXGIDevice(dxgiDevicePtr, out winrtDevicePtr);
            if (hr < 0 || winrtDevicePtr == IntPtr.Zero)
            {
                throw new BridgeOperationException(
                    "CAPTURE_FAILED",
                    $"Failed to wrap DXGI device as WinRT IDirect3DDevice (HRESULT 0x{hr:X8})."
                );
            }

            direct3DDevice = MarshalInterface<IDirect3DDevice>.FromAbi(winrtDevicePtr);

            // 2. Build GraphicsCaptureItem for HWND or HMONITOR.
            item = CreateCaptureItem(targetType, targetHandle);
            if (item.Size.Width <= 0 || item.Size.Height <= 0)
            {
                throw new BridgeOperationException(
                    "CAPTURE_FAILED",
                    "Capture target reported empty dimensions (0x0)."
                );
            }

            // 3. Free-threaded frame pool captures on a worker thread without requiring a DispatcherQueue.
            framePool = Direct3D11CaptureFramePool.CreateFreeThreaded(
                direct3DDevice,
                DirectXPixelFormat.B8G8R8A8UIntNormalized,
                1,
                item.Size
            );

            var frameTcs = new TaskCompletionSource<Direct3D11CaptureFrame>(
                TaskCreationOptions.RunContinuationsAsynchronously
            );

            void OnFrameArrived(Direct3D11CaptureFramePool sender, object args)
            {
                Direct3D11CaptureFrame? frame = null;
                try
                {
                    frame = sender.TryGetNextFrame();
                    if (frame is not null && !frameTcs.TrySetResult(frame))
                    {
                        frame.Dispose();
                    }
                }
                catch (Exception ex)
                {
                    frame?.Dispose();
                    frameTcs.TrySetException(ex);
                }
            }

            void OnItemClosed(GraphicsCaptureItem sender, object args)
            {
                frameTcs.TrySetException(new BridgeOperationException(
                    "WINDOW_NOT_FOUND",
                    "Capture target was closed before a frame could be acquired."
                ));
            }

            framePool.FrameArrived += OnFrameArrived;
            item.Closed += OnItemClosed;

            try
            {
                captureSession = framePool.CreateCaptureSession(item);
                captureSession.StartCapture();

                using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
                timeoutCts.CancelAfter(CaptureTimeoutMs);
                using var registration = timeoutCts.Token.Register(() =>
                {
                    frameTcs.TrySetException(new BridgeOperationException(
                        "CAPTURE_FAILED",
                        $"Timed out waiting for a captured frame after {CaptureTimeoutMs}ms."
                    ));
                });

                using Direct3D11CaptureFrame capturedFrame = await frameTcs.Task.ConfigureAwait(false);
                using SoftwareBitmap rawBitmap = await SoftwareBitmap
                    .CreateCopyFromSurfaceAsync(capturedFrame.Surface, BitmapAlphaMode.Premultiplied)
                    .AsTask(cancellationToken)
                    .ConfigureAwait(false);

                int width = rawBitmap.PixelWidth;
                int height = rawBitmap.PixelHeight;
                if (width <= 0 || height <= 0)
                {
                    throw new BridgeOperationException(
                        "CAPTURE_FAILED",
                        "Captured frame contained invalid pixel dimensions."
                    );
                }

                byte[] pngBytes = await EncodePngAsync(rawBitmap, cancellationToken).ConfigureAwait(false);
                return (pngBytes, width, height);
            }
            finally
            {
                framePool.FrameArrived -= OnFrameArrived;
                item.Closed -= OnItemClosed;
            }
        }
        catch (BridgeOperationException)
        {
            throw;
        }
        catch (Exception ex)
        {
            throw new BridgeOperationException(
                "CAPTURE_FAILED",
                $"Windows Graphics Capture failed: {ex.Message}",
                ex
            );
        }
        finally
        {
            captureSession?.Dispose();
            framePool?.Dispose();
            direct3DDevice?.Dispose();

            if (winrtDevicePtr != IntPtr.Zero) Marshal.Release(winrtDevicePtr);
            if (dxgiDevicePtr != IntPtr.Zero) Marshal.Release(dxgiDevicePtr);
            if (d3dContextPtr != IntPtr.Zero) Marshal.Release(d3dContextPtr);
            if (d3dDevicePtr != IntPtr.Zero) Marshal.Release(d3dDevicePtr);
        }
    }

    private static GraphicsCaptureItem CreateCaptureItem(string targetType, nint targetHandle)
    {
        var factory = GraphicsCaptureItem.As<IGraphicsCaptureItemInterop>();
        Guid itemGuid = GraphicsCaptureItemGuid;
        nint itemPtr;
        int hr = targetType == "window"
            ? factory.CreateForWindow(targetHandle, ref itemGuid, out itemPtr)
            : factory.CreateForMonitor(targetHandle, ref itemGuid, out itemPtr);

        if (hr < 0 || itemPtr == IntPtr.Zero)
        {
            throw new BridgeOperationException(
                "CAPTURE_FAILED",
                $"IGraphicsCaptureItemInterop failed for {targetType} 0x{targetHandle.ToInt64():X} (HRESULT 0x{hr:X8})."
            );
        }

        try
        {
            return GraphicsCaptureItem.FromAbi(itemPtr);
        }
        finally
        {
            Marshal.Release(itemPtr);
        }
    }

    private static async Task<byte[]> EncodePngAsync(SoftwareBitmap bitmap, CancellationToken cancellationToken)
    {
        using var stream = new InMemoryRandomAccessStream();
        BitmapEncoder encoder = await BitmapEncoder
            .CreateAsync(BitmapEncoder.PngEncoderId, stream)
            .AsTask(cancellationToken)
            .ConfigureAwait(false);

        encoder.SetSoftwareBitmap(bitmap);
        await encoder.FlushAsync().AsTask(cancellationToken).ConfigureAwait(false);

        ulong size = stream.Size;
        if (size == 0 || size > int.MaxValue)
        {
            throw new BridgeOperationException("CAPTURE_FAILED", "Encoded PNG stream was empty or exceeded size limit.");
        }

        stream.Seek(0);
        var bytes = new byte[(int)size];
        using var reader = new DataReader(stream);
        await reader.LoadAsync((uint)bytes.Length).AsTask(cancellationToken).ConfigureAwait(false);
        reader.ReadBytes(bytes);
        return bytes;
    }

    private void ThrowIfDisposed()
    {
        ObjectDisposedException.ThrowIf(_disposed, this);
    }

    public void Dispose()
    {
        if (_disposed)
        {
            return;
        }
        _disposed = true;
        lock (_lock)
        {
            _activeSession = null;
        }
        _captureGate.Dispose();
    }
}
