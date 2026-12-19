namespace Skywin.Bridge.Services;

/// <summary>
/// Thread-safe in-process emergency stop coordinator.
/// Future phases will connect a global Windows hotkey and agent IPC channel
/// to trigger this latch immediately.
/// </summary>
public sealed class EmergencyStopService : IDisposable
{
    private readonly object _gate = new();
    private CancellationTokenSource _cts = new();
    private bool _isTriggered;

    public bool IsTriggered
    {
        get
        {
            lock (_gate)
            {
                return _isTriggered;
            }
        }
    }

    public CancellationToken Token
    {
        get
        {
            lock (_gate)
            {
                return _cts.Token;
            }
        }
    }

    public void Trigger(string reason)
    {
        CancellationTokenSource toCancel;
        lock (_gate)
        {
            if (_isTriggered)
            {
                return;
            }
            _isTriggered = true;
            toCancel = _cts;
        }

        Console.WriteLine($"[EMERGENCY STOP] Triggered: {reason}");
        toCancel.Cancel();
    }

    public void Reset()
    {
        lock (_gate)
        {
            if (!_isTriggered)
            {
                return;
            }
            _cts.Dispose();
            _cts = new CancellationTokenSource();
            _isTriggered = false;
        }
    }

    public void Dispose()
    {
        lock (_gate)
        {
            _cts.Dispose();
        }
    }
}
