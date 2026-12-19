import { useCallback, useEffect, useRef } from 'react';
import { skywinApi } from '../services/api';
import { useSkywinStore } from '../store/useSkywinStore';

/**
 * Polls the local FastAPI backend health and agent status endpoints.
 * Handles offline detection cleanly without crashing the renderer.
 */
export function useBackendMonitor() {
  const {
    pollIntervalMs,
    setConnectionState,
    setHealth,
    setAgentStatus,
    setLastError,
    setLatencyMs,
    setLastCheckedAt,
  } = useSkywinStore();

  const isCheckingRef = useRef(false);

  const checkNow = useCallback(async () => {
    if (isCheckingRef.current) return;
    isCheckingRef.current = true;

    try {
      const [healthResult, statusResult] = await Promise.all([
        skywinApi.getHealth(),
        skywinApi.getAgentStatus(),
      ]);

      setLastCheckedAt(new Date().toISOString());

      if (healthResult.ok && healthResult.data) {
        setConnectionState('connected');
        setHealth(healthResult.data);
        setLatencyMs(healthResult.latencyMs ?? null);
        setLastError(null);
      } else {
        setConnectionState('disconnected');
        setHealth(null);
        setAgentStatus(null);
        setLatencyMs(null);
        setLastError(healthResult.error ?? 'Local backend is unreachable.');
        return;
      }

      if (statusResult.ok && statusResult.data) {
        setAgentStatus(statusResult.data);
      }
    } finally {
      isCheckingRef.current = false;
    }
  }, [setAgentStatus, setConnectionState, setHealth, setLastCheckedAt, setLastError, setLatencyMs]);

  useEffect(() => {
    void checkNow();
    const id = window.setInterval(() => {
      void checkNow();
    }, pollIntervalMs);

    return () => window.clearInterval(id);
  }, [checkNow, pollIntervalMs]);

  return { checkNow };
}
