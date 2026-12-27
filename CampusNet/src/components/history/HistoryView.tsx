import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Clock,
  Download,
  ExternalLink,
  Network,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { useNetwork } from '../../store/networkStore';
import { DateRangePreset } from '../../types/network';
import {
  DATE_RANGE_OPTIONS,
  formatDateRangeLabel,
  formatDateTime,
  formatFaultTypeLabel,
  getDateRangeBounds,
} from '../../utils/dateRange';
import { generatePastHistoryPdf } from '../../utils/historyPdf';

type HistoryRange = 'all_time' | DateRangePreset;
type HistoryTab = 'all' | 'faults' | 'recoveries' | 'changes';

export function HistoryView() {
  const {
    faults,
    recoveries,
    activities,
    userProfile,
    timeFormat,
    openTopologyWithDevice,
    pushToast,
  } = useNetwork();

  const [range, setRange] = useState<HistoryRange>('all_time');
  const [customStart, setCustomStart] = useState(
    new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10)
  );
  const [customEnd, setCustomEnd] = useState(new Date().toISOString().slice(0, 10));
  const [activeTab, setActiveTab] = useState<HistoryTab>('all');

  const periodLabel = useMemo(() => {
    if (range === 'all_time') return 'All Past History';
    return formatDateRangeLabel(range, customStart, customEnd);
  }, [range, customStart, customEnd]);

  const { filteredFaults, filteredRecoveries, filteredActivities, changeEvents } = useMemo(() => {
    if (range === 'all_time') {
      return {
        filteredFaults: faults,
        filteredRecoveries: recoveries,
        filteredActivities: activities,
        changeEvents: activities.filter(
          (a) => a.category === 'device' || a.category === 'topology' || a.category === 'system'
        ),
      };
    }

    const { startMs, endMs } = getDateRangeBounds(range, customStart, customEnd);
    const inRange = (iso: string) => {
      const ts = new Date(iso).getTime();
      return ts >= startMs && ts <= endMs;
    };

    const fList = faults.filter((f) => inRange(f.createdAt));
    const rList = recoveries.filter((r) => inRange(r.timestamp));
    const aList = activities.filter((a) => inRange(a.timestamp));
    return {
      filteredFaults: fList,
      filteredRecoveries: rList,
      filteredActivities: aList,
      changeEvents: aList.filter(
        (a) => a.category === 'device' || a.category === 'topology' || a.category === 'system'
      ),
    };
  }, [activities, customEnd, customStart, faults, range, recoveries]);

  const resolvedFaultsCount = filteredFaults.filter((f) => f.status === 'resolved').length;
  const successfulRecoveriesCount = filteredRecoveries.filter(
    (r) => r.status === 'successful'
  ).length;

  const handleExportHistoryPdf = () => {
    const scopeLabel =
      activeTab === 'all'
        ? 'Complete Past History'
        : activeTab === 'faults'
        ? 'Past Fault History'
        : activeTab === 'recoveries'
        ? 'Past Recovery History'
        : 'Device & Topology Changes';

    const fileName = generatePastHistoryPdf({
      periodLabel,
      scopeLabel,
      faults: activeTab === 'all' || activeTab === 'faults' ? filteredFaults : [],
      recoveries: activeTab === 'all' || activeTab === 'recoveries' ? filteredRecoveries : [],
      activities:
        activeTab === 'all'
          ? filteredActivities
          : activeTab === 'changes'
          ? changeEvents
          : filteredActivities.filter((a) =>
              activeTab === 'faults' ? a.category === 'fault' : a.category === 'recovery'
            ),
      userProfile,
      timeFormat,
    });

    pushToast('emerald', 'History PDF Exported', `Saved ${fileName} to your device.`);
  };

  return (
    <div className="space-y-6">
      {/* Header + Date Filter + Export History PDF */}
      <section className="rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] text-[#0F2A4A]">
              <Clock className="h-6 w-6" strokeWidth={2} />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold tracking-tight text-[#0F2A4A]">
                Network History
              </h2>
              <p className="text-base text-[#64748B]">
                Past record of campus faults, recovery runs, and network changes. Export anytime as PDF.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-lg border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2">
              <Calendar className="h-4 w-4 text-[#64748B] shrink-0" strokeWidth={2} />
              <select
                aria-label="History time period"
                value={range}
                onChange={(e) => setRange(e.target.value as HistoryRange)}
                className="bg-transparent text-sm font-semibold text-[#0F2A4A] focus:outline-none cursor-pointer"
              >
                <option value="all_time" className="bg-[#FFFFFF] text-[#1E293B]">
                  All Past History
                </option>
                {DATE_RANGE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id} className="bg-[#FFFFFF] text-[#1E293B]">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {range === 'custom' && (
              <div className="flex items-center gap-2 text-sm">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="h-10 rounded-lg border-2 border-[#CBD5E1] bg-[#FFFFFF] px-3 text-sm text-[#1E293B] focus:border-[#0F2A4A] focus:outline-none"
                />
                <span className="font-medium text-[#64748B]">to</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="h-10 rounded-lg border-2 border-[#CBD5E1] bg-[#FFFFFF] px-3 text-sm text-[#1E293B] focus:border-[#0F2A4A] focus:outline-none"
                />
              </div>
            )}

            <button
              type="button"
              onClick={handleExportHistoryPdf}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0F766E] px-5 text-sm font-bold text-white hover:bg-[#115E59] transition-colors whitespace-nowrap"
            >
              <Download className="h-4 w-4" strokeWidth={2} />
              <span>Export History PDF</span>
            </button>
          </div>
        </div>
      </section>

      {/* Summary Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-5">
          <div className="flex items-center justify-between text-sm font-semibold text-[#64748B]">
            <span>Total Past Events</span>
            <Clock className="h-5 w-5 text-[#0F2A4A]" strokeWidth={2} />
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-[#0F2A4A] tabular-nums">
            {filteredActivities.length}
          </div>
          <div className="mt-1 text-xs font-medium text-[#64748B]">{periodLabel}</div>
        </div>

        <div className="rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-5">
          <div className="flex items-center justify-between text-sm font-semibold text-[#64748B]">
            <span>Past Faults</span>
            <AlertTriangle className="h-5 w-5 text-[#0F766E]" strokeWidth={2} />
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-[#0F2A4A] tabular-nums">
            {filteredFaults.length}
          </div>
          <div className="mt-1 text-xs font-semibold text-[#047857] tabular-nums">
            {resolvedFaultsCount} resolved
          </div>
        </div>

        <div className="rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-5">
          <div className="flex items-center justify-between text-sm font-semibold text-[#64748B]">
            <span>Past Recoveries</span>
            <ShieldCheck className="h-5 w-5 text-[#047857]" strokeWidth={2} />
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-[#0F2A4A] tabular-nums">
            {filteredRecoveries.length}
          </div>
          <div className="mt-1 text-xs font-semibold text-[#047857] tabular-nums">
            {successfulRecoveriesCount} successful
          </div>
        </div>

        <div className="rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-5">
          <div className="flex items-center justify-between text-sm font-semibold text-[#64748B]">
            <span>Network Changes</span>
            <Sliders className="h-5 w-5 text-[#0F2A4A]" strokeWidth={2} />
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-[#0F2A4A] tabular-nums">
            {changeEvents.length}
          </div>
          <div className="mt-1 text-xs font-medium text-[#64748B]">Devices, designs &amp; resets</div>
        </div>
      </section>

      {/* Tabbed History Tables */}
      <section className="overflow-hidden rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all' as const, label: 'All Events', count: filteredActivities.length },
                { id: 'faults' as const, label: 'Fault History', count: filteredFaults.length },
                { id: 'recoveries' as const, label: 'Recovery History', count: filteredRecoveries.length },
                { id: 'changes' as const, label: 'Network Changes', count: changeEvents.length },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-lg border-2 px-3.5 py-2 text-sm font-bold transition-colors tabular-nums ${
                  activeTab === tab.id
                    ? 'border-[#0F2A4A] bg-[#0F2A4A] text-white'
                    : 'border-transparent text-[#64748B] hover:border-[#CBD5E1] hover:bg-[#FFFFFF] hover:text-[#0F2A4A]'
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono text-xs opacity-90">{tab.count}</span>
              </button>
            ))}
          </div>

          <span className="text-xs font-semibold text-[#64748B]">
            Preserved across simulation resets
          </span>
        </div>

        {/* All Events OR Network Changes */}
        {(activeTab === 'all' || activeTab === 'changes') && (
          <div className="overflow-x-auto">
            {(activeTab === 'all' ? filteredActivities : changeEvents).length === 0 ? (
              <div className="px-6 py-12 text-center text-base text-[#64748B]">
                No past history events recorded for {periodLabel.toLowerCase()}.
              </div>
            ) : (
              <table className="w-full text-left text-base">
                <thead className="border-b-2 border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  <tr>
                    <th className="px-5 py-3.5">Category</th>
                    <th className="px-5 py-3.5">Event</th>
                    <th className="px-5 py-3.5">Details</th>
                    <th className="px-5 py-3.5">Actor</th>
                    <th className="px-5 py-3.5 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {(activeTab === 'all' ? filteredActivities : changeEvents).map((entry) => (
                    <tr key={entry.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="px-5 py-4">
                        <span
                          className={`text-sm font-bold capitalize ${
                            entry.tone === 'emerald'
                              ? 'text-[#047857]'
                              : entry.tone === 'red'
                              ? 'text-[#B91C1C]'
                              : entry.tone === 'amber'
                              ? 'text-[#115E59]'
                              : entry.tone === 'blue'
                              ? 'text-[#0F2A4A]'
                              : 'text-[#64748B]'
                          }`}
                        >
                          {entry.category}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-bold text-[#1E293B]">{entry.title}</td>
                      <td className="px-5 py-4 text-sm text-[#64748B]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span>{entry.description}</span>
                          {entry.relatedEntityId && !entry.relatedEntityId.startsWith('LNK') && (
                            <button
                              type="button"
                              onClick={() => openTopologyWithDevice(entry.relatedEntityId!)}
                              className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2 py-0.5 font-mono text-xs font-semibold text-[#0F2A4A] hover:border-[#0F766E] hover:text-[#0F766E]"
                            >
                              <Network className="h-3.5 w-3.5" strokeWidth={2} />
                              <span>{entry.relatedEntityId}</span>
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-sm font-semibold text-[#1E293B]">
                        {entry.actorName}
                      </td>
                      <td className="px-5 py-4 text-right font-mono text-xs font-semibold text-[#64748B] tabular-nums whitespace-nowrap">
                        {formatDateTime(entry.timestamp, timeFormat)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Fault History Tab */}
        {activeTab === 'faults' && (
          <div className="overflow-x-auto">
            {filteredFaults.length === 0 ? (
              <div className="px-6 py-12 text-center text-base text-[#64748B]">
                No past fault records found in {periodLabel.toLowerCase()}.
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
                    <th className="px-5 py-3.5 text-right">Recorded</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filteredFaults.map((f) => (
                    <tr key={f.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="px-5 py-4 font-mono text-sm font-semibold text-[#0F2A4A]">
                        {f.id}
                      </td>
                      <td className="px-5 py-4 text-sm font-medium text-[#1E293B]">
                        {formatFaultTypeLabel(f.type)}
                      </td>
                      <td className="px-5 py-4 font-bold text-[#1E293B]">
                        <div className="flex items-center gap-2">
                          <span>{f.affectedComponentName}</span>
                          {f.affectedComponentKind === 'device' && (
                            <button
                              type="button"
                              onClick={() => openTopologyWithDevice(f.affectedComponentId)}
                              aria-label={`Inspect ${f.affectedComponentName}`}
                              className="text-[#64748B] hover:text-[#0F766E]"
                            >
                              <ExternalLink className="h-4 w-4" strokeWidth={2} />
                            </button>
                          )}
                        </div>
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

        {/* Recovery History Tab */}
        {activeTab === 'recoveries' && (
          <div className="overflow-x-auto">
            {filteredRecoveries.length === 0 ? (
              <div className="px-6 py-12 text-center text-base text-[#64748B]">
                No past recovery runs recorded in {periodLabel.toLowerCase()}.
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
                    <th className="px-5 py-3.5 text-right">Cost</th>
                    <th className="px-5 py-3.5 text-right">Status</th>
                    <th className="px-5 py-3.5 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filteredRecoveries.map((r) => (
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
                      <td className="px-5 py-4 text-right font-mono text-xs font-semibold text-[#64748B] whitespace-nowrap">
                        {formatDateTime(r.timestamp, timeFormat)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
