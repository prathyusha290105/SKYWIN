using Skywin.Bridge.Contracts;

namespace Skywin.Bridge.Services;

/// <summary>
/// Contract for read-only Win32 top-level window and monitor enumeration.
/// </summary>
public interface IWindowEnumerator
{
    Task<IReadOnlyList<WindowDescriptor>> EnumerateVisibleWindowsAsync(
        CancellationToken cancellationToken
    );

    Task<IReadOnlyList<MonitorDescriptor>> EnumerateMonitorsAsync(
        CancellationToken cancellationToken
    );
}

/// <summary>
/// Phase 1 placeholder retained for testing without Win32 desktop access.
/// </summary>
public sealed class WindowEnumeratorStub : IWindowEnumerator
{
    public Task<IReadOnlyList<WindowDescriptor>> EnumerateVisibleWindowsAsync(
        CancellationToken cancellationToken
    ) => Task.FromResult<IReadOnlyList<WindowDescriptor>>(Array.Empty<WindowDescriptor>());

    public Task<IReadOnlyList<MonitorDescriptor>> EnumerateMonitorsAsync(
        CancellationToken cancellationToken
    ) => Task.FromResult<IReadOnlyList<MonitorDescriptor>>(Array.Empty<MonitorDescriptor>());
}
