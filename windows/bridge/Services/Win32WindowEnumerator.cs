using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using Skywin.Bridge.Contracts;

namespace Skywin.Bridge.Services;

/// <summary>
/// Read-only Win32 enumerator for open desktop application windows and monitors.
/// Minimizes exposed metadata: excludes executable paths, command lines, and child controls.
/// </summary>
public sealed class Win32WindowEnumerator : IWindowEnumerator
{
    private const int GwlExStyle = -20;
    private const int WsExToolWindow = 0x00000080;
    private const int DwmwaCloaked = 14;
    private const uint MonitorInfoPrimary = 1;

    private delegate bool EnumWindowsProc(nint hWnd, nint lParam);
    private delegate bool MonitorEnumProc(nint hMonitor, nint hdcMonitor, ref RECT lprcMonitor, nint dwData);

    [StructLayout(LayoutKind.Sequential)]
    private struct RECT
    {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct MONITORINFOEXW
    {
        public int cbSize;
        public RECT rcMonitor;
        public RECT rcWork;
        public uint dwFlags;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)]
        public string szDevice;
    }

    [DllImport("user32.dll")]
    private static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, nint lParam);

    [DllImport("user32.dll")]
    private static extern bool IsWindowVisible(nint hWnd);

    [DllImport("user32.dll")]
    private static extern bool IsIconic(nint hWnd);

    [DllImport("user32.dll")]
    private static extern nint GetForegroundWindow();

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetWindowTextLengthW(nint hWnd);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetWindowTextW(nint hWnd, StringBuilder lpString, int nMaxCount);

    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(nint hWnd, out uint lpdwProcessId);

    [DllImport("user32.dll")]
    private static extern bool GetWindowRect(nint hWnd, out RECT lpRect);

    [DllImport("user32.dll", EntryPoint = "GetWindowLongW")]
    private static extern int GetWindowLongW(nint hWnd, int nIndex);

    [DllImport("dwmapi.dll")]
    private static extern int DwmGetWindowAttribute(
        nint hwnd,
        int dwAttribute,
        out int pvAttribute,
        int cbAttribute
    );

    [DllImport("user32.dll")]
    private static extern bool EnumDisplayMonitors(
        nint hdc,
        nint lprcClip,
        MonitorEnumProc lpfnEnum,
        nint dwData
    );

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern bool GetMonitorInfoW(nint hMonitor, ref MONITORINFOEXW lpmi);

    public Task<IReadOnlyList<WindowDescriptor>> EnumerateVisibleWindowsAsync(
        CancellationToken cancellationToken
    )
    {
        var results = new List<WindowDescriptor>();
        nint foreground = GetForegroundWindow();

        EnumWindows((hWnd, _) =>
        {
            if (cancellationToken.IsCancellationRequested)
            {
                return false;
            }

            if (!IsWindowVisible(hWnd))
            {
                return true;
            }

            int exStyle = GetWindowLongW(hWnd, GwlExStyle);
            if ((exStyle & WsExToolWindow) != 0)
            {
                return true;
            }

            // Skip DWM-cloaked UWP/virtual-desktop background windows.
            if (DwmGetWindowAttribute(hWnd, DwmwaCloaked, out int cloaked, sizeof(int)) == 0 && cloaked != 0)
            {
                return true;
            }

            int titleLen = GetWindowTextLengthW(hWnd);
            if (titleLen <= 0)
            {
                return true;
            }

            var sb = new StringBuilder(titleLen + 1);
            GetWindowTextW(hWnd, sb, sb.Capacity);
            string title = sb.ToString().Trim();
            if (string.IsNullOrEmpty(title))
            {
                return true;
            }

            bool isMinimized = IsIconic(hWnd);
            GetWindowRect(hWnd, out RECT rect);
            int width = Math.Max(0, rect.Right - rect.Left);
            int height = Math.Max(0, rect.Bottom - rect.Top);

            // Skip zero-sized hidden host windows unless explicitly minimized.
            if (!isMinimized && (width == 0 || height == 0))
            {
                return true;
            }

            GetWindowThreadProcessId(hWnd, out uint rawPid);
            int pid = (int)rawPid;
            string processName = ResolveProcessName(pid);
            long handleVal = hWnd.ToInt64();

            results.Add(new WindowDescriptor(
                Handle: handleVal,
                HandleHex: $"0x{handleVal:X}",
                Title: title,
                ProcessName: processName,
                ProcessId: pid,
                IsVisible: true,
                IsMinimized: isMinimized,
                IsActive: hWnd == foreground,
                Bounds: new ScreenBounds(rect.Left, rect.Top, width, height)
            ));

            return true;
        }, IntPtr.Zero);

        // Place active window first, then sort alphabetically by title.
        results.Sort((a, b) =>
        {
            int activeCmp = b.IsActive.CompareTo(a.IsActive);
            return activeCmp != 0
                ? activeCmp
                : string.Compare(a.Title, b.Title, StringComparison.OrdinalIgnoreCase);
        });

        return Task.FromResult<IReadOnlyList<WindowDescriptor>>(results);
    }

    public Task<IReadOnlyList<MonitorDescriptor>> EnumerateMonitorsAsync(
        CancellationToken cancellationToken
    )
    {
        var results = new List<MonitorDescriptor>();

        EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (nint hMonitor, nint _, ref RECT _, nint _) =>
        {
            if (cancellationToken.IsCancellationRequested)
            {
                return false;
            }

            var info = new MONITORINFOEXW
            {
                cbSize = Marshal.SizeOf<MONITORINFOEXW>(),
                szDevice = string.Empty,
            };

            if (!GetMonitorInfoW(hMonitor, ref info))
            {
                return true;
            }

            long handleVal = hMonitor.ToInt64();
            var bounds = new ScreenBounds(
                info.rcMonitor.Left,
                info.rcMonitor.Top,
                Math.Max(0, info.rcMonitor.Right - info.rcMonitor.Left),
                Math.Max(0, info.rcMonitor.Bottom - info.rcMonitor.Top)
            );
            var workArea = new ScreenBounds(
                info.rcWork.Left,
                info.rcWork.Top,
                Math.Max(0, info.rcWork.Right - info.rcWork.Left),
                Math.Max(0, info.rcWork.Bottom - info.rcWork.Top)
            );

            results.Add(new MonitorDescriptor(
                Handle: handleVal,
                HandleHex: $"0x{handleVal:X}",
                DeviceName: info.szDevice,
                IsPrimary: (info.dwFlags & MonitorInfoPrimary) != 0,
                Bounds: bounds,
                WorkArea: workArea
            ));

            return true;
        }, IntPtr.Zero);

        results.Sort((a, b) => b.IsPrimary.CompareTo(a.IsPrimary));
        return Task.FromResult<IReadOnlyList<MonitorDescriptor>>(results);
    }

    public static string ResolveProcessName(int processId)
    {
        if (processId <= 0)
        {
            return "unknown";
        }
        try
        {
            using var process = Process.GetProcessById(processId);
            return process.ProcessName;
        }
        catch
        {
            return "unknown";
        }
    }
}
