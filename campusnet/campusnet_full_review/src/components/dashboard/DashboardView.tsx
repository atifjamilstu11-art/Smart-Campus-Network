import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertOctagon,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Eye,
  FileText,
  Link2,
  Network,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  X,
  Zap,
} from 'lucide-react';
import { useNetwork } from '../../store/networkStore';
import { DashboardWidgetVisibility, DateRangePreset } from '../../types/network';
import {
  DATE_RANGE_OPTIONS,
  filterRecordsByDateRange,
} from '../../utils/dateRange';
import {
  InteractiveCard,
  MotionReveal,
  SPRING_SNAPPY,
  StaggerGroup,
  StaggerItem,
} from '../common/MotionPrimitives';
import { PdfReportModal } from '../reports/PdfReportModal';
import { ActivityFeedPanel } from './ActivityFeedPanel';
import { DeviceAvailabilityCard } from './DeviceAvailabilityCard';
import { HealthGaugeCard } from './HealthGaugeCard';
import { NetworkTrafficCard } from './NetworkTrafficCard';
import { RecentFaultsPanel } from './RecentFaultsPanel';

const WIDGET_LABELS: { key: keyof DashboardWidgetVisibility; label: string }[] = [
  { key: 'kpiCards', label: 'Overview KPI Cards' },
  { key: 'healthGauge', label: 'Network Health Gauge' },
  { key: 'deviceAvailability', label: 'Device Availability Doughnut' },
  { key: 'networkTraffic', label: 'Network Traffic Line Chart' },
  { key: 'recoverySummary', label: 'Recovery & Algorithm Performance' },
  { key: 'recentFaults', label: 'Recent Faults Panel' },
  { key: 'activityFeed', label: 'Activity Timeline' },
];

interface DashboardViewProps {
  onRequestReset: () => void;
}

