import React from 'react';
import {
  AlertTriangle,
  Loader2,
  PauseCircle,
  Radio,
  Square,
  WifiOff,
} from 'lucide-react';
import type { CaptureState, PerceptionConnectionState } from './types';

export interface CaptureStatusBadgeProps {
  captureState: CaptureState;
  connectionState: PerceptionConnectionState;
  /** Shows subtle live indicator only when real capture is running. */
  isMockData?: boolean;
  className?: string;
}

interface StatusPresentation {
  label: string;
  textClass: string;
  dotClass?: string;
  icon: React.FC<{ className?: string }>;
  spin?: boolean;
}

function resolveStatus(
  captureState: CaptureState,
  connectionState: PerceptionConnectionState,
  isMockData: boolean
): StatusPresentation {
  if (connectionState === 'disconnected') {
    return {
      label: 'Disconnected',
      textClass: 'text-rose-300',
      icon: WifiOff,
    };
  }

  if (connectionState === 'connecting') {
    return {
      label: 'Connecting',
      textClass: 'text-amber-300',
      icon: Loader2,
      spin: true,
    };
  }

  switch (captureState) {
    case 'active':
      return {
        label: isMockData ? 'Capturing (Mock)' : 'Live Capture',
        textClass: 'text-emerald-300',
        dotClass: isMockData
          ? 'bg-emerald-400'
          : 'bg-emerald-400 animate-pulse',
        icon: Radio,
      };
    case 'starting':
      return {
        label: 'Starting',
        textClass: 'text-sky-300',
        icon: Loader2,
        spin: true,
      };
    case 'paused':
      return {
        label: 'Paused',
        textClass: 'text-amber-300',
        icon: PauseCircle,
      };
    case 'stopping':
      return {
        label: 'Stopping',
        textClass: 'text-slate-300',
        icon: Loader2,
        spin: true,
      };
    case 'error':
      return {
        label: 'Capture Error',
        textClass: 'text-rose-300',
        icon: AlertTriangle,
      };
    case 'idle':
    default:
      return {
        label: 'Idle',
        textClass: 'text-slate-300',
        icon: Square,
      };
  }
}

export const CaptureStatusBadge: React.FC<CaptureStatusBadgeProps> = ({
  captureState,
  connectionState,
  isMockData = false,
  className = '',
}) => {
  const status = resolveStatus(captureState, connectionState, isMockData);
  const Icon = status.icon;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2 text-xs font-medium whitespace-nowrap shrink-0 ${status.textClass} ${className}`}
    >
      {status.dotClass ? (
        <span
          aria-hidden="true"
          className={`w-2 h-2 rounded-full shrink-0 ${status.dotClass}`}
        />
      ) : (
        <Icon
          aria-hidden="true"
          className={`w-3.5 h-3.5 shrink-0 ${status.spin ? 'animate-spin' : ''}`}
        />
      )}
      <span>{status.label}</span>
    </div>
  );
};
