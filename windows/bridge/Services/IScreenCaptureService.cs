using Skywin.Bridge.Contracts;

namespace Skywin.Bridge.Services;

/// <summary>
/// Contract for future Windows Graphics Capture (WGC) integration.
/// </summary>
public interface IScreenCaptureService
{
    bool IsCapturing { get; }

    Task StartCaptureAsync(nint targetWindowHandle, CancellationToken cancellationToken);

    Task StopCaptureAsync();

    Task<CaptureFrameMetadata?> GetLatestFrameMetadataAsync(CancellationToken cancellationToken);
}

/// <summary>
/// Phase 1 placeholder — does not capture screen frames yet.
/// </summary>
public sealed class ScreenCaptureStub : IScreenCaptureService
{
    public bool IsCapturing => false;

    public Task StartCaptureAsync(nint targetWindowHandle, CancellationToken cancellationToken)
    {
        throw new NotImplementedException(
            "Windows Graphics Capture is not implemented in Phase 1."
        );
    }

    public Task StopCaptureAsync() => Task.CompletedTask;

    public Task<CaptureFrameMetadata?> GetLatestFrameMetadataAsync(CancellationToken cancellationToken)
        => Task.FromResult<CaptureFrameMetadata?>(null);
}
