import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PerceptionPanel } from '../components/perception/PerceptionPanel';
import type {
  CaptureFrameMetadata,
  CaptureState,
  CaptureTarget,
  MonitorDescriptor,
  PerceptionConnectionState,
  PerceptionError,
  WindowDescriptor,
} from '../components/perception/types';
import { skywinApi } from '../services/api';
import {
  adaptCapturedFrame,
  adaptMonitor,
  adaptWindow,
  parseBackendError,
} from '../services/perceptionAdapter';
import { useSkywinStore } from '../store/useSkywinStore';
import type { BridgeStatusResponse } from '../types/skywin';

interface PerceptionPageProps {
  onRefreshGlobal: () => Promise<void>;
}

export const PerceptionPage: React.FC<PerceptionPageProps> = ({ onRefreshGlobal }) => {
  const { connectionState: backendConnection } = useSkywinStore();
  const backendOnline = backendConnection === 'connected';

  const [bridgeStatus, setBridgeStatus] = useState<BridgeStatusResponse | null>(null);
  const [monitors, setMonitors] = useState<MonitorDescriptor[]>([]);
  const [windows, setWindows] = useState<WindowDescriptor[]>([]);
  const [monitorHandles, setMonitorHandles] = useState<Map<string, number>>(() => new Map());
  const [windowHandles, setWindowHandles] = useState<Map<string, number>>(() => new Map());

  const [selectedTarget, setSelectedTarget] = useState<CaptureTarget | null>(null);
  const [captureState, setCaptureState] = useState<CaptureState>('idle');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isConnectingBridge, setIsConnectingBridge] = useState<boolean>(false);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [metadata, setMetadata] = useState<CaptureFrameMetadata | null>(null);
  const [error, setError] = useState<PerceptionError | null>(null);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null);

  const inFlightRef = useRef<boolean>(false);
  const onRefreshGlobalRef = useRef(onRefreshGlobal);
  onRefreshGlobalRef.current = onRefreshGlobal;

  const refreshSources = useCallback(async () => {
    if (inFlightRef.current) return;
    if (!backendOnline) {
      setBridgeStatus(null);
      setMonitors([]);
      setWindows([]);
      setMonitorHandles(new Map());
      setWindowHandles(new Map());
      setSelectedTarget(null);
      setCaptureState('idle');
      return;
    }

    inFlightRef.current = true;
    setIsLoading(true);
    setError(null);

    try {
      const statusRes = await skywinApi.getBridgeStatus();
      if (!statusRes.ok || !statusRes.data) {
        setBridgeStatus(null);
        setMonitors([]);
        setWindows([]);
        setMonitorHandles(new Map());
        setWindowHandles(new Map());
        setSelectedTarget(null);
        setCaptureState('idle');
        setError(parseBackendError(statusRes.error, 'Unable to reach Windows perception bridge.'));
        return;
      }

      const status = statusRes.data;
      setBridgeStatus(status);
      setCaptureState(status.screen_capture_active ? 'active' : 'idle');

      if (!status.connected) {
        setMonitors([]);
        setWindows([]);
        setMonitorHandles(new Map());
        setWindowHandles(new Map());
        setSelectedTarget(null);
        return;
      }

      const [monRes, winRes] = await Promise.all([
        skywinApi.listMonitors(),
        skywinApi.listWindows(),
      ]);

      const nextMonitors: MonitorDescriptor[] = [];
      const nextMonitorMap = new Map<string, number>();
      if (monRes.ok && monRes.data) {
        monRes.data.monitors.forEach((m, idx) => {
          const adapted = adaptMonitor(m, idx);
          nextMonitors.push(adapted.ui);
          nextMonitorMap.set(adapted.ui.id, adapted.numericHandle);
        });
      }

      const nextWindows: WindowDescriptor[] = [];
      const nextWindowMap = new Map<string, number>();
      if (winRes.ok && winRes.data) {
        winRes.data.windows.forEach((w) => {
          const adapted = adaptWindow(w);
          nextWindows.push(adapted.ui);
          nextWindowMap.set(adapted.ui.handle, adapted.numericHandle);
        });
      }

      setMonitors(nextMonitors);
      setWindows(nextWindows);
      setMonitorHandles(nextMonitorMap);
      setWindowHandles(nextWindowMap);
      setLastRefreshedAt(new Date().toISOString());

      // Clear stale selection if target disappeared; keep valid selection.
      setSelectedTarget((prev) => {
        if (prev) {
          const exists =
            prev.kind === 'monitor'
              ? nextMonitorMap.has(prev.id)
              : nextWindowMap.has(prev.id);
          if (exists) return prev;
        }
        // If a capture session is active on the bridge, sync selection to it if present.
        if (
          status.screen_capture_active &&
          status.active_capture_target_handle &&
          (status.active_capture_target_type === 'monitor' ||
            status.active_capture_target_type === 'window')
        ) {
          const handleHex = status.active_capture_target_handle;
          if (status.active_capture_target_type === 'monitor' && nextMonitorMap.has(handleHex)) {
            return { kind: 'monitor', id: handleHex };
          }
          if (status.active_capture_target_type === 'window' && nextWindowMap.has(handleHex)) {
            return { kind: 'window', id: handleHex };
          }
        }
        return null;
      });

      if (!monRes.ok || !winRes.ok) {
        setError(
          parseBackendError(
            monRes.error ?? winRes.error,
            'Partial error while enumerating displays or windows.'
          )
        );
      }

      await onRefreshGlobalRef.current();
    } finally {
      setIsLoading(false);
      inFlightRef.current = false;
    }
  }, [backendOnline]);

  useEffect(() => {
    void refreshSources();
  }, [refreshSources]);

  const resolveNumericHandle = (target: CaptureTarget): number | string => {
    if (target.kind === 'monitor') {
      return monitorHandles.get(target.id) ?? target.id;
    }
    return windowHandles.get(target.id) ?? target.id;
  };

  const handleConnectBridge = async () => {
    if (inFlightRef.current || !backendOnline) return;
    inFlightRef.current = true;
    setIsConnectingBridge(true);
    setError(null);
    try {
      const res = await skywinApi.connectBridge();
      if (!res.ok) {
        setError(parseBackendError(res.error, 'Failed to connect to the Windows bridge.'));
      }
    } finally {
      setIsConnectingBridge(false);
      inFlightRef.current = false;
    }
    await refreshSources();
  };

  const handleStartCapture = async (target: CaptureTarget) => {
    if (inFlightRef.current || !backendOnline) return;
    inFlightRef.current = true;
    setCaptureState('starting');
    setError(null);

    try {
      const handle = resolveNumericHandle(target);
      const res = await skywinApi.startCaptureSession(target.kind, handle, true);
      if (!res.ok) {
        setCaptureState('error');
        setError(parseBackendError(res.error, 'Failed to start screen capture session.'));
        return;
      }
      setCaptureState('active');
    } finally {
      inFlightRef.current = false;
    }
    await refreshSources();
  };

  const handleCaptureFrame = async () => {
    if (inFlightRef.current || !backendOnline) return;
    if (!selectedTarget && captureState !== 'active') return;

    inFlightRef.current = true;
    setIsLoading(true);
    setError(null);

    try {
      const targetType = selectedTarget?.kind;
      const targetHandle = selectedTarget ? resolveNumericHandle(selectedTarget) : undefined;
      const res = await skywinApi.captureFrame(targetType, targetHandle, true);

      if (res.ok && res.data) {
        const adapted = adaptCapturedFrame(res.data);
        setPreviewImageUrl(adapted.previewImageUrl);
        setMetadata(adapted.metadata);
      } else {
        setCaptureState('error');
        setError(parseBackendError(res.error, 'Failed to capture screen frame.'));
      }
    } finally {
      setIsLoading(false);
      inFlightRef.current = false;
    }
    await onRefreshGlobalRef.current();
  };

  const handleStopCapture = async () => {
    if (inFlightRef.current || !backendOnline) return;
    inFlightRef.current = true;
    setCaptureState('stopping');
    setError(null);

    try {
      const res = await skywinApi.stopCaptureSession();
      if (!res.ok) {
        setCaptureState('error');
        setError(parseBackendError(res.error, 'Failed to stop capture session.'));
        return;
      }
      setCaptureState('idle');
    } finally {
      inFlightRef.current = false;
    }
    await refreshSources();
  };

  const handleSelectMonitor = (monitorId: string) => {
    setSelectedTarget({ kind: 'monitor', id: monitorId });
    if (captureState === 'error') {
      setError(null);
      setCaptureState(bridgeStatus?.screen_capture_active ? 'active' : 'idle');
    }
  };

  const handleSelectWindow = (windowHandle: string) => {
    setSelectedTarget({ kind: 'window', id: windowHandle });
    if (captureState === 'error') {
      setError(null);
      setCaptureState(bridgeStatus?.screen_capture_active ? 'active' : 'idle');
    }
  };

  const perceptionConnectionState: PerceptionConnectionState = !backendOnline
    ? backendConnection === 'connecting'
      ? 'connecting'
      : 'disconnected'
    : isConnectingBridge
      ? 'connecting'
      : bridgeStatus?.connected
        ? 'connected'
        : 'disconnected';

  return (
    <PerceptionPanel
      title="Desktop Perception"
      subtitle="Read-only Windows display/window enumeration and explicit on-demand Windows Graphics Capture."
      connectionState={perceptionConnectionState}
      captureState={captureState}
      isLoading={isLoading}
      isMockData={false}
      monitors={monitors}
      windows={windows}
      selectedTarget={selectedTarget}
      previewImageUrl={previewImageUrl}
      metadata={metadata}
      error={error}
      lastRefreshedAt={lastRefreshedAt}
      onSelectMonitor={handleSelectMonitor}
      onSelectWindow={handleSelectWindow}
      onStartCapture={handleStartCapture}
      onCaptureFrame={handleCaptureFrame}
      onStopCapture={handleStopCapture}
      onRefreshSources={refreshSources}
      onConnectBridge={handleConnectBridge}
      onRetryConnection={handleConnectBridge}
    />
  );
};
