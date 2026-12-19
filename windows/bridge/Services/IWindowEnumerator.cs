using Skywin.Bridge.Contracts;

namespace Skywin.Bridge.Services;

/// <summary>
/// Contract for future Win32 top-level window enumeration.
/// </summary>
public interface IWindowEnumerator
{
    Task<IReadOnlyList<WindowDescriptor>> EnumerateVisibleWindowsAsync(
        CancellationToken cancellationToken
    );
}

/// <summary>
/// Phase 1 placeholder — returns an empty list without invoking Win32 hooks.
/// </summary>
public sealed class WindowEnumeratorStub : IWindowEnumerator
{
    public Task<IReadOnlyList<WindowDescriptor>> EnumerateVisibleWindowsAsync(
        CancellationToken cancellationToken
    )
    {
        return Task.FromResult<IReadOnlyList<WindowDescriptor>>(Array.Empty<WindowDescriptor>());
    }
}
