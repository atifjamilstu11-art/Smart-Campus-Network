import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Download,
  FileText,
  Printer,
  X,
} from 'lucide-react';
import { useNetwork } from '../../store/networkStore';
import { DateRangePreset } from '../../types/network';
import {
  DATE_RANGE_OPTIONS,
  filterRecordsByDateRange,
  formatDateRangeLabel,
  formatDateTime,
  formatDeviceTypeLabel,
  formatFaultTypeLabel,
} from '../../utils/dateRange';
import {
  computeAlgorithmStats,
  generateCampusNetPdf,
  PdfReportSections,
} from '../../utils/pdfReport';

interface PdfReportModalProps {
  open: boolean;
  onClose: () => void;
  defaultTitle?: string;
}

const SECTION_ITEMS: { key: keyof PdfReportSections; label: string; description: string }[] = [
  {
    key: 'executiveSummary',
    label: 'Executive Summary & Health',
    description: 'Health score, device & link availability, period overview',
  },
  {
    key: 'deviceInventory',
    label: 'Device Inventory',
    description: 'Configured devices, departments, IP addresses, port status',
  },
  {
    key: 'faultSummary',
    label: 'Fault Records & Severity',
    description: 'Severity breakdown and filtered fault log table',
  },
  {
    key: 'recoveryPerformance',
    label: 'Recovery Performance',
    description: 'Recovery success rate, avg duration, attempt log',
  },
  {
    key: 'algorithmPerformance',
    label: 'Algorithm Comparison',
    description: 'Dijkstra vs. BFS runs, cost, hops, execution time',
  },
];

