import {
  FaultRecord,
  HealthClassification,
  NetworkDevice,
  NetworkLink,
  RecoveryAttempt,
  UserProfile,
} from '../types/network';
import {
  formatDateTime,
  formatDeviceTypeLabel,
  formatFaultTypeLabel,
} from './dateRange';
import { CampusPdfBuilder, PdfCellTone } from './pdfLayout';

export interface PdfReportSections {
  executiveSummary: boolean;
  deviceInventory: boolean;
  faultSummary: boolean;
  recoveryPerformance: boolean;
  algorithmPerformance: boolean;
}

interface PdfReportConfig {
  title: string;
  organization: string;
  dateRangeLabel: string;
  sections: PdfReportSections;
}

interface PdfReportDataset {
  devices: NetworkDevice[];
  links: NetworkLink[];
  faults: FaultRecord[];
  recoveries: RecoveryAttempt[];
  health: HealthClassification;
  userProfile: UserProfile;
  timeFormat: '12h' | '24h';
  generatedAt?: Date;
}

interface AlgoStats {
  runs: number;
  verifiedCount: number;
  successRatePct: string;
  avgCost: string;
  avgHops: string;
  avgExecMs: string;
  avgDurationSec: string;
}

export function computeAlgorithmStats(
  recoveries: RecoveryAttempt[],
  algorithm: 'dijkstra' | 'bfs'
): AlgoStats {
  const list = recoveries.filter((r) => r.algorithm === algorithm);
  const runs = list.length;
  if (runs === 0) {
    return {
      runs: 0,
      verifiedCount: 0,
      successRatePct: '—',
      avgCost: '—',
      avgHops: '—',
      avgExecMs: '—',
      avgDurationSec: '—',
    };
  }

  const verifiedCount = list.filter((r) => r.status === 'successful' || r.verified).length;
  const withPath = list.filter((r) => r.hops > 0 || r.routeNodeIds.length > 0);
  const avgCost =
    withPath.length > 0
      ? (withPath.reduce((s, r) => s + r.pathCost, 0) / withPath.length).toFixed(1)
      : '—';
  const avgHops =
    withPath.length > 0
      ? (withPath.reduce((s, r) => s + r.hops, 0) / withPath.length).toFixed(1)
      : '—';
  const avgExecMs = (list.reduce((s, r) => s + r.executionTimeMs, 0) / runs).toFixed(3);
  const avgDurationSec = (list.reduce((s, r) => s + r.durationSec, 0) / runs).toFixed(1);

  return {
    runs,
    verifiedCount,
    successRatePct: `${((verifiedCount / runs) * 100).toFixed(1)}%`,
    avgCost,
    avgHops,
    avgExecMs: `${avgExecMs} ms`,
    avgDurationSec: `${avgDurationSec} s`,
  };
}

