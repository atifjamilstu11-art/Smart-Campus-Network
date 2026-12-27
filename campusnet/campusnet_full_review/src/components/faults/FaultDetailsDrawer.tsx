import { useMemo } from 'react';
import {
  CheckCircle2,
  Clock,
  Link2,
  MapPin,
  PencilRuler,
  Route,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useNetwork } from '../../store/networkStore';
import { FaultRecord, FaultType } from '../../types/network';
import { FAULT_SEVERITY_META } from '../../utils/faultMeta';
import { runBFS, runDijkstra } from '../../utils/graphAlgorithms';

const FAULT_TYPE_LABELS: Record<FaultType, string> = {
  router_failure: 'Router Failure',
  switch_failure: 'Switch Failure',
  server_failure: 'Server Failure',
  ap_failure: 'Access Point Failure',
  link_failure: 'Link / Connectivity Failure',
};

interface FaultDetailsDrawerProps {
  fault: FaultRecord | null;
  onClose: () => void;
}

export function FaultDetailsDrawer({ fault, onClose }: FaultDetailsDrawerProps) {
  const {
    devices,
    links,
    permissions,
    timeFormat,
    openTopologyWithDevice,
    setActiveModule,
    restoreDevice,
    restoreLink,
    runQuickRecovery,
  } = useNetwork();

  const relatedDevice = useMemo(() => {
    if (!fault || fault.affectedComponentKind !== 'device') return null;
    return devices.find((d) => d.id === fault.affectedComponentId) ?? null;
  }, [devices, fault]);

  const relatedLink = useMemo(() => {
    if (!fault || fault.affectedComponentKind !== 'link') return null;
    return links.find((l) => l.id === fault.affectedComponentId) ?? null;
  }, [fault, links]);

  const affectedIncidentLinks = useMemo(() => {
    if (!fault || fault.affectedComponentKind !== 'device') return [];
    return links.filter(
      (l) => l.sourceId === fault.affectedComponentId || l.targetId === fault.affectedComponentId
    );
  }, [fault, links]);

  const isolatedDownstreamDevices = useMemo(() => {
    if (!fault) return [];
    return devices.filter((d) => d.status === 'warning');
  }, [devices, fault]);

  const routeCheck = useMemo(() => {
    if (!fault?.affectedSourceId || !fault?.affectedTargetId) return null;
    const srcExists = devices.some((d) => d.id === fault.affectedSourceId);
    const dstExists = devices.some((d) => d.id === fault.affectedTargetId);
    if (!srcExists || !dstExists) return null;

    const dijkstra = runDijkstra(devices, links, fault.affectedSourceId, fault.affectedTargetId, false);
    const bfs = runBFS(devices, links, fault.affectedSourceId, fault.affectedTargetId, false);
    return {
      sourceId: fault.affectedSourceId,
      targetId: fault.affectedTargetId,
      dijkstra,
      bfs,
    };
  }, [devices, fault, links]);

  if (!fault) return null;

  const sev = FAULT_SEVERITY_META[fault.severity];
  const SevIcon = sev.icon;
  const isIsolationWarning =
    fault.affectedComponentKind === 'device' &&
    fault.description.startsWith('Connectivity lost:');

  const formatTime = (iso: string) =>
    new Date(iso).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: timeFormat === '12h',
    });

  const handleLocateOnMap = () => {
    onClose();
    if (fault.affectedComponentKind === 'device' && relatedDevice) {
      openTopologyWithDevice(relatedDevice.id);
    } else if (fault.affectedSourceId && devices.some((d) => d.id === fault.affectedSourceId)) {
      openTopologyWithDevice(fault.affectedSourceId);
    } else {
      setActiveModule('topology');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby="fault-drawer-title">
      <div
        className="fixed inset-0 bg-[#0F2A4A]/45"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l-2 border-[#E2E8F0] bg-white">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b-2 border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className={`inline-flex items-center gap-1 font-bold ${sev.textClass}`}>
                <SevIcon className="h-4 w-4" strokeWidth={2} />
                <span>{sev.label}</span>
              </span>
              <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
              <span className="font-mono font-bold text-[#0F2A4A]">{fault.id}</span>
              <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
              <span
                className={`font-bold capitalize ${
                  fault.status === 'resolved'
                    ? 'text-[#047857]'
                    : fault.status === 'recovering'
                    ? 'text-[#0F766E]'
                    : 'text-[#B91C1C]'
                }`}
              >
                {fault.status}
              </span>
            </div>
            <h2
              id="fault-drawer-title"
              className="mt-1.5 font-display text-lg font-bold text-[#0F2A4A] truncate"
            >
              {fault.affectedComponentName}
            </h2>
            <div className="mt-0.5 text-sm text-[#64748B]">
              {FAULT_TYPE_LABELS[fault.type]} · {fault.department}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close fault details"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F2A4A] transition-colors"
          >
            <X className="h-5 w-5" strokeWidth={2} />
          </button>
        </div>

        {/* Scrollable Details Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-[#0F2A4A]">Fault Description</h3>
            <p className="mt-1.5 rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-sm leading-relaxed text-[#1E293B]">
              {fault.description}
            </p>
          </div>

          <div className="rounded-lg border-2 border-[#E2E8F0] bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0F2A4A]">Affected Component</h3>
              <button
                type="button"
                onClick={handleLocateOnMap}
                className="inline-flex items-center gap-1 text-sm font-bold text-[#0F766E] hover:underline"
              >
                <MapPin className="h-4 w-4" strokeWidth={2} />
                <span>Locate on Map</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <div className="text-xs font-semibold text-[#64748B]">Component ID</div>
                <div className="mt-0.5 font-mono font-bold text-[#0F2A4A]">
                  {fault.affectedComponentId}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#64748B]">Kind</div>
                <div className="mt-0.5 font-semibold capitalize text-[#1E293B]">
                  {fault.affectedComponentKind}
                </div>
              </div>
              {relatedDevice && (
                <>
                  <div>
                    <div className="text-xs font-semibold text-[#64748B]">IP Address</div>
                    <div className="mt-0.5 font-mono font-medium text-[#1E293B] tabular-nums">
                      {relatedDevice.ip}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[#64748B]">Current State</div>
                    <div
                      className={`mt-0.5 font-bold capitalize ${
                        relatedDevice.status === 'online'
                          ? 'text-[#047857]'
                          : relatedDevice.status === 'warning'
                          ? 'text-[#115E59]'
                          : 'text-[#B91C1C]'
                      }`}
                    >
                      {relatedDevice.status}
                    </div>
                  </div>
                </>
              )}
              {relatedLink && (
                <>
                  <div>
                    <div className="text-xs font-semibold text-[#64748B]">Link Cost / Latency</div>
                    <div className="mt-0.5 font-mono font-medium text-[#1E293B] tabular-nums">
                      Cost {relatedLink.cost} · {relatedLink.latencyMs}ms
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[#64748B]">Current State</div>
                    <div
                      className={`mt-0.5 font-bold capitalize ${
                        relatedLink.status === 'active'
                          ? 'text-[#047857]'
                          : relatedLink.status === 'degraded'
                          ? 'text-[#115E59]'
                          : 'text-[#B91C1C]'
                      }`}
                    >
                      {relatedLink.status}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="rounded-lg border-2 border-[#E2E8F0] bg-white p-4 space-y-2.5 text-sm">
            <h3 className="flex items-center gap-1.5 font-bold text-[#0F2A4A]">
              <Clock className="h-4 w-4 text-[#64748B]" strokeWidth={2} />
              <span>Incident Timeline</span>
            </h3>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#64748B] font-medium">Detected</span>
              <span className="font-mono text-xs font-semibold text-[#1E293B] tabular-nums">{formatTime(fault.createdAt)}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#64748B] font-medium">Resolved</span>
              <span className="font-mono text-xs font-semibold text-[#1E293B] tabular-nums">
                {fault.resolvedAt ? formatTime(fault.resolvedAt) : 'Pending recovery'}
              </span>
            </div>
          </div>

          <div className="rounded-lg border-2 border-[#E2E8F0] bg-white p-4 space-y-3">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#0F2A4A]">
              <Route className="h-4 w-4 text-[#0F766E]" strokeWidth={2} />
              <span>Affected Connectivity</span>
            </h3>

            {fault.affectedComponentKind === 'device' && affectedIncidentLinks.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[#64748B]">
                  Attached Links ({affectedIncidentLinks.length})
                </div>
                <div className="space-y-1.5">
                  {affectedIncidentLinks.map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 font-mono text-xs"
                    >
                      <span className="text-[#1E293B] font-semibold truncate">
                        {l.id}: {l.sourceId} ↔ {l.targetId}
                      </span>
                      <span
                        className={`shrink-0 capitalize font-bold ${
                          l.status === 'active'
                            ? 'text-[#047857]'
                            : l.status === 'degraded'
                            ? 'text-[#115E59]'
                            : 'text-[#B91C1C]'
                        }`}
                      >
                        {l.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {routeCheck ? (
              <div className="space-y-2 pt-1">
                <div className="text-xs font-semibold text-[#64748B]">
                  Alternative Path Check ({routeCheck.sourceId} → {routeCheck.targetId})
                </div>
                {routeCheck.dijkstra.found ? (
                  <div className="rounded-md border-2 border-[#A7F3D0] bg-[#ECFDF5] p-3 text-sm space-y-1.5">
                    <div className="flex items-center justify-between text-[#065F46] font-bold">
                      <span>Dijkstra Alternative</span>
                      <span className="font-mono text-xs tabular-nums">
                        Cost {routeCheck.dijkstra.totalCost} · {routeCheck.dijkstra.hops} hops
                      </span>
                    </div>
                    <div className="font-mono text-xs font-semibold text-[#0F2A4A] break-all">
                      {routeCheck.dijkstra.nodeIds.join(' → ')}
                    </div>
                    {routeCheck.bfs.found && (
                      <div className="border-t border-[#A7F3D0] pt-1.5 flex items-center justify-between text-xs font-semibold text-[#065F46]">
                        <span>BFS Shortest Hops</span>
                        <span className="font-mono tabular-nums">
                          {routeCheck.bfs.hops} hops · Cost {routeCheck.bfs.totalCost}
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-md border-2 border-[#FECACA] bg-[#FEF2F2] p-3 text-sm font-medium text-[#991B1B]">
                    No alternative path available between{' '}
                    <span className="font-mono font-bold">{routeCheck.sourceId}</span> and{' '}
                    <span className="font-mono font-bold">{routeCheck.targetId}</span> under
                    current active faults.
                  </div>
                )}
              </div>
            ) : (
              <div className="text-sm text-[#64748B]">
                {isIsolationWarning
                  ? 'This device has 0 active links and cannot reach any campus segment until reconnected.'
                  : 'Single-endpoint or terminal component without multi-neighbor transit paths.'}
              </div>
            )}

            {isolatedDownstreamDevices.length > 0 && fault.status === 'active' && (
              <div className="border-t border-[#E2E8F0] pt-3">
                <div className="text-xs text-[#115E59] font-bold">
                  Currently Isolated Devices ({isolatedDownstreamDevices.length})
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {isolatedDownstreamDevices.slice(0, 6).map((d) => (
                    <span
                      key={d.id}
                      className="font-mono text-xs font-bold text-[#0F2A4A] bg-[#F1F5F9] border border-[#CBD5E1] px-2 py-0.5 rounded"
                    >
                      {d.id}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Action Footer */}
        <div className="border-t-2 border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4">
          {fault.status === 'resolved' ? (
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#047857]">
                <CheckCircle2 className="h-5 w-5" strokeWidth={2} />
                Fault resolved
              </span>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border-2 border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] transition-colors"
              >
                Close
              </button>
            </div>
          ) : isIsolationWarning && relatedDevice && relatedDevice.portsUsed === 0 ? (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setActiveModule('designer');
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0F2A4A] px-4 py-2 text-sm font-bold text-white hover:bg-[#1E3A5F] transition-colors"
              >
                <PencilRuler className="h-4 w-4 text-[#14B8A6]" strokeWidth={2} />
                <span>Reconnect in Designer</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border-2 border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] transition-colors"
              >
                Close
              </button>
            </div>
          ) : permissions.canRecoverFault ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setActiveModule('recovery');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#E2E8F0] bg-white px-3.5 py-2 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] transition-colors"
              >
                <Route className="h-4 w-4 text-[#0F766E]" strokeWidth={2} />
                <span>Recovery Center</span>
              </button>
              {fault.affectedComponentKind === 'link' && relatedLink ? (
                <>
                  <button
                    type="button"
                    onClick={() => restoreLink(relatedLink.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#E2E8F0] bg-white px-3.5 py-2 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] transition-colors"
                  >
                    <Link2 className="h-4 w-4" strokeWidth={2} />
                    <span>Restore Link</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => runQuickRecovery(fault.id, 'dijkstra')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 text-sm font-bold text-white hover:bg-[#115E59] transition-colors"
                  >
                    <ShieldCheck className="h-4 w-4" strokeWidth={2} />
                    <span>Verify & Recover</span>
                  </button>
                </>
              ) : relatedDevice ? (
                <button
                  type="button"
                  onClick={() => restoreDevice(relatedDevice.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2A4A] px-4 py-2 text-sm font-bold text-white hover:bg-[#1E3A5F] transition-colors"
                >
                  <ShieldCheck className="h-4 w-4 text-[#14B8A6]" strokeWidth={2} />
                  <span>Restore Device</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border-2 border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] transition-colors"
                >
                  Close
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 text-sm text-[#64748B]">
              <span>Read-only role cannot execute recovery.</span>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border-2 border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] transition-colors"
              >
                Close
              </button>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
