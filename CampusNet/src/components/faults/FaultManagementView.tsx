import { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Eye,
  MapPin,
  PencilRuler,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  ZapOff,
} from 'lucide-react';
import { useNetwork } from '../../store/networkStore';
import { FaultRecord, FaultSeverity, FaultStatus, FaultType } from '../../types/network';
import { formatShortDateTime } from '../../utils/dateRange';
import { FAULT_SEVERITY_META } from '../../utils/faultMeta';
import { FaultDetailsDrawer } from './FaultDetailsDrawer';
import { ManualFaultModal } from './ManualFaultModal';

type SortKey = 'createdAt' | 'id' | 'severity' | 'type' | 'status';

const SEVERITY_ORDER: Record<FaultSeverity, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

const TYPE_LABELS: Record<FaultType, string> = {
  router_failure: 'Router Failure',
  switch_failure: 'Switch Failure',
  server_failure: 'Server Failure',
  ap_failure: 'Access Point Failure',
  link_failure: 'Link Failure',
};

const PAGE_SIZE = 10;

interface FaultManagementViewProps {
  onRequestReset: () => void;
}

export function FaultManagementView({ onRequestReset }: FaultManagementViewProps) {
  const {
    devices,
    links,
    faults,
    permissions,
    timeFormat,
    simulateRandomFault,
    restoreDevice,
    runQuickRecovery,
    openTopologyWithDevice,
    setActiveModule,
  } = useNetwork();

  const [severityFilter, setSeverityFilter] = useState<FaultSeverity | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<FaultStatus | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<FaultType | 'all'>('all');
  const [sortKey, setSortKey] = useState<SortKey>('createdAt');
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);

  const [manualModalOpen, setManualModalOpen] = useState<boolean>(false);
  const [selectedFaultId, setSelectedFaultId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const active = faults.filter((f) => f.status === 'active');
    const resolved = faults.filter((f) => f.status === 'resolved');
    const criticalActive = active.filter((f) => f.severity === 'critical').length;
    const highActive = active.filter((f) => f.severity === 'high').length;
    const affectedDevices = devices.filter((d) => d.status !== 'online').length;
    const failedLinks = links.filter((l) => l.status === 'failed').length;
    const eligibleCount =
      devices.filter((d) => d.status === 'online' && d.type !== 'computer').length +
      links.filter((l) => l.status === 'active').length;

    return {
      activeCount: active.length,
      resolvedCount: resolved.length,
      criticalActive,
      highActive,
      affectedDevices,
      failedLinks,
      eligibleCount,
    };
  }, [devices, faults, links]);

  const filteredFaults = useMemo(() => {
    const list = faults.filter((f) => {
      if (severityFilter !== 'all' && f.severity !== severityFilter) return false;
      if (statusFilter !== 'all' && f.status !== statusFilter) return false;
      if (typeFilter !== 'all' && f.type !== typeFilter) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'createdAt') {
        cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      } else if (sortKey === 'severity') {
        cmp = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
      } else {
        cmp = a[sortKey].localeCompare(b[sortKey]);
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [faults, severityFilter, sortAsc, sortKey, statusFilter, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredFaults.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedFaults = filteredFaults.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const selectedFault: FaultRecord | null = useMemo(
    () => (selectedFaultId ? faults.find((f) => f.id === selectedFaultId) ?? null : null),
    [faults, selectedFaultId]
  );

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((v) => !v);
    else {
      setSortKey(key);
      setSortAsc(key !== 'createdAt');
    }
  };

  const handleLocateFault = (fault: FaultRecord) => {
    if (
      fault.affectedComponentKind === 'device' &&
      devices.some((d) => d.id === fault.affectedComponentId)
    ) {
      openTopologyWithDevice(fault.affectedComponentId);
    } else if (
      fault.affectedSourceId &&
      devices.some((d) => d.id === fault.affectedSourceId)
    ) {
      openTopologyWithDevice(fault.affectedSourceId);
    } else {
      setActiveModule('topology');
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#E2E8F0] bg-white px-5 py-4">
        <div className="flex flex-wrap items-center gap-3 text-sm text-[#64748B] tabular-nums">
          <span className="font-bold text-[#0F2A4A]">Fault Simulation Controls</span>
          <span aria-hidden="true">·</span>
          <span>{stats.eligibleCount} eligible active component(s)</span>
          {stats.activeCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-bold text-[#B91C1C]">
                {stats.activeCount} active fault(s)
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {permissions.canSimulateFault && (
            <>
              <button
                type="button"
                disabled={stats.eligibleCount === 0}
                onClick={simulateRandomFault}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#B91C1C] px-4 text-sm font-bold text-white hover:bg-[#991B1B] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <ZapOff className="h-4 w-4" strokeWidth={2} />
                <span>Generate Random Fault</span>
              </button>
              <button
                type="button"
                disabled={devices.length === 0 && links.length === 0}
                onClick={() => setManualModalOpen(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border-2 border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <SlidersHorizontal className="h-4 w-4 text-[#0F766E]" strokeWidth={2} />
                <span>Manual Fault</span>
              </button>
            </>
          )}
          {permissions.canResetSimulation && (
            <button
              type="button"
              disabled={devices.length === 0 && stats.activeCount === 0}
              onClick={onRequestReset}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border-2 border-[#E2E8F0] bg-white px-3.5 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4 text-[#64748B]" strokeWidth={2} />
              <span>Reset</span>
            </button>
          )}
        </div>
      </section>

      {/* Statistics KPI Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border-2 border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#64748B]">Active Faults</span>
            <AlertCircle
              strokeWidth={2}
              className={`h-5 w-5 ${stats.activeCount > 0 ? 'text-[#B91C1C]' : 'text-[#047857]'}`}
            />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-[#0F2A4A] tabular-nums">
            {stats.activeCount}
          </div>
          <div className="mt-1 text-sm text-[#64748B] tabular-nums">
            {stats.criticalActive} critical · {stats.highActive} high
          </div>
        </div>

        <div className="rounded-xl border-2 border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#64748B]">Impacted Components</span>
            <Activity
              strokeWidth={2}
              className={`h-5 w-5 ${
                stats.affectedDevices + stats.failedLinks > 0 ? 'text-[#0F766E]' : 'text-[#64748B]'
              }`}
            />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-[#0F2A4A] tabular-nums">
            {stats.affectedDevices + stats.failedLinks}
          </div>
          <div className="mt-1 text-sm text-[#64748B] tabular-nums">
            {stats.affectedDevices} device(s) · {stats.failedLinks} link(s)
          </div>
        </div>

        <div className="rounded-xl border-2 border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#64748B]">Resolved Faults</span>
            <CheckCircle2 className="h-5 w-5 text-[#047857]" strokeWidth={2} />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-[#0F2A4A] tabular-nums">
            {stats.resolvedCount}
          </div>
          <div className="mt-1 text-sm text-[#64748B]">
            Preserved in simulation history
          </div>
        </div>

        <div className="rounded-xl border-2 border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#64748B]">Total Fault Records</span>
            <AlertTriangle className="h-5 w-5 text-[#64748B]" strokeWidth={2} />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-[#0F2A4A] tabular-nums">
            {faults.length}
          </div>
          <div className="mt-1 text-sm text-[#64748B]">
            Multi-fault path exclusion active
          </div>
        </div>
      </section>

      {/* Filters & Fault Table */}
      <section className="overflow-hidden rounded-xl border-2 border-[#E2E8F0] bg-white">
        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3.5">
          {/* Severity Segmented Filter */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white p-1">
            {(['all', 'critical', 'high', 'medium', 'low'] as const).map((sev) => {
              const active = severityFilter === sev;
              return (
                <button
                  key={sev}
                  type="button"
                  onClick={() => {
                    setSeverityFilter(sev);
                    setPage(1);
                  }}
                  className={`rounded-md px-3 py-1.5 text-sm font-semibold capitalize transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#0F2A4A] text-white'
                      : 'text-[#64748B] hover:text-[#0F2A4A]'
                  }`}
                >
                  {sev === 'all' ? 'All Severities' : sev}
                </button>
              );
            })}
          </div>

          {/* Status & Type Dropdowns */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter faults by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as FaultStatus | 'all');
                setPage(1);
              }}
              className="h-10 rounded-lg border-2 border-[#E2E8F0] bg-white px-3 text-sm font-semibold text-[#1E293B] focus:border-[#0F2A4A] focus:outline-none cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="resolved">Resolved</option>
            </select>

            <select
              aria-label="Filter faults by type"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as FaultType | 'all');
                setPage(1);
              }}
              className="h-10 rounded-lg border-2 border-[#E2E8F0] bg-white px-3 text-sm font-semibold text-[#1E293B] focus:border-[#0F2A4A] focus:outline-none cursor-pointer"
            >
              <option value="all">All Fault Types</option>
              <option value="router_failure">Router Failure</option>
              <option value="switch_failure">Switch Failure</option>
              <option value="server_failure">Server Failure</option>
              <option value="ap_failure">Access Point Failure</option>
              <option value="link_failure">Link Failure</option>
            </select>
          </div>
        </div>

        {/* Table Body or Empty State */}
        {faults.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#E2E8F0] bg-[#F8FAFC] text-[#0F2A4A]">
              <ShieldCheck className="h-7 w-7" strokeWidth={2} />
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-[#0F2A4A]">
              {devices.length === 0 ? 'Build Your Network First' : 'No Simulated Faults Recorded'}
            </h2>
            <p className="mt-1 max-w-sm text-base text-[#64748B]">
              {devices.length === 0
                ? 'Create devices and links in Network Designer to test fault detection and multi-fault routing.'
                : 'Generate a random fault or manually select a component to test fault detection.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {devices.length === 0 ? (
                <button
                  type="button"
                  onClick={() => setActiveModule('designer')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2A4A] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#1E3A5F] transition-colors"
                >
                  <PencilRuler className="h-4 w-4 text-[#14B8A6]" strokeWidth={2} />
                  <span>Open Network Designer</span>
                </button>
              ) : (
                permissions.canSimulateFault && (
                  <>
                    <button
                      type="button"
                      disabled={stats.eligibleCount === 0}
                      onClick={simulateRandomFault}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#991B1B] disabled:opacity-40 transition-colors"
                    >
                      <ZapOff className="h-4 w-4" strokeWidth={2} />
                      <span>Generate Random Fault</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setManualModalOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] transition-colors"
                    >
                      <SlidersHorizontal className="h-4 w-4 text-[#0F766E]" strokeWidth={2} />
                      <span>Inject Manual Fault</span>
                    </button>
                  </>
                )
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b-2 border-[#E2E8F0] bg-[#F8FAFC] font-bold text-[#0F2A4A]">
                    <th className="px-4 py-3.5">
                      <button type="button" onClick={() => handleSort('id')} className="inline-flex items-center gap-1 hover:text-[#0F766E]">
                        Fault ID
                        <ArrowUpDown className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={2} />
                      </button>
                    </th>
                    <th className="px-4 py-3.5">
                      <button type="button" onClick={() => handleSort('type')} className="inline-flex items-center gap-1 hover:text-[#0F766E]">
                        Type
                        <ArrowUpDown className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={2} />
                      </button>
                    </th>
                    <th className="px-4 py-3.5">Affected Component</th>
                    <th className="px-4 py-3.5">
                      <button type="button" onClick={() => handleSort('severity')} className="inline-flex items-center gap-1 hover:text-[#0F766E]">
                        Severity
                        <ArrowUpDown className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={2} />
                      </button>
                    </th>
                    <th className="px-4 py-3.5">
                      <button type="button" onClick={() => handleSort('createdAt')} className="inline-flex items-center gap-1 hover:text-[#0F766E]">
                        Date / Time
                        <ArrowUpDown className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={2} />
                      </button>
                    </th>
                    <th className="px-4 py-3.5">
                      <button type="button" onClick={() => handleSort('status')} className="inline-flex items-center gap-1 hover:text-[#0F766E]">
                        Status
                        <ArrowUpDown className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={2} />
                      </button>
                    </th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {paginatedFaults.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-base text-[#64748B]">
                        No faults match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    paginatedFaults.map((fault) => {
                      const sev = FAULT_SEVERITY_META[fault.severity];
                      const SevIcon = sev.icon;
                      const isSelected = selectedFaultId === fault.id;
                      const isIsolationWarning =
                        fault.affectedComponentKind === 'device' &&
                        fault.description.startsWith('Connectivity lost:');

                      return (
                        <tr
                          key={fault.id}
                          onClick={() => setSelectedFaultId(fault.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-[#F0FDFA]' : 'hover:bg-[#F8FAFC]'
                          }`}
                        >
                          <td className="px-4 py-3.5 font-mono font-bold text-[#0F2A4A] whitespace-nowrap">
                            {fault.id}
                          </td>
                          <td className="px-4 py-3.5 text-[#1E293B] font-medium whitespace-nowrap">
                            {TYPE_LABELS[fault.type]}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-bold text-[#0F2A4A] truncate max-w-[260px]">
                              {fault.affectedComponentName}
                            </div>
                            <div className="font-mono text-xs text-[#64748B] truncate max-w-[260px]">
                              {fault.affectedComponentId} · {fault.department}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1.5 font-bold ${sev.textClass}`}>
                              <SevIcon className="h-4 w-4 shrink-0" strokeWidth={2} />
                              <span>{sev.label}</span>
                            </span>
                          </td>
                          <td className="px-4 py-3.5 font-mono text-[#64748B] tabular-nums whitespace-nowrap">
                            {formatShortDateTime(fault.createdAt, timeFormat)}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 font-bold capitalize ${
                                fault.status === 'resolved'
                                  ? 'text-[#047857]'
                                  : fault.status === 'recovering'
                                  ? 'text-[#0F766E]'
                                  : 'text-[#B91C1C]'
                              }`}
                            >
                              {fault.status === 'resolved' && <CheckCircle2 className="h-4 w-4" strokeWidth={2} />}
                              <span>{fault.status}</span>
                            </span>
                          </td>
                          <td
                            className="px-4 py-3.5 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setSelectedFaultId(fault.id)}
                                title="Inspect fault details"
                                aria-label={`Inspect fault ${fault.id}`}
                                className="flex h-8 w-8 items-center justify-center rounded-md text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F2A4A]"
                              >
                                <Eye className="h-4 w-4" strokeWidth={2} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleLocateFault(fault)}
                                title="Locate on Campus Map"
                                aria-label={`Locate ${fault.affectedComponentName} on map`}
                                className="flex h-8 w-8 items-center justify-center rounded-md text-[#64748B] hover:bg-[#F0FDFA] hover:text-[#0F766E]"
                              >
                                <MapPin className="h-4 w-4" strokeWidth={2} />
                              </button>
                              {fault.status === 'active' &&
                                permissions.canRecoverFault &&
                                !isIsolationWarning && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (fault.affectedComponentKind === 'device') {
                                        restoreDevice(fault.affectedComponentId);
                                      } else {
                                        runQuickRecovery(fault.id, 'dijkstra');
                                      }
                                    }}
                                    title="Quick recover"
                                    aria-label={`Recover fault ${fault.id}`}
                                    className="inline-flex h-8 items-center gap-1 rounded-md bg-[#0F766E] px-2.5 text-xs font-bold text-white hover:bg-[#115E59] transition-colors"
                                  >
                                    <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2} />
                                    <span>Recover</span>
                                  </button>
                                )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {filteredFaults.length > PAGE_SIZE && (
              <div className="flex items-center justify-between border-t-2 border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-sm text-[#64748B]">
                <span className="tabular-nums font-medium">
                  Showing {(safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, filteredFaults.length)} of{' '}
                  {filteredFaults.length}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-md border-2 border-[#E2E8F0] bg-white px-3 py-1.5 font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="font-mono font-bold text-[#0F2A4A] tabular-nums">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="rounded-md border-2 border-[#E2E8F0] bg-white px-3 py-1.5 font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      <ManualFaultModal
        open={manualModalOpen}
        onClose={() => setManualModalOpen(false)}
      />

      <FaultDetailsDrawer
        fault={selectedFault}
        onClose={() => setSelectedFaultId(null)}
      />
    </div>
  );
}
