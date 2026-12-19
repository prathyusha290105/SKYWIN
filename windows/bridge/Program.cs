using Skywin.Bridge.Contracts;
using Skywin.Bridge.Services;

namespace Skywin.Bridge;

/// <summary>
/// SKYWIN Windows bridge entry point (Phase 1 foundation).
/// Initializes contracts and the emergency-stop coordinator without enabling
/// unrestricted desktop capture or mouse/keyboard control.
/// </summary>
internal static class Program
{
    private static Task<int> Main()
    {
        using var emergencyStop = new EmergencyStopService();
        IScreenCaptureService screenCapture = new ScreenCaptureStub();
        IUiAutomationService uiAutomation = new UiAutomationStub();
        IInputControlService inputControl = new DisabledInputControlService();
        IWindowEnumerator windowEnumerator = new WindowEnumeratorStub();

        Console.CancelKeyPress += (_, args) =>
        {
            args.Cancel = true;
            emergencyStop.Trigger("Console interrupt (Ctrl+C)");
        };

        var status = new BridgeStatus(
            Version: "0.1.0",
            IsConnectedToAgent: false,
            ScreenCaptureActive: screenCapture.IsCapturing,
            InputControlEnabled: inputControl.IsEnabled,
            EmergencyStopActive: emergencyStop.IsTriggered,
            Timestamp: DateTimeOffset.UtcNow
        );

        Console.WriteLine("SKYWIN Windows Bridge v" + status.Version + " (Phase 1 Scaffold)");
        Console.WriteLine("  Screen capture (WGC)   : " + (status.ScreenCaptureActive ? "Active" : "Inactive (stub)"));
        Console.WriteLine("  UI Automation          : Scaffolded (" + uiAutomation.GetType().Name + ")");
        Console.WriteLine("  Window enumeration     : Scaffolded (" + windowEnumerator.GetType().Name + ")");
        Console.WriteLine("  Input control          : Disabled for Phase 1 safety");
        Console.WriteLine("  Emergency stop latch   : Ready");
        Console.WriteLine("  Agent IPC connection   : Not connected (planned for Phase 2)");

        return Task.FromResult(0);
    }
}
