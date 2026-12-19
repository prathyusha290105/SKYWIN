using Skywin.Bridge.Contracts;

namespace Skywin.Bridge.Services;

/// <summary>
/// Contract for future guarded mouse and keyboard input execution.
/// </summary>
public interface IInputControlService
{
    bool IsEnabled { get; }

    Task ExecuteApprovedActionAsync(
        InputActionRequest request,
        CancellationToken cancellationToken
    );
}

/// <summary>
/// Phase 1 safety stub. Unrestricted desktop control is strictly disabled.
/// </summary>
public sealed class DisabledInputControlService : IInputControlService
{
    public bool IsEnabled => false;

    public Task ExecuteApprovedActionAsync(
        InputActionRequest request,
        CancellationToken cancellationToken
    )
    {
        throw new NotSupportedException(
            "Desktop mouse/keyboard control is disabled in Phase 1 foundation builds."
        );
    }
}
