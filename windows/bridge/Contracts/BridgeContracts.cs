using System.Text.Json;
using System.Text.Json.Serialization;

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
    DateTimeOffset Timestamp,
    string? ActiveCaptureSessionId = null,
    string? ActiveCaptureTargetType = null,
    string? ActiveCaptureTargetHandle = null,
    string? ActiveCaptureTargetTitle = null,
    bool WindowsGraphicsCaptureSupported = false
);

/// <summary>
/// Rectangular screen coordinates in physical pixels (Per-Monitor DPI v2).
/// </summary>
public sealed record ScreenBounds(
    int Left,
    int Top,
    int Width,
    int Height
);

/// <summary>
/// Metadata describing a top-level Windows desktop window (read-only).
/// </summary>
public sealed record WindowDescriptor(
    long Handle,
    string HandleHex,
    string Title,
    string ProcessName,
    int ProcessId,
    bool IsVisible,
    bool IsMinimized,
    bool IsActive,
    ScreenBounds Bounds
);

/// <summary>
/// Metadata describing a connected display monitor.
/// </summary>
public sealed record MonitorDescriptor(
    long Handle,
    string HandleHex,
    string DeviceName,
    bool IsPrimary,
    ScreenBounds Bounds,
    ScreenBounds WorkArea
);

/// <summary>
/// Active capture session information.
/// </summary>
public sealed record CaptureSessionInfo(
    string SessionId,
    string TargetType,
    long TargetHandle,
    string TargetHandleHex,
    string TargetTitle,
    bool IsActive,
    DateTimeOffset StartedAt
);

/// <summary>
/// Metadata for a captured desktop frame (stays strictly local).
/// </summary>
public sealed record CaptureFrameMetadata(
    int Width,
    int Height,
    string PixelFormat,
    string MimeType,
    string TargetType,
    long TargetHandle,
    string TargetHandleHex,
    string TargetTitle,
    string CaptureMethod,
    int ByteLength,
    DateTimeOffset CapturedAt
);

/// <summary>
/// Full result of an on-demand single-frame capture including PNG payload.
/// </summary>
public sealed record CaptureFrameResult(
    CaptureFrameMetadata Metadata,
    string ImageBase64,
    string? SessionId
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
/// Execution remains disabled in Phase 2 (strictly read-only).
/// </summary>
public sealed record InputActionRequest(
    string ActionType,
    string TargetDescription,
    bool ApprovedByUser,
    string? CorrelationId
);

/// <summary>
/// Structured IPC request envelope received over the local named pipe.
/// </summary>
public sealed record IpcRequest(
    [property: JsonPropertyName("protocol_version")] string ProtocolVersion,
    [property: JsonPropertyName("request_id")] string RequestId,
    [property: JsonPropertyName("command")] string Command,
    [property: JsonPropertyName("params")] JsonElement? Params
);

/// <summary>
/// Structured IPC error object returned on validation or execution failure.
/// </summary>
public sealed record IpcError(
    [property: JsonPropertyName("code")] string Code,
    [property: JsonPropertyName("message")] string Message
);

/// <summary>
/// Structured IPC response envelope returned over the local named pipe.
/// </summary>
public sealed record IpcResponse(
    [property: JsonPropertyName("protocol_version")] string ProtocolVersion,
    [property: JsonPropertyName("request_id")] string RequestId,
    [property: JsonPropertyName("ok")] bool Ok,
    [property: JsonPropertyName("data")] object? Data,
    [property: JsonPropertyName("error")] IpcError? Error,
    [property: JsonPropertyName("timestamp")] DateTimeOffset Timestamp
)
{
    public const string CurrentProtocolVersion = "1.0";

    public static IpcResponse Success(string requestId, object? data) =>
        new(CurrentProtocolVersion, requestId, true, data, null, DateTimeOffset.UtcNow);

    public static IpcResponse Failure(string requestId, string code, string message) =>
        new(CurrentProtocolVersion, requestId, false, null, new IpcError(code, message), DateTimeOffset.UtcNow);
}

/// <summary>
/// Domain exception carrying a stable IPC error code.
/// </summary>
public sealed class BridgeOperationException : Exception
{
    public string ErrorCode { get; }

    public BridgeOperationException(string errorCode, string message, Exception? innerException = null)
        : base(message, innerException)
    {
        ErrorCode = errorCode;
    }
}