export function DashboardView({ onRequestReset }: DashboardViewProps) {
  const {
    devices,
    links,
    faults,
    recoveries,
    userProfile,
    permissions,
    dateRange,
    setDateRange,
    customStartDate,
    customEndDate,
    setCustomDateRange,
    isRefreshing,
    triggerManualRefresh,
    widgetVisibility,
    toggleWidget,
    resetWidgets,
    simulateRandomFault,
    setActiveModule,
    criticalBannerDismissed,
    dismissCriticalBanner,
  } = useNetwork();

  const [nowClock, setNowClock] = useState<Date>(() => new Date());
  const [widgetMenuOpen, setWidgetMenuOpen] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const widgetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowClock(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (widgetRef.current && !widgetRef.current.contains(e.target as Node)) {
        setWidgetMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const greeting = useMemo(() => {
    const hr = nowClock.getHours();
    if (hr < 12) return 'Good morning';
    if (hr < 18) return 'Good afternoon';
    return 'Good evening';
  }, [nowClock]);

  const { filteredFaults, filteredRecoveries } = useMemo(
    () =>
      filterRecordsByDateRange(
        faults,
        recoveries,
        dateRange,
        customStartDate,
        customEndDate
      ),
    [customEndDate, customStartDate, dateRange, faults, recoveries]
  );

  // Derived statistics from shared state
  const onlineDevices = devices.filter((d) => d.status === 'online').length;
  const warningDevices = devices.filter((d) => d.status === 'warning').length;
  const offlineDevices = devices.filter((d) => d.status === 'offline').length;

  const activeLinks = links.filter((l) => l.status === 'active').length;
  const degradedLinks = links.filter((l) => l.status === 'degraded').length;
  const failedLinks = links.filter((l) => l.status === 'failed').length;

  const activeFaults = filteredFaults.filter((f) => f.status === 'active');
  const criticalActiveFaults = activeFaults.filter((f) => f.severity === 'critical');
  const resolvedFaultsCount = filteredFaults.filter((f) => f.status === 'resolved').length;

  const totalRecoveryAttempts = filteredRecoveries.length;
  const successfulRecoveries = filteredRecoveries.filter((r) => r.status === 'successful').length;
  const failedRecoveries = filteredRecoveries.filter((r) => r.status === 'failed').length;
  const pendingRecoveries = filteredRecoveries.filter(
    (r) => r.status === 'pending' || r.status === 'processing'
  ).length;
  const recoverySuccessRate =
    totalRecoveryAttempts > 0
      ? `${(Math.round((successfulRecoveries / totalRecoveryAttempts) * 1000) / 10).toFixed(1)}%`
      : '—';
  const avgRecoverySec =
    totalRecoveryAttempts > 0
      ? `${(
          filteredRecoveries.reduce((sum, r) => sum + r.durationSec, 0) / totalRecoveryAttempts
        ).toFixed(1)}s`
      : '—';

  // Algorithm comparison summary from stored recovery attempts
  const dijkstraRuns = filteredRecoveries.filter((r) => r.algorithm === 'dijkstra');
  const bfsRuns = filteredRecoveries.filter((r) => r.algorithm === 'bfs');
  const dijkstraAvgMs = dijkstraRuns.length
    ? (dijkstraRuns.reduce((s, r) => s + r.executionTimeMs, 0) / dijkstraRuns.length).toFixed(2)
    : '—';
  const bfsAvgMs = bfsRuns.length
    ? (bfsRuns.reduce((s, r) => s + r.executionTimeMs, 0) / bfsRuns.length).toFixed(2)
    : '—';

  return (
    <div className="space-y-6">
      {/* Critical Alert Top Warning Banner */}
      <AnimatePresence initial={false}>
        {criticalActiveFaults.length > 0 && !criticalBannerDismissed && (
          <motion.div
            key="critical-fault-banner"
            initial={{ opacity: 0, y: -10, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.99 }}
            transition={SPRING_SNAPPY}
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#FECACA] bg-[#FEF2F2] px-5 py-3.5 text-base"
          >
            <div className="flex items-center gap-3 min-w-0">
              <AlertOctagon className="h-5 w-5 text-[#B91C1C] shrink-0" strokeWidth={2} />
              <div className="min-w-0">
                <span className="font-bold text-[#991B1B]">
                  {criticalActiveFaults.length} Critical Network Fault
                  {criticalActiveFaults.length > 1 ? 's' : ''} Active:
                </span>{' '}
                <span className="text-[#1E293B] font-medium">
                  {criticalActiveFaults[0].affectedComponentName} ({criticalActiveFaults[0].department})
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveModule('topology')}
                className="rounded-lg bg-[#B91C1C] px-3.5 py-2 text-sm font-bold text-white hover:bg-[#991B1B] transition-colors whitespace-nowrap"
              >
                Inspect on Topology
              </button>
              <button
                type="button"
                onClick={dismissCriticalBanner}
                aria-label="Dismiss critical banner"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#991B1B] hover:bg-[#FEE2E2] transition-colors"
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Smart Overview Header */}
      <section className="rounded-xl border-2 border-[#E2E8F0] bg-white p-6">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-[#64748B]">
              <span className="font-bold text-[#0F766E]">{userProfile.title}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums font-medium">
                {nowClock.toLocaleDateString([], {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </span>
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#0F2A4A] sm:text-3xl">
              {greeting}, {userProfile.name.split(' ')[0]}
            </h2>
          </div>

          {/* Role-Based Quick Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            {permissions.canSimulateFault && (
              <button
                type="button"
                onClick={simulateRandomFault}
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#0F766E] px-4 text-base font-bold text-white hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0"
              >
                <Zap className="h-4 w-4" strokeWidth={2} />
                <span>Simulate Fault</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveModule('topology')}
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#0F2A4A] px-4 text-base font-semibold text-white hover:bg-[#1E3A5F] transition-colors whitespace-nowrap shrink-0"
            >
              <Network className="h-4 w-4" strokeWidth={2} />
              <span>Campus Map</span>
            </button>
            {permissions.canResetSimulation && (
              <button
                type="button"
                onClick={onRequestReset}
                className="inline-flex h-11 items-center gap-2 rounded-lg border-2 border-[#E2E8F0] bg-white px-4 text-base font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] hover:bg-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-4 w-4 text-[#64748B]" strokeWidth={2} />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Control Strip: Date Range + Refresh + Show/Hide Widgets */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
              <Calendar className="h-4 w-4 text-[#0F2A4A] shrink-0" strokeWidth={2} />
              <select
                aria-label="Dashboard date range"
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value as DateRangePreset)}
                className="bg-transparent text-sm font-semibold text-[#1E293B] focus:outline-none cursor-pointer"
              >
                {DATE_RANGE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id} className="bg-white text-[#1E293B]">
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
                  className="h-10 rounded-lg border-2 border-[#E2E8F0] bg-white px-2.5 text-sm font-medium text-[#1E293B]"
                />
                <span className="text-[#64748B] font-medium">to</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomDateRange(customStartDate, e.target.value)}
                  className="h-10 rounded-lg border-2 border-[#E2E8F0] bg-white px-2.5 text-sm font-medium text-[#1E293B]"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {permissions.canExportReport && (
              <button
                type="button"
                onClick={() => setPdfModalOpen(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border-2 border-[#E2E8F0] bg-white px-3.5 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] hover:bg-[#F8FAFC] transition-colors"
              >
                <FileText className="h-4 w-4 text-[#0F766E]" strokeWidth={2} />
                <span>Export PDF</span>
              </button>
            )}

            <button
              type="button"
              onClick={triggerManualRefresh}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border-2 border-[#E2E8F0] bg-white px-3.5 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] hover:bg-[#F8FAFC] transition-colors"
            >
              <RefreshCw
                strokeWidth={2}
                className={`h-4 w-4 ${isRefreshing ? 'animate-spin text-[#0F766E]' : 'text-[#64748B]'}`}
              />
              <span>Refresh</span>
            </button>

            {/* Show / Hide Dashboard Widgets */}
            <div ref={widgetRef} className="relative">
              <button
                type="button"
                onClick={() => setWidgetMenuOpen((v) => !v)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border-2 border-[#E2E8F0] bg-white px-3.5 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] hover:bg-[#F8FAFC] transition-colors"
              >
                <SlidersHorizontal className="h-4 w-4 text-[#64748B]" strokeWidth={2} />
                <span>Widgets</span>
              </button>

              <AnimatePresence>
                {widgetMenuOpen && (
                  <motion.div
                    key="widgets-popover"
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.97 }}
                    transition={SPRING_SNAPPY}
                    style={{ transformOrigin: 'top right' }}
                    className="absolute right-0 z-20 mt-2 w-72 rounded-xl border-2 border-[#E2E8F0] bg-white p-3.5"
                  >
                    <div className="flex items-center justify-between pb-2.5 border-b border-[#E2E8F0]">
                      <span className="text-sm font-bold text-[#0F2A4A]">
                        Show / Hide Cards
                      </span>
                      <button
                        type="button"
                        onClick={resetWidgets}
                        className="text-sm font-bold text-[#0F766E] hover:underline"
                      >
                        Show all
                      </button>
                    </div>
                    <div className="mt-2 space-y-1">
                      {WIDGET_LABELS.map((item) => (
                        <label
                          key={item.key}
                          className="flex cursor-pointer items-center justify-between rounded-md px-2.5 py-2 text-sm font-medium text-[#1E293B] hover:bg-[#F1F5F9] transition-colors"
                        >
                          <span>{item.label}</span>
                          <input
                            type="checkbox"
                            checked={widgetVisibility[item.key]}
                            onChange={() => toggleWidget(item.key)}
                            className="h-4 w-4 accent-[#0F2A4A] rounded"
                          />
                        </label>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* KPI Cards Row */}
      {widgetVisibility.kpiCards && (
        <StaggerGroup
          immediate
          stagger={0.055}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          {/* Total Devices */}
          <StaggerItem>
            <InteractiveCard className="h-full rounded-xl border-2 border-[#E2E8F0] bg-white p-5 hover:border-[#0F2A4A] transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#64748B]">Campus Devices</span>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F1F5F9] text-[#0F2A4A]">
                  <Server className="h-5 w-5" strokeWidth={2} />
                </div>
              </div>
              <div className="mt-3 font-mono text-3xl font-bold text-[#0F2A4A] tabular-nums">
                {devices.length}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[#64748B] tabular-nums">
                <span className="text-[#047857] font-semibold">{onlineDevices} online</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#115E59] font-semibold">{warningDevices} warning</span>
                <span aria-hidden="true">·</span>
                <span className={offlineDevices > 0 ? 'text-[#B91C1C] font-bold' : 'text-[#64748B]'}>
                  {offlineDevices} offline
                </span>
              </div>
            </InteractiveCard>
          </StaggerItem>

          {/* Network Connections */}
          <StaggerItem>
            <InteractiveCard className="h-full rounded-xl border-2 border-[#E2E8F0] bg-white p-5 hover:border-[#0F2A4A] transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#64748B]">Active Connections</span>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F1F5F9] text-[#0F2A4A]">
                  <Link2 className="h-5 w-5" strokeWidth={2} />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-1.5 font-mono tabular-nums">
                <span className="text-3xl font-bold text-[#0F2A4A]">{activeLinks}</span>
                <span className="text-base font-semibold text-[#64748B]">/ {links.length}</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[#64748B] tabular-nums">
                <span className="text-[#115E59] font-semibold">{degradedLinks} degraded</span>
                <span aria-hidden="true">·</span>
                <span className={failedLinks > 0 ? 'text-[#B91C1C] font-bold' : 'text-[#64748B]'}>
                  {failedLinks} failed
                </span>
              </div>
            </InteractiveCard>
          </StaggerItem>

          {/* Faults Overview */}
          <StaggerItem>
            <InteractiveCard className="h-full rounded-xl border-2 border-[#E2E8F0] bg-white p-5 hover:border-[#0F2A4A] transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#64748B]">Active Faults</span>
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                    activeFaults.length > 0
                      ? 'bg-[#F0FDFA] text-[#0F766E]'
                      : 'bg-[#F1F5F9] text-[#0F2A4A]'
                  }`}
                >
                  <AlertTriangle className="h-5 w-5" strokeWidth={2} />
                </div>
              </div>
              <div className="mt-3 font-mono text-3xl font-bold text-[#0F2A4A] tabular-nums">
                {activeFaults.length}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[#64748B] tabular-nums">
                <span className={criticalActiveFaults.length > 0 ? 'text-[#B91C1C] font-bold' : 'text-[#64748B]'}>
                  {criticalActiveFaults.length} critical
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-[#047857] font-semibold">{resolvedFaultsCount} resolved</span>
              </div>
            </InteractiveCard>
          </StaggerItem>

          {/* Recovery Performance */}
          <StaggerItem>
            <InteractiveCard className="h-full rounded-xl border-2 border-[#E2E8F0] bg-white p-5 hover:border-[#0F2A4A] transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#64748B]">Recovery Success</span>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F0FDFA] text-[#0F766E]">
                  <ShieldCheck className="h-5 w-5" strokeWidth={2} />
                </div>
              </div>
              <div className="mt-3 font-mono text-3xl font-bold text-[#0F2A4A] tabular-nums">
                {recoverySuccessRate}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[#64748B] tabular-nums">
                <span className="font-medium text-[#1E293B]">{totalRecoveryAttempts} attempts</span>
                <span aria-hidden="true">·</span>
                <span>Avg {avgRecoverySec}</span>
              </div>
            </InteractiveCard>
          </StaggerItem>
        </StaggerGroup>
      )}

      {/* Primary Charts Grid: Health Gauge + Device Availability Doughnut + Traffic Line Chart */}
      {(widgetVisibility.healthGauge ||
        widgetVisibility.deviceAvailability ||
        widgetVisibility.networkTraffic) && (
        <MotionReveal immediate delay={0.14} className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          {widgetVisibility.healthGauge && <HealthGaugeCard />}
          {widgetVisibility.deviceAvailability && <DeviceAvailabilityCard />}
          {widgetVisibility.networkTraffic && <NetworkTrafficCard />}
        </MotionReveal>
      )}

      {/* Recovery & Algorithm Performance Summary Bar */}
      {widgetVisibility.recoverySummary && (
        <MotionReveal delay={0.05} className="rounded-xl border-2 border-[#E2E8F0] bg-white p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#0F2A4A]">
              Recovery & Algorithm Performance
            </h2>
            <button
              type="button"
              onClick={() => setActiveModule('topology')}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0F2A4A] hover:text-[#0F766E] hover:underline"
            >
              <Eye className="h-4 w-4" strokeWidth={2} />
              <span>Campus Map</span>
            </button>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-5 border-t border-[#E2E8F0] pt-5 sm:grid-cols-3 lg:grid-cols-6">
            <div>
              <div className="text-sm font-semibold text-[#64748B]">Successful</div>
              <div className="mt-1 flex items-center gap-1.5 font-mono text-2xl font-bold text-[#047857] tabular-nums">
                <CheckCircle2 className="h-5 w-5" strokeWidth={2} />
                {successfulRecoveries}
              </div>
            </div>
            <div>
              <div className="text-sm font-semibold text-[#64748B]">Pending</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#0F766E] tabular-nums">
                {pendingRecoveries}
              </div>
            </div>
            <div>
              <div className="text-sm font-semibold text-[#64748B]">Failed</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#B91C1C] tabular-nums">
                {failedRecoveries}
              </div>
            </div>
            <div>
              <div className="text-sm font-semibold text-[#64748B]">Avg Recovery</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#0F2A4A] tabular-nums">
                {avgRecoverySec}
              </div>
            </div>
            <div>
              <div className="text-sm font-semibold text-[#0F2A4A]">Dijkstra Avg</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#0F2A4A] tabular-nums">
                {dijkstraAvgMs === '—' ? '—' : `${dijkstraAvgMs} ms`}
              </div>
              <div className="text-xs font-medium text-[#64748B] tabular-nums">{dijkstraRuns.length} runs</div>
            </div>
            <div>
              <div className="text-sm font-semibold text-[#0F766E]">BFS Avg</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#0F2A4A] tabular-nums">
                {bfsAvgMs === '—' ? '—' : `${bfsAvgMs} ms`}
              </div>
              <div className="text-xs font-medium text-[#64748B] tabular-nums">{bfsRuns.length} runs</div>
            </div>
          </div>
        </MotionReveal>
      )}

      {/* Bottom Operational Split: Recent Faults + Activity Feed */}
      {(widgetVisibility.recentFaults || widgetVisibility.activityFeed) && (
        <MotionReveal delay={0.08} className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {widgetVisibility.recentFaults && (
            <RecentFaultsPanel filteredFaults={filteredFaults} />
          )}
          {widgetVisibility.activityFeed && <ActivityFeedPanel />}
        </MotionReveal>
      )}

      {/* PDF Report Builder & Preview Modal */}
      <PdfReportModal
        open={pdfModalOpen}
        onClose={() => setPdfModalOpen(false)}
        defaultTitle="CampusNet Dashboard Summary Report"
      />
    </div>
  );
}
