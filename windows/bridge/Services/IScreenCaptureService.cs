using Skywin.Bridge.Contracts;

namespace Skywin.Bridge.Services;

/// <summary>
/// Contract for Windows Graphics Capture (WGC) sessions and on-demand frame capture.
/// Designed so continuous/adaptive streaming can extend the same session lifecycle.
/// </summary>
public interface IScreenCaptureService : IDisposable
{
    bool IsSupported { get; }

    bool IsCapturing { get; }

    CaptureSessionInfo? ActiveSession { get; }

    Task<CaptureSessionInfo> StartCaptureSessionAsync(
        string targetType,
        nint targetHandle,
        CancellationToken cancellationToken
    );

    Task StopCaptureAsync();

    Task<CaptureFrameResult> CaptureSingleFrameAsync(
        string? targetType,
        nint? targetHandle,
        CancellationToken cancellationToken
    );

    Task<CaptureFrameMetadata?> GetLatestFrameMetadataAsync(CancellationToken cancellationToken);
}

/// <summary>
/// Phase 1 placeholder retained for non-capture unit tests.
/// </summary>
public sealed class ScreenCaptureStub : IScreenCaptureService
{
    public bool IsSupported => false;

    public bool IsCapturing => false;

    public CaptureSessionInfo? ActiveSession => null;

    public Task<CaptureSessionInfo> StartCaptureSessionAsync(
        string targetType,
        nint targetHandle,
        CancellationToken cancellationToken
    ) => throw new BridgeOperationException(
        "CAPTURE_UNSUPPORTED",
        "Windows Graphics Capture stub does not perform live screen capture."
    );

    public Task StopCaptureAsync() => Task.CompletedTask;

    public Task<CaptureFrameResult> CaptureSingleFrameAsync(
        string? targetType,
        nint? targetHandle,
        CancellationToken cancellationToken
    ) => throw new BridgeOperationException(
        "CAPTURE_UNSUPPORTED",
        "Windows Graphics Capture stub does not perform live screen capture."
    );

    public Task<CaptureFrameMetadata?> GetLatestFrameMetadataAsync(CancellationToken cancellationToken)
        => Task.FromResult<CaptureFrameMetadata?>(null);

    public void Dispose()
    {
    }
}
