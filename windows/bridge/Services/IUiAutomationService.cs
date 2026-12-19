using Skywin.Bridge.Contracts;

namespace Skywin.Bridge.Services;

/// <summary>
/// Contract for future Windows UI Automation tree inspection.
/// </summary>
public interface IUiAutomationService
{
    Task<IReadOnlyList<UiElementSnapshot>> GetInteractiveElementsAsync(
        nint windowHandle,
        CancellationToken cancellationToken
    );
}

/// <summary>
/// Phase 1 placeholder — does not inspect live UI trees yet.
/// </summary>
public sealed class UiAutomationStub : IUiAutomationService
{
    public Task<IReadOnlyList<UiElementSnapshot>> GetInteractiveElementsAsync(
        nint windowHandle,
        CancellationToken cancellationToken
    )
    {
        throw new NotImplementedException(
            "Windows UI Automation inspection is not implemented in Phase 1."
        );
    }
}
