import { DateRangePreset, FaultRecord, RecoveryAttempt } from '../types/network';

export const DATE_RANGE_OPTIONS: { id: DateRangePreset; label: string; days: number }[] = [
  { id: 'today', label: 'Today', days: 1 },
  { id: 'yesterday', label: 'Yesterday', days: 2 },
  { id: 'last_7_days', label: 'Last 7 Days', days: 7 },
  { id: 'last_30_days', label: 'Last 30 Days', days: 30 },
  { id: 'last_90_days', label: 'Last 90 Days', days: 90 },
  { id: 'this_year', label: 'This Year', days: 365 },
  { id: 'custom', label: 'Custom Range', days: 30 },
];

const MS_PER_DAY = 86_400_000;

/**
 * Calculates the start and end timestamps (in milliseconds) for the chosen date preset.
 */
export function getDateRangeBounds(
  dateRange: DateRangePreset,
  customStartDate: string,
  customEndDate: string
): { startMs: number; endMs: number } {
  const nowMs = Date.now();
  let startMs = nowMs - 30 * MS_PER_DAY;
  let endMs = nowMs + 60_000;

  if (dateRange === 'today') {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    startMs = startOfToday.getTime();
  } else if (dateRange === 'yesterday') {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    startMs = startOfToday.getTime() - MS_PER_DAY;
    endMs = startOfToday.getTime();
  } else if (dateRange === 'last_7_days') {
    startMs = nowMs - 7 * MS_PER_DAY;
  } else if (dateRange === 'last_30_days') {
    startMs = nowMs - 30 * MS_PER_DAY;
  } else if (dateRange === 'last_90_days') {
    startMs = nowMs - 90 * MS_PER_DAY;
  } else if (dateRange === 'this_year') {
    startMs = new Date(new Date().getFullYear(), 0, 1).getTime();
  } else if (dateRange === 'custom') {
    const parsedStart = new Date(`${customStartDate}T00:00:00`).getTime();
    const parsedEnd = new Date(`${customEndDate}T23:59:59`).getTime();
    startMs = Number.isNaN(parsedStart) ? nowMs - 30 * MS_PER_DAY : parsedStart;
    endMs = Number.isNaN(parsedEnd) ? nowMs + 60_000 : parsedEnd;
  }

  return { startMs, endMs };
}

/**
 * Filters fault and recovery records to the selected reporting window.
 * Active faults remain visible regardless of creation timestamp so ongoing incidents are never hidden.
 */
export function filterRecordsByDateRange(
  faults: FaultRecord[],
  recoveries: RecoveryAttempt[],
  dateRange: DateRangePreset,
  customStartDate: string,
  customEndDate: string
): { filteredFaults: FaultRecord[]; filteredRecoveries: RecoveryAttempt[] } {
  const { startMs, endMs } = getDateRangeBounds(dateRange, customStartDate, customEndDate);
  const filteredFaults = faults.filter((f) => {
    const ts = new Date(f.createdAt).getTime();
    return (ts >= startMs && ts <= endMs) || f.status === 'active';
  });
  const filteredRecoveries = recoveries.filter((r) => {
    const ts = new Date(r.timestamp).getTime();
    return ts >= startMs && ts <= endMs;
  });
  return { filteredFaults, filteredRecoveries };
}

export function formatDateRangeLabel(
  dateRange: DateRangePreset,
  customStartDate: string,
  customEndDate: string
): string {
  if (dateRange === 'custom') {
    return `${customStartDate || 'Start'} to ${customEndDate || 'End'}`;
  }
  const opt = DATE_RANGE_OPTIONS.find((o) => o.id === dateRange);
  return opt ? opt.label : 'Last 30 Days';
}

export function formatShortDateTime(iso: string, timeFormat: '12h' | '24h' = '12h'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: timeFormat === '12h',
  });
}

export function formatDateTime(iso: string, timeFormat: '12h' | '24h' = '12h'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: timeFormat === '12h',
  });
}

export function formatFaultTypeLabel(type: string): string {
  switch (type) {
    case 'router_failure':
      return 'Router Failure';
    case 'switch_failure':
      return 'Switch Failure';
    case 'server_failure':
      return 'Server Failure';
    case 'ap_failure':
      return 'AP Failure';
    case 'link_failure':
      return 'Link Failure';
    default:
      return type.replace(/_/g, ' ');
  }
}

export function formatDeviceTypeLabel(type: string): string {
  switch (type) {
    case 'router':
      return 'Router';
    case 'switch':
      return 'Switch';
    case 'server':
      return 'Server';
    case 'access_point':
      return 'Access Point';
    case 'computer':
      return 'Computer';
    default:
      return type;
  }
}
