namespace Skywin.Bridge.Contracts;

/// <summary>
/// Read-only status snapshot reported by the SKYWIN Windows bridge.
/// </summary>
public sealed record BridgeStatus(
    string Version,
    bool IsConnectedToAgent,
    bool ScreenCaptureActive,
    bool InputControlEnabled,
    bool EmergencyStopActive,
    DateTimeOffset Timestamp
);

/// <summary>
/// Metadata describing a top-level Windows desktop window.
/// </summary>
public sealed record WindowDescriptor(
    nint Handle,
    string Title,
    string ProcessName,
    int ProcessId,
    bool IsVisible,
    bool IsMinimized
);

/// <summary>
/// Metadata for a captured desktop frame (image buffers are never sent off-machine).
/// </summary>
public sealed record CaptureFrameMetadata(
    int Width,
    int Height,
    string PixelFormat,
    DateTimeOffset CapturedAt
);

/// <summary>
/// Snapshot of an accessible element discovered via Windows UI Automation.
/// </summary>
public sealed record UiElementSnapshot(
    string ElementId,
    string Name,
    string ControlType,
    bool IsEnabled,
    double Left,
    double Top,
    double Width,
    double Height
);

/// <summary>
/// Guarded representation of a future mouse or keyboard action.
/// Execution requires explicit approval and an inactive emergency-stop latch.
/// </summary>
public sealed record InputActionRequest(
    string ActionType,
    string TargetDescription,
    bool ApprovedByUser,
    string? CorrelationId
);
