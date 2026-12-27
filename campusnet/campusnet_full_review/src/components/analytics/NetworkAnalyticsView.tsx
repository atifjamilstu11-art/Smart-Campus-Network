import { useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileText,
  Filter,
  GitCompare,
  Link2,
  Server,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useNetwork } from '../../store/networkStore';
import {
  DateRangePreset,
  DeviceStatus,
  FaultSeverity,
  FaultType,
} from '../../types/network';
import {
  DATE_RANGE_OPTIONS,
  filterRecordsByDateRange,
  formatDateRangeLabel,
  formatDateTime,
  formatDeviceTypeLabel,
  formatFaultTypeLabel,
} from '../../utils/dateRange';
import { computeAlgorithmStats } from '../../utils/pdfReport';
import { useTheme } from '../../store/themeStore';
import { PdfReportModal } from '../reports/PdfReportModal';

type DrillDownTab = 'faults' | 'recoveries' | 'devices';

type DrillDownFilter =
  | { kind: 'none' }
  | { kind: 'fault_date'; dateKey: string; label: string }
  | { kind: 'fault_severity'; severity: FaultSeverity; label: string }
  | { kind: 'fault_type'; faultType: FaultType; label: string }
  | { kind: 'device_status'; status: DeviceStatus; label: string }
  | { kind: 'recovery_algo'; algorithm: 'dijkstra' | 'bfs'; label: string };

const SEVERITY_COLORS: Record<FaultSeverity, string> = {
  critical: '#B91C1C',
  high: '#BE123C',
  medium: '#0F766E',
  low: '#0F2A4A',
};

const STATUS_COLORS: Record<DeviceStatus, string> = {
  online: '#0F2A4A',
  warning: '#0F766E',
  offline: '#B91C1C',
};

const LIGHT_TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  border: '2px solid #CBD5E1',
  borderRadius: '8px',
  fontSize: '13px',
  fontWeight: 600,
  color: '#1E293B',
};

