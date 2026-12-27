import {
  ActivityLogEntry,
  FaultRecord,
  RecoveryAttempt,
  UserProfile,
} from '../types/network';
import { formatDateTime, formatFaultTypeLabel } from './dateRange';
import { CampusPdfBuilder, PdfCellTone } from './pdfLayout';

interface HistoryPdfPayload {
  periodLabel: string;
  scopeLabel: string;
  faults: FaultRecord[];
  recoveries: RecoveryAttempt[];
  activities: ActivityLogEntry[];
  userProfile: UserProfile;
  timeFormat: '12h' | '24h';
}

export function generatePastHistoryPdf(payload: HistoryPdfPayload): string {
  const generatedDate = new Date();
  const generatedStr = formatDateTime(generatedDate.toISOString(), payload.timeFormat);

  const pdf = new CampusPdfBuilder({
    kicker: 'CAMPUSNET · PAST NETWORK HISTORY EXPORT',
    title: 'Past Network History Report',
    subtitle: `Scope: ${payload.scopeLabel} · Smart Campus Network Fault Detection & Recovery`,
    runningTitle: 'CampusNet · Past Network History Report',
    periodLabel: payload.periodLabel,
    metaLabels: ['HISTORY PERIOD', 'EXPORTED AT', 'EXPORTED BY'],
    metaValues: [
      payload.periodLabel,
      generatedStr,
      `${payload.userProfile.name} (${payload.userProfile.title})`,
    ],
  });

  const resolvedFaults = payload.faults.filter((f) => f.status === 'resolved').length;
  const successfulRecoveries = payload.recoveries.filter((r) => r.status === 'successful').length;
  const changeEvents = payload.activities.filter(
    (a) => a.category === 'device' || a.category === 'topology' || a.category === 'system'
  ).length;

  pdf.drawSummaryCards(
    [
      {
        label: 'TOTAL EVENTS',
        value: String(payload.activities.length),
        sub: 'Recorded history entries',
      },
      {
        label: 'PAST FAULTS',
        value: String(payload.faults.length),
        sub: `${resolvedFaults} resolved`,
      },
      {
        label: 'RECOVERY RUNS',
        value: String(payload.recoveries.length),
        sub: `${successfulRecoveries} successful`,
      },
      {
        label: 'NETWORK CHANGES',
        value: String(changeEvents),
        sub: 'Devices, links & resets',
      },
    ],
    19,
    25
  );

  pdf.drawSectionHeading('1. Past Fault History', `${payload.faults.length} record(s)`, 11);
  pdf.drawTable(
    [
      { header: 'Fault ID', width: 22 },
      { header: 'Type', width: 24 },
      { header: 'Component', width: 38 },
      { header: 'Department', width: 28 },
      { header: 'Severity', width: 18 },
      { header: 'Status', width: 20 },
      { header: 'Recorded', width: 32, align: 'right' },
    ],
    payload.faults.map((f) => ({
      cells: [
        f.id,
        formatFaultTypeLabel(f.type),
        f.affectedComponentName,
        f.department,
        f.severity.toUpperCase(),
        f.status.toUpperCase(),
        formatDateTime(f.createdAt, payload.timeFormat),
      ],
      tone: [
        'default',
        'default',
        'default',
        'default',
        f.severity === 'critical' ? 'red' : f.severity === 'high' || f.severity === 'medium' ? 'amber' : 'blue',
        f.status === 'resolved' ? 'emerald' : f.status === 'recovering' ? 'amber' : 'red',
        'default',
      ],
    })),
    'No past fault records found in the selected period.'
  );

  pdf.drawSectionHeading('2. Past Recovery & Routing Runs', `${payload.recoveries.length} run(s)`, 11);
  pdf.drawTable(
    [
      { header: 'Attempt ID', width: 20 },
      { header: 'Fault / Run', width: 23 },
      { header: 'Algorithm', width: 20 },
      { header: 'Endpoints', width: 45 },
      { header: 'Hops', width: 13, align: 'right' },
      { header: 'Cost', width: 15, align: 'right' },
      { header: 'Status', width: 20, align: 'right' },
      { header: 'Timestamp', width: 26, align: 'right' },
    ],
    payload.recoveries.map((r) => ({
      cells: [
        r.id,
        r.faultId,
        r.algorithm.toUpperCase(),
        `${r.sourceId} -> ${r.destinationId}`,
        String(r.hops),
        String(r.pathCost),
        r.status.toUpperCase(),
        formatDateTime(r.timestamp, payload.timeFormat),
      ],
      tone: [
        'default',
        'default',
        r.algorithm === 'dijkstra' ? 'blue' : 'emerald',
        'default',
        'default',
        'default',
        r.status === 'successful' ? 'emerald' : r.status === 'failed' ? 'red' : 'amber',
        'default',
      ],
    })),
    'No past recovery runs found in the selected period.'
  );

  pdf.drawSectionHeading('3. Past Network & Topology Events', `${payload.activities.length} event(s)`, 11);
  pdf.drawTable(
    [
      { header: 'Category', width: 20 },
      { header: 'Event', width: 44 },
      { header: 'Details', width: 64 },
      { header: 'Actor', width: 24 },
      { header: 'Timestamp', width: 30, align: 'right' },
    ],
    payload.activities.map((a) => {
      const categoryTone: PdfCellTone = a.tone === 'zinc' ? 'default' : a.tone;
      return {
        cells: [
          a.category.toUpperCase(),
          a.title,
          a.description,
          a.actorName,
          formatDateTime(a.timestamp, payload.timeFormat),
        ],
        tone: [categoryTone, 'default', 'default', 'default', 'default'],
      };
    }),
    'No past network events recorded in the selected period.'
  );

  const stamp = generatedDate.toISOString().slice(0, 10);
  return pdf.stampFootersAndSave(
    'CampusNet Virtual Campus Simulation · Past History Archive',
    `campusnet-past-history-${stamp}.pdf`
  );
}
