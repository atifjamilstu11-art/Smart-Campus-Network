import { useMemo, useState } from 'react';
import { CheckCircle2, MapPin, ShieldCheck } from 'lucide-react';
import { useNetwork } from '../../store/networkStore';
import { FaultRecord, FaultSeverity } from '../../types/network';
import { formatShortDateTime } from '../../utils/dateRange';
import { FAULT_SEVERITY_META } from '../../utils/faultMeta';

interface RecentFaultsPanelProps {
  filteredFaults: FaultRecord[];
}

export function RecentFaultsPanel({ filteredFaults }: RecentFaultsPanelProps) {
  const {
    permissions,
    openTopologyWithDevice,
    setActiveModule,
    runQuickRecovery,
    timeFormat,
  } = useNetwork();

  const [severityFilter, setSeverityFilter] = useState<FaultSeverity | 'all'>('all');
  const [showAll, setShowAll] = useState(false);

  const severityCounts = useMemo(() => {
    const counts: Record<FaultSeverity, number> = { critical: 0, high: 0, medium: 0, low: 0 };
    for (const f of filteredFaults) {
      counts[f.severity] += 1;
    }
    return counts;
  }, [filteredFaults]);

  const visibleFaults = useMemo(() => {
    const list = filteredFaults.filter(
      (f) => severityFilter === 'all' || f.severity === severityFilter
    );
    return showAll ? list : list.slice(0, 5);
  }, [filteredFaults, severityFilter, showAll]);

  return (
    <section className="flex flex-col rounded-xl border-2 border-[#E2E8F0] bg-white p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold text-[#0F2A4A]">
          Recent Faults
        </h2>
        <div className="flex items-center gap-3">
          {filteredFaults.length > 0 && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="text-sm font-semibold text-[#64748B] hover:text-[#0F2A4A] whitespace-nowrap"
            >
              {showAll ? 'Compact' : `Expand (${filteredFaults.length})`}
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveModule('faults')}
            className="text-sm font-bold text-[#0F766E] hover:underline whitespace-nowrap"
          >
            Manage Faults
          </button>
        </div>
      </div>

      {/* Severity Summary Strip */}
      <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5 border-y border-[#E2E8F0] py-3.5">
        {(['critical', 'high', 'medium', 'low'] as FaultSeverity[]).map((sev) => {
          const meta = FAULT_SEVERITY_META[sev];
          const Icon = meta.icon;
          const active = severityFilter === sev;
          return (
            <button
              key={sev}
              type="button"
              onClick={() => setSeverityFilter((prev) => (prev === sev ? 'all' : sev))}
              className={`flex flex-col items-start rounded-lg border-2 px-3 py-2.5 text-left transition-colors ${
                active
                  ? 'border-[#0F2A4A] bg-[#F1F5F9]'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1]'
              }`}
            >
              <div className={`flex items-center gap-1.5 text-sm font-bold ${meta.textClass}`}>
                <Icon className="h-4 w-4 shrink-0" strokeWidth={2} />
                <span className="truncate">{meta.label}</span>
              </div>
              <span className="mt-1 font-mono text-2xl font-bold text-[#0F2A4A] tabular-nums">
                {severityCounts[sev]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Fault List */}
      <div className="mt-2 divide-y divide-[#E2E8F0]">
        {visibleFaults.length === 0 ? (
          <div className="py-10 text-center text-base text-[#64748B]">
            No faults recorded.
          </div>
        ) : (
          visibleFaults.map((fault) => {
            const meta = FAULT_SEVERITY_META[fault.severity];
            const Icon = meta.icon;
            return (
              <div
                key={fault.id}
                className="flex flex-col gap-2.5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className={`inline-flex items-center gap-1 font-bold ${meta.textClass}`}>
                      <Icon className="h-4 w-4" strokeWidth={2} />
                      {meta.label}
                    </span>
                    <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                    <span className="font-mono font-semibold text-[#0F2A4A]">{fault.id}</span>
                    <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                    <span className="text-[#64748B] font-medium">{fault.department}</span>
                  </div>
                  <div className="mt-1 text-base font-bold text-[#1E293B] truncate">
                    {fault.affectedComponentName}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-sm text-[#64748B] tabular-nums">
                    <span>{formatShortDateTime(fault.createdAt, timeFormat)}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        fault.status === 'resolved'
                          ? 'text-[#047857] font-bold inline-flex items-center gap-1'
                          : 'text-[#B91C1C] font-bold'
                      }
                    >
                      {fault.status === 'resolved' && <CheckCircle2 className="h-4 w-4" strokeWidth={2} />}
                      {fault.status === 'resolved' ? 'Resolved' : 'Active'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (fault.affectedComponentKind === 'device') {
                        openTopologyWithDevice(fault.affectedComponentId);
                      } else if (fault.affectedSourceId) {
                        openTopologyWithDevice(fault.affectedSourceId);
                      } else {
                        setActiveModule('topology');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#E2E8F0] bg-white px-3 py-1.5 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] transition-colors whitespace-nowrap"
                  >
                    <MapPin className="h-4 w-4 text-[#64748B]" strokeWidth={2} />
                    <span>Map</span>
                  </button>
                  {fault.status === 'active' && permissions.canRecoverFault && (
                    <button
                      type="button"
                      onClick={() => runQuickRecovery(fault.id, 'dijkstra')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3 py-1.5 text-sm font-bold text-white hover:bg-[#115E59] transition-colors whitespace-nowrap"
                    >
                      <ShieldCheck className="h-4 w-4" strokeWidth={2} />
                      <span>Recover</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
