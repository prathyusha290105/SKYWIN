using System.Runtime.InteropServices;
using Skywin.Bridge.Ipc;
using Skywin.Bridge.Services;

namespace Skywin.Bridge;

/// <summary>
/// SKYWIN Windows bridge entry point (Phase 2 — read-only perception + named-pipe IPC).
/// Enables DPI-aware Win32 enumeration and on-demand Windows Graphics Capture over a
/// current-user-only local named pipe while keeping all input control strictly disabled.
/// </summary>
internal static class Program
{
    private static readonly nint DpiAwarenessContextPerMonitorAwareV2 = new(-4);

    [DllImport("user32.dll")]
    private static extern bool SetProcessDpiAwarenessContext(nint value);

    private static async Task<int> Main(string[] args)
    {
        TryEnablePerMonitorDpiAwareness();

        string pipeName = ResolvePipeName(args);
        bool statusOnly = args.Any(a => string.Equals(a, "--status-only", StringComparison.OrdinalIgnoreCase));

        using var emergencyStop = new EmergencyStopService();
        using var shutdownCts = new CancellationTokenSource();
        using IScreenCaptureService screenCapture = new WindowsGraphicsCaptureService();
        IWindowEnumerator windowEnumerator = new Win32WindowEnumerator();
        IUiAutomationService uiAutomation = new UiAutomationStub();
        IInputControlService inputControl = new DisabledInputControlService();

        NamedPipeIpcServer? server = null;
        var dispatcher = new IpcCommandDispatcher(
            windowEnumerator: windowEnumerator,
            screenCapture: screenCapture,
            inputControl: inputControl,
            emergencyStop: emergencyStop,
            isClientConnected: () => server?.IsClientConnected ?? false
        );
        server = new NamedPipeIpcServer(pipeName, dispatcher);

        Console.CancelKeyPress += (_, eventArgs) =>
        {
            eventArgs.Cancel = true;
            emergencyStop.Trigger("Console interrupt (Ctrl+C)");
            shutdownCts.Cancel();
        };

        Console.WriteLine($"SKYWIN Windows Bridge v{IpcCommandDispatcher.BridgeVersion} (Phase 2 Read-Only Perception)");
        Console.WriteLine($"  Named pipe             : \\\\.\\pipe\\{pipeName} (current user only)");
        Console.WriteLine($"  WGC supported          : {(screenCapture.IsSupported ? "Yes" : "No")}");
        Console.WriteLine($"  Window enumeration     : Active ({windowEnumerator.GetType().Name})");
        Console.WriteLine($"  UI Automation          : Scaffolded ({uiAutomation.GetType().Name})");
        Console.WriteLine("  Input control          : Strictly disabled (read-only phase)");
        Console.WriteLine("  Emergency stop latch   : Ready");

        if (statusOnly)
        {
            return 0;
        }

        try
        {
            await server.RunAsync(shutdownCts.Token).ConfigureAwait(false);
            return 0;
        }
        finally
        {
            await screenCapture.StopCaptureAsync().ConfigureAwait(false);
        }
    }

    private static string ResolvePipeName(string[] args)
    {
        for (int i = 0; i < args.Length - 1; i++)
        {
            if (string.Equals(args[i], "--pipe-name", StringComparison.OrdinalIgnoreCase))
            {
                return args[i + 1].Trim();
            }
        }

        string? fromEnv = Environment.GetEnvironmentVariable("SKYWIN_BRIDGE_PIPE_NAME");
        return string.IsNullOrWhiteSpace(fromEnv)
            ? NamedPipeIpcServer.DefaultPipeName
            : fromEnv.Trim();
    }

    private static void TryEnablePerMonitorDpiAwareness()
    {
        try
        {
            SetProcessDpiAwarenessContext(DpiAwarenessContextPerMonitorAwareV2);
        }
        catch
        {
            // Non-fatal on older builds or restricted hosts.
        }
    }
}