export function NetworkAnalyticsView() {
  const {
    devices,
    links,
    faults,
    recoveries,
    health,
    permissions,
    dateRange,
    setDateRange,
    customStartDate,
    customEndDate,
    setCustomDateRange,
    timeFormat,
    openTopologyWithDevice,
  } = useNetwork();

  const { isDark } = useTheme();
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<DrillDownTab>('faults');
  const [drillFilter, setDrillFilter] = useState<DrillDownFilter>({ kind: 'none' });

  const tooltipStyle = isDark
    ? {
        backgroundColor: '#0F172A',
        border: '2px solid #334155',
        borderRadius: '8px',
        fontSize: '13px',
        fontWeight: 600,
        color: '#F1F5F9',
      }
    : LIGHT_TOOLTIP_STYLE;
  const gridStroke = isDark ? '#263449' : '#E2E8F0';
  const navyBarFill = isDark ? '#60A5FA' : '#0F2A4A';
  const tealBarFill = isDark ? '#2DD4BF' : '#0F766E';
  const pieStroke = isDark ? '#131C2E' : '#FFFFFF';
  const recordsSectionRef = useRef<HTMLElement>(null);

  const periodLabel = useMemo(
    () => formatDateRangeLabel(dateRange, customStartDate, customEndDate),
    [dateRange, customStartDate, customEndDate]
  );

  const { filteredFaults, filteredRecoveries } = useMemo(
    () =>
      filterRecordsByDateRange(
        faults,
        recoveries,
        dateRange,
        customStartDate,
        customEndDate
      ),
    [faults, recoveries, dateRange, customStartDate, customEndDate]
  );

  // Core KPI metrics derived strictly from persisted simulation data
  const onlineDevices = devices.filter((d) => d.status === 'online').length;
  const warningDevices = devices.filter((d) => d.status === 'warning').length;
  const offlineDevices = devices.filter((d) => d.status === 'offline').length;

  const activeLinks = links.filter((l) => l.status === 'active').length;
  const degradedLinks = links.filter((l) => l.status === 'degraded').length;
  const failedLinks = links.filter((l) => l.status === 'failed').length;

  const activeFaultsCount = filteredFaults.filter((f) => f.status === 'active').length;
  const resolvedFaultsCount = filteredFaults.filter((f) => f.status === 'resolved').length;
  const criticalFaultsCount = filteredFaults.filter((f) => f.severity === 'critical').length;

  const totalRecoveries = filteredRecoveries.length;
  const successfulRecoveries = filteredRecoveries.filter((r) => r.status === 'successful').length;
  const failedRecoveries = filteredRecoveries.filter((r) => r.status === 'failed').length;
  const recoverySuccessRate =
    totalRecoveries > 0
      ? `${((successfulRecoveries / totalRecoveries) * 100).toFixed(1)}%`
      : '—';
  const avgRecoverySec =
    totalRecoveries > 0
      ? `${(filteredRecoveries.reduce((s, r) => s + r.durationSec, 0) / totalRecoveries).toFixed(1)}s`
      : '—';

  // Chart 1: Faults Over Time (grouped by YYYY-MM-DD)
  const faultTimeline = useMemo(() => {
    const map = new Map<
      string,
      { dateKey: string; label: string; active: number; recovering: number; resolved: number; total: number }
    >();
    const sorted = [...filteredFaults].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    for (const f of sorted) {
      const d = new Date(f.createdAt);
      if (Number.isNaN(d.getTime())) continue;
      const dateKey = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
      const existing = map.get(dateKey) ?? {
        dateKey,
        label,
        active: 0,
        recovering: 0,
        resolved: 0,
        total: 0,
      };
      if (f.status === 'active') existing.active += 1;
      else if (f.status === 'recovering') existing.recovering += 1;
      else existing.resolved += 1;
      existing.total += 1;
      map.set(dateKey, existing);
    }
    return Array.from(map.values());
  }, [filteredFaults]);

  // Chart 2: Faults by Severity & Fault Type breakdown
  const severityChartData = useMemo(() => {
    const levels: { severity: FaultSeverity; label: string }[] = [
      { severity: 'critical', label: 'Critical' },
      { severity: 'high', label: 'High' },
      { severity: 'medium', label: 'Medium' },
      { severity: 'low', label: 'Low' },
    ];
    return levels.map((lvl) => ({
      severity: lvl.severity,
      label: lvl.label,
      count: filteredFaults.filter((f) => f.severity === lvl.severity).length,
      color: SEVERITY_COLORS[lvl.severity],
    }));
  }, [filteredFaults]);

  const faultTypeBreakdown = useMemo(() => {
    const types: FaultType[] = [
      'router_failure',
      'switch_failure',
      'server_failure',
      'ap_failure',
      'link_failure',
    ];
    return types
      .map((t) => ({
        type: t,
        label: formatFaultTypeLabel(t),
        count: filteredFaults.filter((f) => f.type === t).length,
      }))
      .filter((x) => x.count > 0);
  }, [filteredFaults]);

  // Chart 3: Device Availability Doughnut
  const deviceAvailabilityData = useMemo(() => {
    const list: { status: DeviceStatus; name: string; value: number; color: string }[] = [
      { status: 'online', name: 'Online', value: onlineDevices, color: STATUS_COLORS.online },
      { status: 'warning', name: 'Warning', value: warningDevices, color: STATUS_COLORS.warning },
      { status: 'offline', name: 'Offline', value: offlineDevices, color: STATUS_COLORS.offline },
    ];
    return list.filter((s) => s.value > 0);
  }, [onlineDevices, warningDevices, offlineDevices]);

  // Chart 4: Algorithm & Recovery Performance
  const dijkstraStats = useMemo(
    () => computeAlgorithmStats(filteredRecoveries, 'dijkstra'),
    [filteredRecoveries]
  );
  const bfsStats = useMemo(
    () => computeAlgorithmStats(filteredRecoveries, 'bfs'),
    [filteredRecoveries]
  );

  const algorithmChartData = useMemo(
    () => [
      {
        algorithm: 'dijkstra' as const,
        name: 'Dijkstra',
        runs: dijkstraStats.runs,
        verified: dijkstraStats.verifiedCount,
        failed: Math.max(0, dijkstraStats.runs - dijkstraStats.verifiedCount),
      },
      {
        algorithm: 'bfs' as const,
        name: 'BFS',
        runs: bfsStats.runs,
        verified: bfsStats.verifiedCount,
        failed: Math.max(0, bfsStats.runs - bfsStats.verifiedCount),
      },
    ],
    [dijkstraStats, bfsStats]
  );

  // Apply drill-down filter to supporting tables
  const drilledFaults = useMemo(() => {
    if (drillFilter.kind === 'fault_date') {
      return filteredFaults.filter(
        (f) => new Date(f.createdAt).toISOString().slice(0, 10) === drillFilter.dateKey
      );
    }
    if (drillFilter.kind === 'fault_severity') {
      return filteredFaults.filter((f) => f.severity === drillFilter.severity);
    }
    if (drillFilter.kind === 'fault_type') {
      return filteredFaults.filter((f) => f.type === drillFilter.faultType);
    }
    return filteredFaults;
  }, [filteredFaults, drillFilter]);

  const drilledRecoveries = useMemo(() => {
    if (drillFilter.kind === 'recovery_algo') {
      return filteredRecoveries.filter((r) => r.algorithm === drillFilter.algorithm);
    }
    return filteredRecoveries;
  }, [filteredRecoveries, drillFilter]);

  const drilledDevices = useMemo(() => {
    if (drillFilter.kind === 'device_status') {
      return devices.filter((d) => d.status === drillFilter.status);
    }
    return devices;
  }, [devices, drillFilter]);

  const applyDrillDown = (tab: DrillDownTab, nextFilter: DrillDownFilter) => {
    setActiveTab(tab);
    setDrillFilter(nextFilter);
    recordsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  return (
    <div className="space-y-6">
      {/* Header & Date Range + PDF Export Controls */}
      <section className="rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] text-[#0F2A4A]">
              <BarChart3 className="h-6 w-6" strokeWidth={2} />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold tracking-tight text-[#0F2A4A]">
                Network Analytics
              </h2>
              <p className="text-base text-[#64748B]">
                Metrics computed directly from campus devices, faults, and recovery runs. Click any chart bar or slice to drill down.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-lg border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2">
              <Calendar className="h-4 w-4 text-[#64748B] shrink-0" strokeWidth={2} />
              <select
                aria-label="Analytics date range"
                value={dateRange}
                onChange={(e) => {
                  setDateRange(e.target.value as DateRangePreset);
                  setDrillFilter({ kind: 'none' });
                }}
                className="bg-transparent text-sm font-semibold text-[#0F2A4A] focus:outline-none cursor-pointer"
              >
                {DATE_RANGE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id} className="bg-[#FFFFFF] text-[#1E293B]">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {dateRange === 'custom' && (
              <div className="flex items-center gap-2 text-sm">
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomDateRange(e.target.value, customEndDate)}
                  className="h-10 rounded-lg border-2 border-[#CBD5E1] bg-[#FFFFFF] px-3 text-sm text-[#1E293B]"
                />
                <span className="font-medium text-[#64748B]">to</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomDateRange(customStartDate, e.target.value)}
                  className="h-10 rounded-lg border-2 border-[#CBD5E1] bg-[#FFFFFF] px-3 text-sm text-[#1E293B]"
                />
              </div>
            )}

            {permissions.canExportReport && (
              <button
                type="button"
                onClick={() => setPdfModalOpen(true)}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0F766E] px-5 text-sm font-bold text-white hover:bg-[#115E59] transition-colors whitespace-nowrap"
              >
                <FileText className="h-4 w-4" strokeWidth={2} />
                <span>Export PDF Report</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 4-Card KPI Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* KPI 1: Network Health */}
        <div className="rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-5">
          <div className="flex items-center justify-between text-sm font-semibold text-[#64748B]">
            <span>Network Health</span>
            <Activity className="h-5 w-5 text-[#0F2A4A]" strokeWidth={2} />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-display text-3xl font-bold text-[#0F2A4A] tabular-nums">
              {health.isEmpty ? 'No Data' : `${health.score.toFixed(1)}%`}
            </span>
            <span className={`text-xs font-bold ${health.textColorClass}`}>
              {health.level}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2.5 text-xs font-semibold text-[#64748B] tabular-nums">
            <span>Devices {health.deviceAvailabilityPct.toFixed(0)}%</span>
            <span aria-hidden="true">·</span>
            <span>Links {health.connectionAvailabilityPct.toFixed(0)}%</span>
          </div>
        </div>

        {/* KPI 2: Faults in Period */}
        <div className="rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-5">
          <div className="flex items-center justify-between text-sm font-semibold text-[#64748B]">
            <span>Faults ({periodLabel})</span>
            <AlertTriangle className="h-5 w-5 text-[#0F766E]" strokeWidth={2} />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-display text-3xl font-bold text-[#0F2A4A] tabular-nums">
              {filteredFaults.length}
            </span>
            {criticalFaultsCount > 0 && (
              <span className="text-xs font-bold text-[#B91C1C] tabular-nums">
                {criticalFaultsCount} critical
              </span>
            )}
          </div>
          <div className="mt-2 flex items-center gap-2.5 text-xs font-semibold text-[#64748B] tabular-nums">
            <span className="text-[#B91C1C]">{activeFaultsCount} active</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#047857]">{resolvedFaultsCount} resolved</span>
          </div>
        </div>

        {/* KPI 3: Recovery Success Rate */}
        <div className="rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-5">
          <div className="flex items-center justify-between text-sm font-semibold text-[#64748B]">
            <span>Recovery Success Rate</span>
            <ShieldCheck className="h-5 w-5 text-[#047857]" strokeWidth={2} />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-display text-3xl font-bold text-[#0F2A4A] tabular-nums">
              {recoverySuccessRate}
            </span>
            <span className="text-xs font-semibold text-[#64748B] tabular-nums">
              avg {avgRecoverySec}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2.5 text-xs font-semibold text-[#64748B] tabular-nums">
            <span className="text-[#047857]">{successfulRecoveries} succeeded</span>
            <span aria-hidden="true">·</span>
            <span className={failedRecoveries > 0 ? 'text-[#B91C1C]' : 'text-[#64748B]'}>
              {failedRecoveries} failed
            </span>
          </div>
        </div>

        {/* KPI 4: Link Availability */}
        <div className="rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-5">
          <div className="flex items-center justify-between text-sm font-semibold text-[#64748B]">
            <span>Active / Failed Links</span>
            <Link2 className="h-5 w-5 text-[#0F2A4A]" strokeWidth={2} />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-display text-3xl font-bold text-[#0F2A4A] tabular-nums">
              {activeLinks} / {links.length}
            </span>
            <span className="text-xs font-semibold text-[#64748B] tabular-nums">
              {links.length > 0 ? `${health.connectionAvailabilityPct.toFixed(0)}% avail.` : 'No links'}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2.5 text-xs font-semibold text-[#64748B] tabular-nums">
            <span className={degradedLinks > 0 ? 'text-[#115E59]' : 'text-[#64748B]'}>
              {degradedLinks} degraded
            </span>
            <span aria-hidden="true">·</span>
            <span className={failedLinks > 0 ? 'text-[#B91C1C]' : 'text-[#64748B]'}>
              {failedLinks} failed
            </span>
          </div>
        </div>
      </section>

      {/* 2x2 Charts Grid */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Chart 1: Faults Over Time */}
        <div className="flex flex-col rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0F2A4A]">
                Faults Over Time
              </h3>
              <p className="mt-0.5 text-sm text-[#64748B]">
                Daily incident counts by status · click any bar to inspect faults
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold text-[#1E293B]">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#B91C1C]" />
                Active
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0F766E]" />
                Recovering
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0F2A4A]" />
                Resolved
              </span>
            </div>
          </div>

          <div className="mt-5 h-[240px] w-full">
            {faultTimeline.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 text-center">
                <CheckCircle2 className="h-7 w-7 text-[#94A3B8]" strokeWidth={2} />
                <p className="mt-2 text-sm font-bold text-[#1E293B]">
                  No faults recorded in {periodLabel}
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  Inject a fault from Dashboard or Fault Management to populate timeline trends.
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={faultTimeline} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="label" stroke="#64748B" fontSize={12} fontWeight={600} tickLine={false} />
                  <YAxis
                    allowDecimals={false}
                    stroke="#64748B"
                    fontSize={12}
                    fontWeight={600}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,42,74,0.05)' }}
                    contentStyle={tooltipStyle}
                    formatter={(value, name) => [value ?? 0, String(name ?? '')]}
                  />
                  <Bar
                    dataKey="active"
                    name="Active"
                    stackId="faults"
                    fill="#B91C1C"
                    radius={[0, 0, 0, 0]}
                    className="cursor-pointer"
                    onClick={(_, index) => {
                      const bucket = faultTimeline[index];
                      if (bucket) {
                        applyDrillDown('faults', {
                          kind: 'fault_date',
                          dateKey: bucket.dateKey,
                          label: `Faults on ${bucket.label}`,
                        });
                      }
                    }}
                  />
                  <Bar
                    dataKey="recovering"
                    name="Recovering"
                    stackId="faults"
                    fill="#0F766E"
                    className="cursor-pointer"
                    onClick={(_, index) => {
                      const bucket = faultTimeline[index];
                      if (bucket) {
                        applyDrillDown('faults', {
                          kind: 'fault_date',
                          dateKey: bucket.dateKey,
                          label: `Faults on ${bucket.label}`,
                        });
                      }
                    }}
                  />
                  <Bar
                    dataKey="resolved"
                    name="Resolved"
                    stackId="faults"
                    fill={navyBarFill}
                    radius={[4, 4, 0, 0]}
                    className="cursor-pointer"
                    onClick={(_, index) => {
                      const bucket = faultTimeline[index];
                      if (bucket) {
                        applyDrillDown('faults', {
                          kind: 'fault_date',
                          dateKey: bucket.dateKey,
                          label: `Faults on ${bucket.label}`,
                        });
                      }
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Chart 2: Faults by Severity & Type */}
        <div className="flex flex-col rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-6">
          <div>
            <h3 className="font-display text-lg font-bold text-[#0F2A4A]">
              Faults by Severity &amp; Type
            </h3>
            <p className="mt-0.5 text-sm text-[#64748B]">
              Click a severity bar or fault type to filter supporting fault records
            </p>
          </div>

          <div className="mt-5 h-[185px] w-full">
            {filteredFaults.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 text-center">
                <AlertTriangle className="h-7 w-7 text-[#94A3B8]" strokeWidth={2} />
                <p className="mt-2 text-sm font-bold text-[#1E293B]">
                  No severity distribution available
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={severityChartData}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="label" stroke="#64748B" fontSize={12} fontWeight={600} tickLine={false} />
                  <YAxis
                    allowDecimals={false}
                    stroke="#64748B"
                    fontSize={12}
                    fontWeight={600}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,42,74,0.05)' }}
                    contentStyle={tooltipStyle}
                    formatter={(value) => [value ?? 0, 'Faults']}
                  />
                  <Bar
                    dataKey="count"
                    radius={[5, 5, 0, 0]}
                    className="cursor-pointer"
                    onClick={(_, index) => {
                      const item = severityChartData[index];
                      if (item && item.count > 0) {
                        applyDrillDown('faults', {
                          kind: 'fault_severity',
                          severity: item.severity,
                          label: `Severity: ${item.label}`,
                        });
                      }
                    }}
                  >
                    {severityChartData.map((entry) => (
                      <Cell key={entry.severity} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Clickable Fault Type Breakdown */}
          {faultTypeBreakdown.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t-2 border-[#E2E8F0] pt-3">
              <span className="text-xs font-bold text-[#64748B]">By type:</span>
              {faultTypeBreakdown.map((item) => {
                const isSelected =
                  drillFilter.kind === 'fault_type' && drillFilter.faultType === item.type;
                return (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() =>
                      applyDrillDown('faults', {
                        kind: 'fault_type',
                        faultType: item.type,
                        label: `Type: ${item.label}`,
                      })
                    }
                    className={`inline-flex items-center gap-1.5 rounded-md border-2 px-2.5 py-1 text-xs font-bold transition-colors tabular-nums ${
                      isSelected
                        ? 'border-[#0F2A4A] bg-[#0F2A4A] text-white'
                        : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#1E293B] hover:border-[#0F2A4A]'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span className="font-mono opacity-80">{item.count}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Chart 3: Device & Connection Availability */}
        <div className="flex flex-col rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-6">
          <div>
            <h3 className="font-display text-lg font-bold text-[#0F2A4A]">
              Device &amp; Connection Availability
            </h3>
            <p className="mt-0.5 text-sm text-[#64748B]">
              Live hardware and link status · click a slice or status row to filter devices
            </p>
          </div>

          {devices.length === 0 ? (
            <div className="mt-5 flex h-[240px] flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 text-center">
              <Server className="h-7 w-7 text-[#94A3B8]" strokeWidth={2} />
              <p className="mt-2 text-sm font-bold text-[#1E293B]">No devices configured</p>
              <p className="mt-1 text-xs text-[#64748B]">
                Add devices in Network Designer or Device Manager to monitor availability.
              </p>
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-1 items-center gap-5 sm:grid-cols-12">
              <div className="h-[200px] sm:col-span-5">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={deviceAvailabilityData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={78}
                      paddingAngle={3}
                      stroke={pieStroke}
                      strokeWidth={2}
                      className="cursor-pointer"
                      onClick={(_, index) => {
                        const slice = deviceAvailabilityData[index];
                        if (slice) {
                          applyDrillDown('devices', {
                            kind: 'device_status',
                            status: slice.status,
                            label: `Device Status: ${slice.name}`,
                          });
                        }
                      }}
                    >
                      {deviceAvailabilityData.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={
                            entry.status === 'online'
                              ? navyBarFill
                              : entry.status === 'warning'
                              ? tealBarFill
                              : isDark
                              ? '#F87171'
                              : '#B91C1C'
                          }
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value, name) => [value ?? 0, String(name ?? '')]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2.5 sm:col-span-7">
                {(
                  [
                    {
                      status: 'online' as const,
                      label: 'Online Devices',
                      count: onlineDevices,
                      dot: 'bg-[#0F2A4A]',
                      text: 'text-[#0F2A4A]',
                    },
                    {
                      status: 'warning' as const,
                      label: 'Warning / Isolated',
                      count: warningDevices,
                      dot: 'bg-[#0F766E]',
                      text: 'text-[#115E59]',
                    },
                    {
                      status: 'offline' as const,
                      label: 'Offline Devices',
                      count: offlineDevices,
                      dot: 'bg-[#B91C1C]',
                      text: 'text-[#B91C1C]',
                    },
                  ] as const
                ).map((row) => (
                  <button
                    key={row.status}
                    type="button"
                    onClick={() =>
                      applyDrillDown('devices', {
                        kind: 'device_status',
                        status: row.status,
                        label: `Device Status: ${row.label}`,
                      })
                    }
                    className="flex w-full items-center justify-between rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-semibold hover:border-[#0F2A4A] transition-colors"
                  >
                    <span className="flex items-center gap-2.5 text-[#1E293B]">
                      <span className={`h-3 w-3 rounded-full ${row.dot}`} />
                      {row.label}
                    </span>
                    <span className={`font-mono font-bold tabular-nums ${row.text}`}>
                      {row.count} ({devices.length > 0 ? Math.round((row.count / devices.length) * 100) : 0}%)
                    </span>
                  </button>
                ))}

                {/* Link Availability Summary Bar */}
                <div className="rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-[#1E293B]">Connection Availability</span>
                    <span className="font-mono text-[#0F2A4A] tabular-nums">
                      {links.length > 0 ? `${health.connectionAvailabilityPct.toFixed(1)}%` : '0%'}
                    </span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                    <div
                      className="h-full bg-[#0F2A4A] transition-all duration-300"
                      style={{ width: `${Math.min(100, Math.max(0, health.connectionAvailabilityPct))}%` }}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs font-semibold text-[#64748B] tabular-nums">
                    <span>{activeLinks} active</span>
                    <span>{degradedLinks} degraded</span>
                    <span>{failedLinks} failed</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Chart 4: Algorithm & Recovery Performance */}
        <div className="flex flex-col rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0F2A4A]">
                Algorithm &amp; Recovery Performance
              </h3>
              <p className="mt-0.5 text-sm text-[#64748B]">
                Dijkstra vs. BFS recorded runs · click a bar to filter recovery attempts
              </p>
            </div>
            <GitCompare className="h-5 w-5 text-[#64748B]" strokeWidth={2} />
          </div>

          <div className="mt-5 h-[165px] w-full">
            {totalRecoveries === 0 ? (
              <div className="flex h-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 text-center">
                <ShieldCheck className="h-7 w-7 text-[#94A3B8]" strokeWidth={2} />
                <p className="mt-2 text-sm font-bold text-[#1E293B]">
                  No recovery or algorithm comparison runs in {periodLabel}
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  Run Algorithm Compare or recover a fault to record execution metrics.
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={algorithmChartData}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="name" stroke="#64748B" fontSize={12} fontWeight={600} tickLine={false} />
                  <YAxis
                    allowDecimals={false}
                    stroke="#64748B"
                    fontSize={12}
                    fontWeight={600}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,42,74,0.05)' }}
                    contentStyle={tooltipStyle}
                    formatter={(value, name) => [value ?? 0, String(name ?? '')]}
                  />
                  <Bar
                    dataKey="verified"
                    name="Successful / Verified"
                    fill={navyBarFill}
                    radius={[4, 4, 0, 0]}
                    className="cursor-pointer"
                    onClick={(_, index) => {
                      const row = algorithmChartData[index];
                      if (row && row.runs > 0) {
                        applyDrillDown('recoveries', {
                          kind: 'recovery_algo',
                          algorithm: row.algorithm,
                          label: `Algorithm: ${row.name}`,
                        });
                      }
                    }}
                  />
                  <Bar
                    dataKey="failed"
                    name="Failed"
                    fill="#B91C1C"
                    radius={[4, 4, 0, 0]}
                    className="cursor-pointer"
                    onClick={(_, index) => {
                      const row = algorithmChartData[index];
                      if (row && row.runs > 0) {
                        applyDrillDown('recoveries', {
                          kind: 'recovery_algo',
                          algorithm: row.algorithm,
                          label: `Algorithm: ${row.name}`,
                        });
                      }
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Compact Algorithm Comparison Metrics Strip */}
          <div className="mt-4 grid grid-cols-2 gap-3 border-t-2 border-[#E2E8F0] pt-4">
            <div className="rounded-lg border-2 border-[#0F2A4A] bg-[#F8FAFC] px-3.5 py-2.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-bold text-[#0F2A4A]">Dijkstra</span>
                <span className="font-mono text-xs font-semibold text-[#64748B] tabular-nums">
                  {dijkstraStats.runs} run(s)
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-xs font-semibold text-[#1E293B] tabular-nums">
                <span>Cost {dijkstraStats.avgCost}</span>
                <span>Hops {dijkstraStats.avgHops}</span>
                <span className="font-mono text-[#0F2A4A]">{dijkstraStats.avgExecMs}</span>
              </div>
            </div>

            <div className="rounded-lg border-2 border-[#0F766E] bg-[#F0FDFA] px-3.5 py-2.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-bold text-[#115E59]">BFS</span>
                <span className="font-mono text-xs font-semibold text-[#134E4A] tabular-nums">
                  {bfsStats.runs} run(s)
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-xs font-semibold text-[#1E293B] tabular-nums">
                <span>Cost {bfsStats.avgCost}</span>
                <span>Hops {bfsStats.avgHops}</span>
                <span className="font-mono text-[#115E59]">{bfsStats.avgExecMs}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Drill-Down Supporting Records Panel */}
      <section
        ref={recordsSectionRef}
        className="rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'faults' as const, label: 'Fault Records', count: drilledFaults.length },
                { id: 'recoveries' as const, label: 'Recovery Attempts', count: drilledRecoveries.length },
                { id: 'devices' as const, label: 'Device Inventory', count: drilledDevices.length },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-lg border-2 px-3.5 py-2 text-sm font-bold transition-colors tabular-nums ${
                    isActive
                      ? 'border-[#0F2A4A] bg-[#0F2A4A] text-white'
                      : 'border-transparent text-[#64748B] hover:border-[#CBD5E1] hover:bg-[#FFFFFF] hover:text-[#0F2A4A]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono text-xs opacity-90">{tab.count}</span>
                </button>
              );
            })}
          </div>

          {drillFilter.kind !== 'none' && (
            <div className="flex items-center gap-2 rounded-lg border-2 border-[#5EEAD4] bg-[#F0FDFA] px-3 py-1.5 text-xs font-bold text-[#115E59]">
              <Filter className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
              <span>Drill-down: {drillFilter.label}</span>
              <button
                type="button"
                onClick={() => setDrillFilter({ kind: 'none' })}
                aria-label="Clear drill-down filter"
                className="ml-1 rounded p-0.5 text-[#115E59] hover:bg-[#CCFBF1]"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
            </div>
          )}
        </div>

        {/* Tab 1: Fault Records */}
        {activeTab === 'faults' && (
          <div className="overflow-x-auto">
            {drilledFaults.length === 0 ? (
              <div className="px-6 py-12 text-center text-base text-[#64748B]">
                No fault records match the selected period or filter.
              </div>
            ) : (
              <table className="w-full text-left text-base">
                <thead className="border-b-2 border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  <tr>
                    <th className="px-5 py-3.5">Fault ID</th>
                    <th className="px-5 py-3.5">Type</th>
                    <th className="px-5 py-3.5">Affected Component</th>
                    <th className="px-5 py-3.5">Department</th>
                    <th className="px-5 py-3.5">Severity</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {drilledFaults.map((f) => (
                    <tr key={f.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="px-5 py-4 font-mono text-sm font-semibold text-[#0F2A4A]">
                        {f.id}
                      </td>
                      <td className="px-5 py-4 text-sm font-medium text-[#1E293B]">
                        {formatFaultTypeLabel(f.type)}
                      </td>
                      <td className="px-5 py-4 font-bold text-[#1E293B]">
                        {f.affectedComponentName}
                      </td>
                      <td className="px-5 py-4 text-sm text-[#64748B]">{f.department}</td>
                      <td className="px-5 py-4">
                        <span
                          className={`text-xs font-bold uppercase ${
                            f.severity === 'critical'
                              ? 'text-[#B91C1C]'
                              : f.severity === 'high'
                              ? 'text-[#BE123C]'
                              : f.severity === 'medium'
                              ? 'text-[#115E59]'
                              : 'text-[#0F2A4A]'
                          }`}
                        >
                          {f.severity}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`text-sm font-bold capitalize ${
                            f.status === 'resolved'
                              ? 'text-[#047857]'
                              : f.status === 'recovering'
                              ? 'text-[#115E59]'
                              : 'text-[#B91C1C]'
                          }`}
                        >
                          {f.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right font-mono text-xs font-semibold text-[#64748B] tabular-nums whitespace-nowrap">
                        {formatDateTime(f.createdAt, timeFormat)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Tab 2: Recovery Attempts */}
        {activeTab === 'recoveries' && (
          <div className="overflow-x-auto">
            {drilledRecoveries.length === 0 ? (
              <div className="px-6 py-12 text-center text-base text-[#64748B]">
                No recovery or comparison runs match the selected period or filter.
              </div>
            ) : (
              <table className="w-full text-left text-base tabular-nums">
                <thead className="border-b-2 border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  <tr>
                    <th className="px-5 py-3.5">Attempt ID</th>
                    <th className="px-5 py-3.5">Fault / Run</th>
                    <th className="px-5 py-3.5">Algorithm</th>
                    <th className="px-5 py-3.5">Endpoints</th>
                    <th className="px-5 py-3.5 text-right">Hops</th>
                    <th className="px-5 py-3.5 text-right">Path Cost</th>
                    <th className="px-5 py-3.5 text-right">Exec Time</th>
                    <th className="px-5 py-3.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {drilledRecoveries.map((r) => (
                    <tr key={r.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="px-5 py-4 font-mono text-sm font-semibold text-[#0F2A4A]">
                        {r.id}
                      </td>
                      <td className="px-5 py-4 font-mono text-sm text-[#64748B]">{r.faultId}</td>
                      <td className="px-5 py-4">
                        <span
                          className={`text-xs font-bold uppercase ${
                            r.algorithm === 'dijkstra' ? 'text-[#0F2A4A]' : 'text-[#115E59]'
                          }`}
                        >
                          {r.algorithm}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-mono text-sm font-semibold text-[#1E293B]">
                        {r.sourceId} → {r.destinationId}
                      </td>
                      <td className="px-5 py-4 text-right font-bold text-[#1E293B]">{r.hops}</td>
                      <td className="px-5 py-4 text-right font-bold text-[#1E293B]">
                        {r.pathCost}
                      </td>
                      <td className="px-5 py-4 text-right font-mono text-xs font-semibold text-[#64748B]">
                        {r.executionTimeMs.toFixed(3)} ms
                      </td>
                      <td className="px-5 py-4 text-right">
                        <span
                          className={`text-sm font-bold capitalize ${
                            r.status === 'successful'
                              ? 'text-[#047857]'
                              : r.status === 'failed'
                              ? 'text-[#B91C1C]'
                              : 'text-[#115E59]'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Tab 3: Device Inventory */}
        {activeTab === 'devices' && (
          <div className="overflow-x-auto">
            {drilledDevices.length === 0 ? (
              <div className="px-6 py-12 text-center text-base text-[#64748B]">
                No devices match the selected filter.
              </div>
            ) : (
              <table className="w-full text-left text-base tabular-nums">
                <thead className="border-b-2 border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  <tr>
                    <th className="px-5 py-3.5">Device ID</th>
                    <th className="px-5 py-3.5">Name</th>
                    <th className="px-5 py-3.5">Type</th>
                    <th className="px-5 py-3.5">Department</th>
                    <th className="px-5 py-3.5">IP Address</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {drilledDevices.map((d) => (
                    <tr key={d.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="px-5 py-4 font-mono text-sm font-semibold text-[#0F2A4A]">
                        {d.id}
                      </td>
                      <td className="px-5 py-4 font-bold text-[#1E293B]">{d.name}</td>
                      <td className="px-5 py-4 text-sm font-medium text-[#1E293B]">
                        {formatDeviceTypeLabel(d.type)}
                      </td>
                      <td className="px-5 py-4 text-sm text-[#64748B]">{d.department}</td>
                      <td className="px-5 py-4 font-mono text-sm font-medium text-[#64748B]">
                        {d.ip}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`text-sm font-bold capitalize ${
                            d.status === 'online'
                              ? 'text-[#047857]'
                              : d.status === 'warning'
                              ? 'text-[#115E59]'
                              : 'text-[#B91C1C]'
                          }`}
                        >
                          {d.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => openTopologyWithDevice(d.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs font-bold text-[#0F2A4A] hover:border-[#0F766E] hover:text-[#0F766E] transition-colors"
                        >
                          <span>Topology</span>
                          <ExternalLink className="h-3.5 w-3.5" strokeWidth={2} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </section>

      {/* PDF Report Builder & Preview Modal */}
      <PdfReportModal
        open={pdfModalOpen}
        onClose={() => setPdfModalOpen(false)}
        defaultTitle="CampusNet Network Analytics Report"
      />
    </div>
  );
}