export function PdfReportModal({
  open,
  onClose,
  defaultTitle = 'CampusNet Network Analytics Report',
}: PdfReportModalProps) {
  const {
    devices,
    links,
    faults,
    recoveries,
    health,
    userProfile,
    timeFormat,
    dateRange: globalDateRange,
    customStartDate: globalCustomStart,
    customEndDate: globalCustomEnd,
    pushToast,
  } = useNetwork();

  const [title, setTitle] = useState(defaultTitle);
  const [organization, setOrganization] = useState('Smart Campus IT Operations');
  const [localRange, setLocalRange] = useState<DateRangePreset>(globalDateRange);
  const [localStart, setLocalStart] = useState(globalCustomStart);
  const [localEnd, setLocalEnd] = useState(globalCustomEnd);
  const [sections, setSections] = useState<PdfReportSections>({
    executiveSummary: true,
    deviceInventory: true,
    faultSummary: true,
    recoveryPerformance: true,
    algorithmPerformance: true,
  });

  // Sync date range whenever modal opens
  useEffect(() => {
    if (open) {
      setLocalRange(globalDateRange);
      setLocalStart(globalCustomStart);
      setLocalEnd(globalCustomEnd);
      setTitle(defaultTitle);
    }
  }, [open, globalDateRange, globalCustomStart, globalCustomEnd, defaultTitle]);

  const { filteredFaults, filteredRecoveries, periodLabel } = useMemo(() => {
    const { filteredFaults: fList, filteredRecoveries: rList } = filterRecordsByDateRange(
      faults,
      recoveries,
      localRange,
      localStart,
      localEnd
    );
    return {
      filteredFaults: fList,
      filteredRecoveries: rList,
      periodLabel: formatDateRangeLabel(localRange, localStart, localEnd),
    };
  }, [faults, recoveries, localRange, localStart, localEnd]);

  const selectedCount = Object.values(sections).filter(Boolean).length;
  const generatedPreviewAt = useMemo(
    () => formatDateTime(new Date().toISOString(), timeFormat),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, timeFormat]
  );

  const onlineDevices = devices.filter((d) => d.status === 'online').length;
  const activeLinks = links.filter((l) => l.status === 'active').length;
  const successfulRecoveries = filteredRecoveries.filter((r) => r.status === 'successful').length;
  const recoverySuccessRate =
    filteredRecoveries.length > 0
      ? `${((successfulRecoveries / filteredRecoveries.length) * 100).toFixed(1)}%`
      : '—';

  const dijkstraStats = useMemo(
    () => computeAlgorithmStats(filteredRecoveries, 'dijkstra'),
    [filteredRecoveries]
  );
  const bfsStats = useMemo(
    () => computeAlgorithmStats(filteredRecoveries, 'bfs'),
    [filteredRecoveries]
  );

  if (!open) return null;

  const toggleSection = (key: keyof PdfReportSections) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleDownload = () => {
    if (selectedCount === 0) {
      pushToast('amber', 'Select a Section', 'Choose at least one report section to export.');
      return;
    }

    const fileName = generateCampusNetPdf(
      {
        title,
        organization,
        dateRangeLabel: periodLabel,
        sections,
      },
      {
        devices,
        links,
        faults: filteredFaults,
        recoveries: filteredRecoveries,
        health,
        userProfile,
        timeFormat,
      }
    );

    pushToast('emerald', 'PDF Report Exported', `Saved ${fileName} to your device.`);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-report-modal-title"
    >
      <div
        className="fixed inset-0 bg-[#0F2A4A]/50 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border-2 border-[#CBD5E1] bg-[#FFFFFF]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b-2 border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 border-[#E2E8F0] bg-[#FFFFFF] text-[#0F2A4A]">
              <FileText className="h-5 w-5" strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <h2
                id="pdf-report-modal-title"
                className="font-display text-lg font-bold text-[#0F2A4A] truncate"
              >
                Export PDF Network Report
              </h2>
              <p className="text-sm text-[#64748B]">
                Configure sections and preview layout before downloading.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report modal"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F2A4A] transition-colors"
          >
            <X className="h-5 w-5" strokeWidth={2} />
          </button>
        </div>

        {/* Two-Pane Body: Config Left + Live Print Preview Right */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12">
          {/* Configuration Pane */}
          <div className="space-y-5 border-b-2 border-[#E2E8F0] p-6 lg:col-span-5 lg:border-b-0 lg:border-r-2 lg:overflow-y-auto">
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="pdf-report-title"
                  className="block text-sm font-bold text-[#1E293B]"
                >
                  Report Title
                </label>
                <input
                  id="pdf-report-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="CampusNet Network Analytics Report"
                  className="mt-1.5 w-full rounded-lg border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-medium text-[#1E293B] placeholder-[#94A3B8] focus:border-[#0F2A4A] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="pdf-report-org"
                  className="block text-sm font-bold text-[#1E293B]"
                >
                  Organization / Campus Details
                </label>
                <input
                  id="pdf-report-org"
                  type="text"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  placeholder="Smart Campus IT Operations"
                  className="mt-1.5 w-full rounded-lg border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-medium text-[#1E293B] placeholder-[#94A3B8] focus:border-[#0F2A4A] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="pdf-report-range"
                  className="block text-sm font-bold text-[#1E293B]"
                >
                  Reporting Period
                </label>
                <div className="mt-1.5 flex items-center gap-2 rounded-lg border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5">
                  <Calendar className="h-4 w-4 text-[#64748B] shrink-0" strokeWidth={2} />
                  <select
                    id="pdf-report-range"
                    value={localRange}
                    onChange={(e) => setLocalRange(e.target.value as DateRangePreset)}
                    className="w-full bg-transparent text-sm font-semibold text-[#0F2A4A] focus:outline-none cursor-pointer"
                  >
                    {DATE_RANGE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id} className="bg-[#FFFFFF] text-[#1E293B]">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {localRange === 'custom' && (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={localStart}
                      onChange={(e) => setLocalStart(e.target.value)}
                      className="rounded-lg border-2 border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-2 text-xs font-medium text-[#1E293B] focus:border-[#0F2A4A] focus:outline-none"
                    />
                    <input
                      type="date"
                      value={localEnd}
                      onChange={(e) => setLocalEnd(e.target.value)}
                      className="rounded-lg border-2 border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-2 text-xs font-medium text-[#1E293B] focus:border-[#0F2A4A] focus:outline-none"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="border-t-2 border-[#E2E8F0] pt-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-bold text-[#0F2A4A]">Report Sections</span>
                <span className="text-xs font-semibold text-[#64748B] tabular-nums">
                  {selectedCount} of {SECTION_ITEMS.length} selected
                </span>
              </div>

              <div className="space-y-2">
                {SECTION_ITEMS.map((item) => {
                  const checked = sections[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => toggleSection(item.key)}
                      className={`flex w-full items-start gap-3 rounded-lg border-2 px-3.5 py-2.5 text-left transition-colors ${
                        checked
                          ? 'border-[#0F2A4A] bg-[#F1F5F9]'
                          : 'border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#CBD5E1]'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border-2 ${
                          checked
                            ? 'border-[#0F2A4A] bg-[#0F2A4A] text-white'
                            : 'border-[#94A3B8] bg-transparent'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" strokeWidth={2.5} />}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#0F2A4A]">{item.label}</div>
                        <div className="mt-0.5 text-xs text-[#64748B]">{item.description}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live Print Preview Pane */}
          <div className="flex flex-col bg-[#F1F5F9] p-6 lg:col-span-7 lg:overflow-y-auto">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0F2A4A]">
                <Printer className="h-4 w-4 text-[#0F766E]" strokeWidth={2} />
                <span>Live PDF Preview</span>
              </div>
              <span className="text-xs font-medium text-[#64748B]">
                A4 Portrait · Formatted with page numbers
              </span>
            </div>

            {/* White A4 Sheet Preview */}
            <div className="pdf-paper overflow-hidden rounded-lg border-2 border-[#CBD5E1] bg-white text-[#1E293B]">
              {/* Sheet Header */}
              <div className="border-b-4 border-[#0F766E] bg-[#0F2A4A] px-5 py-4 text-white">
                <div className="text-[10px] font-bold tracking-wider text-[#5EEAD4]">
                  CAMPUSNET · SMART CAMPUS NETWORK ANALYTICS
                </div>
                <div className="mt-1 font-display text-base font-bold leading-snug text-white">
                  {title.trim() || 'CampusNet Network Report'}
                </div>
                <div className="mt-0.5 text-xs text-[#CBD5E1]">
                  {organization.trim() || 'Smart Campus IT Operations'}
                </div>
              </div>

              <div className="space-y-4 p-5 text-xs">
                {/* Metadata strip */}
                <div className="grid grid-cols-3 gap-3 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5">
                  <div>
                    <div className="text-[9px] font-bold uppercase tracking-wide text-[#64748B]">
                      Reporting Period
                    </div>
                    <div className="mt-0.5 font-semibold text-[#0F2A4A]">{periodLabel}</div>
                  </div>
                  <div>
                    <div className="text-[9px] font-bold uppercase tracking-wide text-[#64748B]">
                      Generated At
                    </div>
                    <div className="mt-0.5 font-semibold text-[#0F2A4A] tabular-nums">
                      {generatedPreviewAt}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] font-bold uppercase tracking-wide text-[#64748B]">
                      Prepared By
                    </div>
                    <div className="mt-0.5 font-semibold text-[#0F2A4A] truncate">
                      {userProfile.name}
                    </div>
                  </div>
                </div>

                {selectedCount === 0 && (
                  <div className="rounded-md border-2 border-dashed border-[#CBD5E1] py-8 text-center text-[#64748B]">
                    Select at least one section on the left to preview report content.
                  </div>
                )}

                {/* Preview Section 1 */}
                {sections.executiveSummary && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between border-b border-[#CBD5E1] pb-1">
                      <span className="font-bold text-[#0F2A4A]">
                        1. Executive Summary &amp; Network Health
                      </span>
                      <span className="text-[10px] text-[#64748B]">Live Simulation</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <div className="rounded border border-[#CBD5E1] bg-[#F8FAFC] p-2">
                        <div className="text-[9px] font-bold text-[#64748B]">HEALTH SCORE</div>
                        <div className="mt-0.5 text-sm font-bold text-[#0F2A4A] tabular-nums">
                          {health.isEmpty ? 'No Data' : `${health.score.toFixed(1)}%`}
                        </div>
                        <div className="text-[10px] text-[#64748B]">{health.level}</div>
                      </div>
                      <div className="rounded border border-[#CBD5E1] bg-[#F8FAFC] p-2">
                        <div className="text-[9px] font-bold text-[#64748B]">DEVICES ONLINE</div>
                        <div className="mt-0.5 text-sm font-bold text-[#0F2A4A] tabular-nums">
                          {onlineDevices} / {devices.length}
                        </div>
                        <div className="text-[10px] text-[#64748B]">
                          {health.deviceAvailabilityPct.toFixed(1)}% avail.
                        </div>
                      </div>
                      <div className="rounded border border-[#CBD5E1] bg-[#F8FAFC] p-2">
                        <div className="text-[9px] font-bold text-[#64748B]">ACTIVE LINKS</div>
                        <div className="mt-0.5 text-sm font-bold text-[#0F2A4A] tabular-nums">
                          {activeLinks} / {links.length}
                        </div>
                        <div className="text-[10px] text-[#64748B]">
                          {health.connectionAvailabilityPct.toFixed(1)}% avail.
                        </div>
                      </div>
                      <div className="rounded border border-[#CBD5E1] bg-[#F8FAFC] p-2">
                        <div className="text-[9px] font-bold text-[#64748B]">RECOVERY RATE</div>
                        <div className="mt-0.5 text-sm font-bold text-[#0F2A4A] tabular-nums">
                          {recoverySuccessRate}
                        </div>
                        <div className="text-[10px] text-[#64748B]">
                          {filteredRecoveries.length} attempt(s)
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Preview Section 2 */}
                {sections.deviceInventory && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between border-b border-[#CBD5E1] pb-1">
                      <span className="font-bold text-[#0F2A4A]">
                        2. Device Inventory &amp; Availability
                      </span>
                      <span className="text-[10px] text-[#64748B] tabular-nums">
                        {devices.length} total
                      </span>
                    </div>
                    {devices.length === 0 ? (
                      <div className="rounded border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 italic text-[#64748B]">
                        No devices configured in this simulation.
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded border border-[#CBD5E1]">
                        <table className="w-full text-left text-[10px]">
                          <thead className="bg-[#0F2A4A] text-white">
                            <tr>
                              <th className="px-2 py-1">ID</th>
                              <th className="px-2 py-1">Name</th>
                              <th className="px-2 py-1">Type</th>
                              <th className="px-2 py-1">Department</th>
                              <th className="px-2 py-1">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E2E8F0]">
                            {devices.slice(0, 5).map((d) => (
                              <tr key={d.id}>
                                <td className="px-2 py-1 font-mono">{d.id}</td>
                                <td className="px-2 py-1 font-medium">{d.name}</td>
                                <td className="px-2 py-1">{formatDeviceTypeLabel(d.type)}</td>
                                <td className="px-2 py-1">{d.department}</td>
                                <td
                                  className={`px-2 py-1 font-bold uppercase ${
                                    d.status === 'online'
                                      ? 'text-[#047857]'
                                      : d.status === 'warning'
                                      ? 'text-[#115E59]'
                                      : 'text-[#B91C1C]'
                                  }`}
                                >
                                  {d.status}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {devices.length > 5 && (
                          <div className="bg-[#F8FAFC] px-2 py-1 text-[10px] text-[#64748B]">
                            + {devices.length - 5} more device(s) included in exported PDF
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Preview Section 3 */}
                {sections.faultSummary && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between border-b border-[#CBD5E1] pb-1">
                      <span className="font-bold text-[#0F2A4A]">
                        3. Fault Summary &amp; Records
                      </span>
                      <span className="text-[10px] text-[#64748B] tabular-nums">
                        {filteredFaults.length} in period
                      </span>
                    </div>
                    {filteredFaults.length === 0 ? (
                      <div className="rounded border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 italic text-[#64748B]">
                        No fault records occurred in this reporting period.
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded border border-[#CBD5E1]">
                        <table className="w-full text-left text-[10px]">
                          <thead className="bg-[#0F2A4A] text-white">
                            <tr>
                              <th className="px-2 py-1">Fault ID</th>
                              <th className="px-2 py-1">Type</th>
                              <th className="px-2 py-1">Component</th>
                              <th className="px-2 py-1">Severity</th>
                              <th className="px-2 py-1">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E2E8F0]">
                            {filteredFaults.slice(0, 5).map((f) => (
                              <tr key={f.id}>
                                <td className="px-2 py-1 font-mono">{f.id}</td>
                                <td className="px-2 py-1">{formatFaultTypeLabel(f.type)}</td>
                                <td className="px-2 py-1 font-medium">{f.affectedComponentName}</td>
                                <td className="px-2 py-1 uppercase font-bold">{f.severity}</td>
                                <td className="px-2 py-1 uppercase">{f.status}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {filteredFaults.length > 5 && (
                          <div className="bg-[#F8FAFC] px-2 py-1 text-[10px] text-[#64748B]">
                            + {filteredFaults.length - 5} more fault record(s) included in exported PDF
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Preview Section 4 */}
                {sections.recoveryPerformance && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between border-b border-[#CBD5E1] pb-1">
                      <span className="font-bold text-[#0F2A4A]">4. Recovery Performance</span>
                      <span className="text-[10px] text-[#64748B] tabular-nums">
                        {filteredRecoveries.length} attempt(s)
                      </span>
                    </div>
                    {filteredRecoveries.length === 0 ? (
                      <div className="rounded border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 italic text-[#64748B]">
                        No recovery attempts recorded in this reporting period.
                      </div>
                    ) : (
                      <div className="rounded border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-[11px] text-[#1E293B] tabular-nums">
                        Successful: <strong>{successfulRecoveries}</strong> · Failed:{' '}
                        <strong>
                          {filteredRecoveries.filter((r) => r.status === 'failed').length}
                        </strong>{' '}
                        · Success Rate: <strong>{recoverySuccessRate}</strong>
                      </div>
                    )}
                  </div>
                )}

                {/* Preview Section 5 */}
                {sections.algorithmPerformance && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between border-b border-[#CBD5E1] pb-1">
                      <span className="font-bold text-[#0F2A4A]">
                        5. Routing Algorithm Comparison
                      </span>
                      <span className="text-[10px] text-[#64748B]">Dijkstra vs. BFS</span>
                    </div>
                    <div className="overflow-x-auto rounded border border-[#CBD5E1]">
                      <table className="w-full text-left text-[10px] tabular-nums">
                        <thead className="bg-[#0F2A4A] text-white">
                          <tr>
                            <th className="px-2 py-1">Algorithm</th>
                            <th className="px-2 py-1 text-right">Runs</th>
                            <th className="px-2 py-1 text-right">Avg Cost</th>
                            <th className="px-2 py-1 text-right">Avg Hops</th>
                            <th className="px-2 py-1 text-right">Avg Exec</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0]">
                          <tr>
                            <td className="px-2 py-1 font-bold text-[#0F2A4A]">Dijkstra</td>
                            <td className="px-2 py-1 text-right">{dijkstraStats.runs}</td>
                            <td className="px-2 py-1 text-right">{dijkstraStats.avgCost}</td>
                            <td className="px-2 py-1 text-right">{dijkstraStats.avgHops}</td>
                            <td className="px-2 py-1 text-right">{dijkstraStats.avgExecMs}</td>
                          </tr>
                          <tr>
                            <td className="px-2 py-1 font-bold text-[#115E59]">BFS</td>
                            <td className="px-2 py-1 text-right">{bfsStats.runs}</td>
                            <td className="px-2 py-1 text-right">{bfsStats.avgCost}</td>
                            <td className="px-2 py-1 text-right">{bfsStats.avgHops}</td>
                            <td className="px-2 py-1 text-right">{bfsStats.avgExecMs}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Sheet Footer preview */}
                <div className="flex items-center justify-between border-t border-[#CBD5E1] pt-2 text-[10px] text-[#64748B]">
                  <span>CampusNet Virtual Campus Simulation</span>
                  <span>Page 1 of 1</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
          <div className="text-sm font-medium text-[#64748B] tabular-nums">
            {devices.length} device(s) · {links.length} link(s) · {filteredFaults.length} fault(s) ·{' '}
            {filteredRecoveries.length} recovery run(s)
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border-2 border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-sm font-bold text-[#1E293B] hover:bg-[#E2E8F0] transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={selectedCount === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-5 py-2 text-sm font-bold text-white hover:bg-[#115E59] disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
            >
              <Download className="h-4 w-4" strokeWidth={2} />
              <span>Download PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