export function generateCampusNetPdf(config: PdfReportConfig, data: PdfReportDataset): string {
  const generatedDate = data.generatedAt ?? new Date();
  const generatedStr = formatDateTime(generatedDate.toISOString(), data.timeFormat);
  const cleanTitle = config.title.trim() || 'CampusNet Network Report';
  const cleanOrg = config.organization.trim() || 'Smart Campus IT Operations';

  const pdf = new CampusPdfBuilder({
    kicker: 'CAMPUSNET · SMART CAMPUS NETWORK ANALYTICS',
    title: cleanTitle,
    subtitle: cleanOrg,
    runningTitle: cleanTitle,
    periodLabel: config.dateRangeLabel,
    metaLabels: ['REPORTING PERIOD', 'GENERATED AT', 'PREPARED BY'],
    metaValues: [
      config.dateRangeLabel,
      generatedStr,
      `${data.userProfile.name} (${data.userProfile.title})`,
    ],
  });

  const onlineDevices = data.devices.filter((d) => d.status === 'online').length;
  const warningDevices = data.devices.filter((d) => d.status === 'warning').length;
  const offlineDevices = data.devices.filter((d) => d.status === 'offline').length;

  const activeLinks = data.links.filter((l) => l.status === 'active').length;
  const degradedLinks = data.links.filter((l) => l.status === 'degraded').length;
  const failedLinks = data.links.filter((l) => l.status === 'failed').length;

  const activeFaults = data.faults.filter((f) => f.status === 'active').length;
  const recoveringFaults = data.faults.filter((f) => f.status === 'recovering').length;
  const resolvedFaults = data.faults.filter((f) => f.status === 'resolved').length;

  const totalRecoveries = data.recoveries.length;
  const successfulRecoveries = data.recoveries.filter((r) => r.status === 'successful').length;
  const failedRecoveries = data.recoveries.filter((r) => r.status === 'failed').length;
  const recoverySuccessRate =
    totalRecoveries > 0
      ? `${((successfulRecoveries / totalRecoveries) * 100).toFixed(1)}%`
      : '—';
  const avgRecoverySec =
    totalRecoveries > 0
      ? `${(data.recoveries.reduce((s, r) => s + r.durationSec, 0) / totalRecoveries).toFixed(1)}s`
      : '—';

  if (config.sections.executiveSummary) {
    pdf.drawSectionHeading('1. Executive Summary & Network Health', 'Calculated from live simulation state');
    pdf.drawSummaryCards([
      {
        label: 'NETWORK HEALTH',
        value: data.health.isEmpty ? 'No Data' : `${data.health.score.toFixed(1)}%`,
        sub: data.health.isEmpty
          ? 'No devices configured'
          : `${data.health.level} (${data.health.deviceAvailabilityPct.toFixed(0)}% dev / ${data.health.connectionAvailabilityPct.toFixed(0)}% link)`,
      },
      {
        label: 'DEVICE AVAILABILITY',
        value: `${onlineDevices} / ${data.devices.length}`,
        sub: `${warningDevices} warning · ${offlineDevices} offline`,
      },
      {
        label: 'ACTIVE LINKS',
        value: `${activeLinks} / ${data.links.length}`,
        sub: `${degradedLinks} degraded · ${failedLinks} failed`,
      },
      {
        label: 'RECOVERY SUCCESS',
        value: recoverySuccessRate,
        sub: `${successfulRecoveries}/${totalRecoveries} runs · avg ${avgRecoverySec}`,
      },
    ]);

    pdf.ensureSpace(12);
    pdf.doc.setFillColor(244, 244, 245);
    pdf.doc.roundedRect(pdf.marginX, pdf.y, pdf.contentWidth, 9.5, 1.5, 1.5, 'F');
    pdf.doc.setFont('helvetica', 'normal');
    pdf.doc.setFontSize(8.2);
    pdf.doc.setTextColor(39, 39, 42);
    pdf.doc.text(
      `Period Fault Overview: ${data.faults.length} total fault(s) recorded — ${activeFaults} active, ${recoveringFaults} recovering, ${resolvedFaults} resolved.`,
      pdf.marginX + 3.5,
      pdf.y + 6
    );
    pdf.y += 14.5;
  }

  if (config.sections.deviceInventory) {
    pdf.drawSectionHeading('2. Device Inventory & Availability', `${data.devices.length} configured device(s)`);
    pdf.drawTable(
      [
        { header: 'Device ID', width: 23 },
        { header: 'Device Name', width: 38 },
        { header: 'Type', width: 22 },
        { header: 'Department', width: 34 },
        { header: 'IP Address', width: 27 },
        { header: 'Status', width: 20 },
        { header: 'Ports', width: 18, align: 'right' },
      ],
      data.devices.map((d) => {
        const statusTone: PdfCellTone =
          d.status === 'online' ? 'emerald' : d.status === 'warning' ? 'amber' : 'red';
        return {
          cells: [
            d.id,
            d.name,
            formatDeviceTypeLabel(d.type),
            d.department,
            d.ip,
            d.status.toUpperCase(),
            `${d.portsUsed}/${d.portsTotal}`,
          ],
          tone: ['default', 'default', 'default', 'default', 'default', statusTone, 'default'],
        };
      }),
      'No devices are currently configured in the campus network.'
    );
  }

  if (config.sections.faultSummary) {
    pdf.drawSectionHeading('3. Fault Summary & Records', `${data.faults.length} fault record(s) in period`);

    const crit = data.faults.filter((f) => f.severity === 'critical').length;
    const high = data.faults.filter((f) => f.severity === 'high').length;
    const med = data.faults.filter((f) => f.severity === 'medium').length;
    const low = data.faults.filter((f) => f.severity === 'low').length;

    pdf.ensureSpace(12);
    pdf.doc.setFillColor(249, 250, 251);
    pdf.doc.setDrawColor(228, 228, 231);
    pdf.doc.roundedRect(pdf.marginX, pdf.y, pdf.contentWidth, 9.5, 1.5, 1.5, 'FD');
    pdf.doc.setFont('helvetica', 'bold');
    pdf.doc.setFontSize(8);
    pdf.doc.setTextColor(185, 28, 28);
    pdf.doc.text(`Critical: ${crit}`, pdf.marginX + 4, pdf.y + 6);
    pdf.doc.setTextColor(194, 65, 12);
    pdf.doc.text(`High: ${high}`, pdf.marginX + 46, pdf.y + 6);
    pdf.doc.setTextColor(180, 83, 9);
    pdf.doc.text(`Medium: ${med}`, pdf.marginX + 84, pdf.y + 6);
    pdf.doc.setTextColor(29, 78, 216);
    pdf.doc.text(`Low: ${low}`, pdf.marginX + 128, pdf.y + 6);
    pdf.y += 13;

    pdf.drawTable(
      [
        { header: 'Fault ID', width: 22 },
        { header: 'Type', width: 24 },
        { header: 'Affected Component', width: 38 },
        { header: 'Department', width: 28 },
        { header: 'Severity', width: 18 },
        { header: 'Status', width: 20 },
        { header: 'Timestamp', width: 32, align: 'right' },
      ],
      data.faults.map((f) => {
        const sevTone: PdfCellTone =
          f.severity === 'critical'
            ? 'red'
            : f.severity === 'high' || f.severity === 'medium'
            ? 'amber'
            : 'blue';
        const stTone: PdfCellTone =
          f.status === 'resolved' ? 'emerald' : f.status === 'recovering' ? 'amber' : 'red';
        return {
          cells: [
            f.id,
            formatFaultTypeLabel(f.type),
            f.affectedComponentName,
            f.department,
            f.severity.toUpperCase(),
            f.status.toUpperCase(),
            formatDateTime(f.createdAt, data.timeFormat),
          ],
          tone: ['default', 'default', 'default', 'default', sevTone, stTone, 'default'],
        };
      }),
      'No fault records occurred during the selected reporting period.'
    );
  }

  if (config.sections.recoveryPerformance) {
    pdf.drawSectionHeading(
      '4. Recovery Performance',
      `${totalRecoveries} attempt(s) · ${recoverySuccessRate} success`
    );

    pdf.ensureSpace(12);
    pdf.doc.setFillColor(249, 250, 251);
    pdf.doc.setDrawColor(228, 228, 231);
    pdf.doc.roundedRect(pdf.marginX, pdf.y, pdf.contentWidth, 9.5, 1.5, 1.5, 'FD');
    pdf.doc.setFont('helvetica', 'normal');
    pdf.doc.setFontSize(8);
    pdf.doc.setTextColor(39, 39, 42);
    pdf.doc.text(
      `Total Attempts: ${totalRecoveries}   |   Successful: ${successfulRecoveries}   |   Failed: ${failedRecoveries}   |   Success Rate: ${recoverySuccessRate}   |   Avg Duration: ${avgRecoverySec}`,
      pdf.marginX + 3.5,
      pdf.y + 6
    );
    pdf.y += 13;

    pdf.drawTable(
      [
        { header: 'Attempt ID', width: 20 },
        { header: 'Fault ID', width: 23 },
        { header: 'Algorithm', width: 20 },
        { header: 'Route Endpoints', width: 45 },
        { header: 'Hops', width: 13, align: 'right' },
        { header: 'Cost', width: 15, align: 'right' },
        { header: 'Duration', width: 20, align: 'right' },
        { header: 'Status', width: 26, align: 'right' },
      ],
      data.recoveries.map((r) => ({
        cells: [
          r.id,
          r.faultId,
          r.algorithm.toUpperCase(),
          `${r.sourceId} -> ${r.destinationId}`,
          String(r.hops),
          String(r.pathCost),
          `${r.durationSec.toFixed(1)}s`,
          r.status.toUpperCase(),
        ],
        tone: [
          'default',
          'default',
          r.algorithm === 'dijkstra' ? 'blue' : 'emerald',
          'default',
          'default',
          'default',
          'default',
          r.status === 'successful' ? 'emerald' : r.status === 'failed' ? 'red' : 'amber',
        ],
      })),
      'No recovery or path verification attempts recorded in the selected period.'
    );
  }

  if (config.sections.algorithmPerformance) {
    pdf.drawSectionHeading(
      '5. Routing Algorithm Comparison',
      'Dijkstra (Weighted) vs. BFS (Minimum-Hop)'
    );
    const dijkstra = computeAlgorithmStats(data.recoveries, 'dijkstra');
    const bfs = computeAlgorithmStats(data.recoveries, 'bfs');

    pdf.drawTable(
      [
        { header: 'Algorithm', width: 46 },
        { header: 'Runs', width: 16, align: 'right' },
        { header: 'Verified Rate', width: 26, align: 'right' },
        { header: 'Avg Cost', width: 22, align: 'right' },
        { header: 'Avg Hops', width: 22, align: 'right' },
        { header: 'Avg Exec Time', width: 26, align: 'right' },
        { header: 'Avg Duration', width: 24, align: 'right' },
      ],
      [
        {
          cells: [
            'Dijkstra (Weighted Shortest Path)',
            String(dijkstra.runs),
            dijkstra.successRatePct,
            dijkstra.avgCost,
            dijkstra.avgHops,
            dijkstra.avgExecMs,
            dijkstra.avgDurationSec,
          ],
          tone: ['blue', 'default', 'emerald', 'default', 'default', 'default', 'default'],
        },
        {
          cells: [
            'BFS (Minimum-Hop Path)',
            String(bfs.runs),
            bfs.successRatePct,
            bfs.avgCost,
            bfs.avgHops,
            bfs.avgExecMs,
            bfs.avgDurationSec,
          ],
          tone: ['emerald', 'default', 'emerald', 'default', 'default', 'default', 'default'],
        },
      ],
      'No algorithm runs recorded.'
    );
  }

  const slug = cleanTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const stamp = generatedDate.toISOString().slice(0, 10);
  const fileName = `${slug || 'campusnet-report'}-${stamp}.pdf`;

  return pdf.stampFootersAndSave(
    `CampusNet Virtual Campus Simulation · ${cleanOrg.slice(0, 48)}`,
    fileName
  );
}
