import React from 'react';
import type {
  CaptureFrameMetadata,
  MonitorDescriptor,
  WindowDescriptor,
} from './types';

export interface SelectionMetadataProps {
  selectedMonitor: MonitorDescriptor | null;
  selectedWindow: WindowDescriptor | null;
  metadata: CaptureFrameMetadata | null;
  isMockData: boolean;
}

interface DetailRow {
  label: string;
  value: string;
  mono?: boolean;
}

function formatBytes(bytes: number | undefined): string {
  if (bytes === undefined) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function formatTimestamp(iso: string | undefined): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '—';
  }
}

const MetadataList: React.FC<{ title: string; subtitle?: string; rows: DetailRow[] }> = ({
  title,
  subtitle,
  rows,
}) => (
  <div className="space-y-2.5">
    <div className="flex items-baseline justify-between gap-2">
      <h3 className="text-xs font-semibold text-slate-200 tracking-wide">
        {title}
      </h3>
      {subtitle && (
        <span className="text-[11px] text-slate-500 whitespace-nowrap">
          {subtitle}
        </span>
      )}
    </div>
    <dl className="divide-y divide-white/[0.05] border-t border-b border-white/[0.05]">
      {rows.map((row) => (
        <div
          key={row.label}
          className="flex items-baseline justify-between gap-4 py-2 text-xs"
        >
          <dt className="text-slate-500 shrink-0">{row.label}</dt>
          <dd
            className={`text-right truncate ${
              row.mono
                ? 'font-mono tabular-nums text-slate-200'
                : 'text-slate-200'
            }`}
            title={row.value}
          >
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  </div>
);

export const SelectionMetadata: React.FC<SelectionMetadataProps> = ({
  selectedMonitor,
  selectedWindow,
  metadata,
  isMockData,
}) => {
  const targetRows: DetailRow[] = selectedWindow
    ? [
        { label: 'Title', value: selectedWindow.title || '(Untitled window)' },
        { label: 'Process', value: selectedWindow.processName, mono: true },
        { label: 'PID', value: String(selectedWindow.processId), mono: true },
        { label: 'Handle', value: selectedWindow.handle, mono: true },
        {
          label: 'State',
          value: selectedWindow.isMinimized
            ? 'Minimized'
            : selectedWindow.isVisible
              ? 'Visible'
              : 'Hidden',
        },
        {
          label: 'Bounds',
          value: selectedWindow.bounds
            ? `${selectedWindow.bounds.x}, ${selectedWindow.bounds.y} · ${selectedWindow.bounds.width}×${selectedWindow.bounds.height}`
            : '—',
          mono: true,
        },
      ]
    : selectedMonitor
      ? [
          { label: 'Display', value: `Display ${selectedMonitor.index}` },
          { label: 'Model', value: selectedMonitor.name },
          { label: 'Role', value: selectedMonitor.isPrimary ? 'Primary' : 'Secondary' },
          {
            label: 'Origin & Size',
            value: `${selectedMonitor.bounds.x}, ${selectedMonitor.bounds.y} · ${selectedMonitor.width}×${selectedMonitor.height}`,
            mono: true,
          },
          {
            label: 'Handle',
            value: selectedMonitor.id,
            mono: true,
          },
          ...(selectedMonitor.refreshRateHz !== undefined
            ? [
                {
                  label: 'Refresh Rate',
                  value: `${selectedMonitor.refreshRateHz} Hz`,
                  mono: true,
                },
              ]
            : []),
          ...(selectedMonitor.scalePercent !== undefined
            ? [
                {
                  label: 'DPI Scale',
                  value: `${selectedMonitor.scalePercent}%`,
                  mono: true,
                },
              ]
            : []),
        ]
      : [
          { label: 'Target', value: 'None selected' },
          { label: 'Hint', value: 'Pick a monitor or window' },
        ];

  const captureRows: DetailRow[] = [
    {
      label: 'Source Type',
      value: selectedWindow ? 'Window' : selectedMonitor ? 'Monitor' : '—',
    },
    {
      label: 'Resolution',
      value: metadata
        ? `${metadata.width}×${metadata.height}`
        : selectedWindow?.bounds
          ? `${selectedWindow.bounds.width}×${selectedWindow.bounds.height}`
          : selectedMonitor
            ? `${selectedMonitor.width}×${selectedMonitor.height}`
            : '—',
      mono: true,
    },
    {
      label: 'Pixel Format',
      value: metadata?.pixelFormat ?? '—',
      mono: true,
    },
    {
      label: 'Frame Rate',
      value: metadata?.fps !== undefined ? `${metadata.fps} fps` : '—',
      mono: true,
    },
    {
      label: 'Frame Index',
      value: metadata?.frameIndex !== undefined ? `#${metadata.frameIndex}` : '—',
      mono: true,
    },
    {
      label: 'Frame Size',
      value: formatBytes(metadata?.byteSize),
      mono: true,
    },
    {
      label: 'Capture Latency',
      value:
        metadata?.captureLatencyMs !== undefined
          ? `${metadata.captureLatencyMs} ms`
          : '—',
      mono: true,
    },
    {
      label: 'Last Frame',
      value: formatTimestamp(metadata?.capturedAt),
      mono: true,
    },
    {
      label: 'Data Source',
      value: isMockData ? 'Mock (Dev Only)' : 'Local Backend',
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <MetadataList
        title={selectedWindow ? 'Selected Window Details' : 'Selected Monitor Details'}
        subtitle={
          selectedWindow
            ? 'HWND'
            : selectedMonitor
              ? 'Display'
              : undefined
        }
        rows={targetRows}
      />
      <MetadataList
        title="Resolution & Capture Metadata"
        subtitle={metadata?.captureMethod ?? 'No active frame'}
        rows={captureRows}
      />
    </div>
  );
};
