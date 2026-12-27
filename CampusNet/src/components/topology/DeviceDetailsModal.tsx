import { useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Cpu,
  Link2,
  Network,
  ShieldCheck,
  X,
  ZapOff,
} from 'lucide-react';
import { useNetwork } from '../../store/networkStore';
import { DeviceType, NetworkDevice } from '../../types/network';

const TYPE_LABELS: Record<DeviceType, string> = {
  router: 'Router',
  switch: 'Switch',
  server: 'Server',
  access_point: 'Wireless Access Point',
  computer: 'Workstation / Computer',
};

interface DeviceDetailsModalProps {
  device: NetworkDevice | null;
  onClose: () => void;
  onSelectDevice: (deviceId: string) => void;
}

export function DeviceDetailsModal({
  device,
  onClose,
  onSelectDevice,
}: DeviceDetailsModalProps) {
  const {
    devices,
    links,
    faults,
    permissions,
    triggerDeviceFault,
    restoreDevice,
    timeFormat,
  } = useNetwork();

  const connectedNeighbors = useMemo(() => {
    if (!device) return [];
    return links
      .filter((l) => l.sourceId === device.id || l.targetId === device.id)
      .map((l) => {
        const peerId = l.sourceId === device.id ? l.targetId : l.sourceId;
        const peer = devices.find((d) => d.id === peerId);
        return { link: l, peer };
      })
      .filter((item) => Boolean(item.peer));
  }, [device, devices, links]);

  // Multi-hop BFS reachability over active/degraded links and non-offline nodes
  const reachableIndirect = useMemo(() => {
    if (!device || device.status === 'offline') return [];
    const deviceMap = new Map(devices.map((d) => [d.id, d]));
    const adj = new Map<string, string[]>();
    for (const l of links) {
      if (l.status === 'failed') continue;
      const src = deviceMap.get(l.sourceId);
      const dst = deviceMap.get(l.targetId);
      if (!src || !dst || src.status === 'offline' || dst.status === 'offline') continue;
      adj.set(l.sourceId, [...(adj.get(l.sourceId) ?? []), l.targetId]);
      adj.set(l.targetId, [...(adj.get(l.targetId) ?? []), l.sourceId]);
    }

    const visited = new Map<string, number>([[device.id, 0]]);
    const queue: string[] = [device.id];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      const dist = visited.get(curr) ?? 0;
      for (const nextId of adj.get(curr) ?? []) {
        if (!visited.has(nextId)) {
          visited.set(nextId, dist + 1);
          queue.push(nextId);
        }
      }
    }

    const results: { peer: NetworkDevice; hops: number }[] = [];
    for (const [id, hops] of visited.entries()) {
      if (hops >= 2) {
        const peer = deviceMap.get(id);
        if (peer) results.push({ peer, hops });
      }
    }
    results.sort((a, b) => a.hops - b.hops || a.peer.name.localeCompare(b.peer.name));
    return results;
  }, [device, devices, links]);

  const activeDirectCount = useMemo(
    () =>
      connectedNeighbors.filter(
        ({ link, peer }) =>
          link.status !== 'failed' && peer && peer.status !== 'offline' && device?.status !== 'offline'
      ).length,
    [connectedNeighbors, device?.status]
  );

  const deviceFaultHistory = useMemo(() => {
    if (!device) return [];
    return faults.filter(
      (f) =>
        f.affectedComponentId === device.id ||
        f.affectedSourceId === device.id ||
        f.affectedTargetId === device.id
    );
  }, [device, faults]);

  if (!device) return null;

  const statusMeta =
    device.status === 'online'
      ? { label: 'Online', textClass: 'text-[#047857]', dotClass: 'bg-[#047857]' }
      : device.status === 'warning'
      ? { label: 'Warning', textClass: 'text-[#115E59]', dotClass: 'bg-[#0F766E]' }
      : { label: 'Offline / Failed', textClass: 'text-[#B91C1C]', dotClass: 'bg-[#B91C1C]' };

  const portUtilizationPct = Math.round((device.portsUsed / Math.max(1, device.portsTotal)) * 100);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="device-modal-title"
    >
      <div
        className="fixed inset-0 bg-[#0F2A4A]/45"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border-2 border-[#E2E8F0] bg-white">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b-2 border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-sm text-[#64748B]">
              <span className="font-mono font-bold text-[#0F2A4A]">{device.id}</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium">{TYPE_LABELS[device.type]}</span>
              <span aria-hidden="true">·</span>
              <span>{device.department}</span>
            </div>
            <h2
              id="device-modal-title"
              className="mt-1 font-display text-xl font-bold text-[#0F2A4A] truncate"
            >
              {device.name}
            </h2>
            {device.description && (
              <p className="mt-0.5 text-sm text-[#64748B]">{device.description}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close device details"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F2A4A] transition-colors"
          >
            <X className="h-5 w-5" strokeWidth={2} />
          </button>
        </div>

        {/* Scrollable Details Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {device.status === 'offline' ? (
            <div className="flex items-start gap-2.5 rounded-lg border-2 border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#991B1B]">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]" strokeWidth={2} />
              <span>
                Device is currently offline. All attached links are down and traffic is halted.
              </span>
            </div>
          ) : activeDirectCount === 0 ? (
            <div className="flex items-start gap-2.5 rounded-lg border-2 border-[#5EEAD4] bg-[#F0FDFA] px-4 py-3 text-sm font-medium text-[#134E4A]">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#0F766E]" strokeWidth={2} />
              <span>
                Isolated device: no active network links detected. Reconnect it in Network Designer or restore its upstream switch/router.
              </span>
            </div>
          ) : null}

          {/* Key Telemetry Row */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
              <div className="text-xs font-semibold text-[#64748B]">Status</div>
              <div className={`mt-1 flex items-center gap-1.5 text-sm font-bold ${statusMeta.textClass}`}>
                <span className={`h-2.5 w-2.5 rounded-full ${statusMeta.dotClass}`} />
                <span>{statusMeta.label}</span>
              </div>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
              <div className="text-xs font-semibold text-[#64748B]">IP Address</div>
              <div className="mt-1 font-mono text-sm font-bold text-[#0F2A4A] tabular-nums">
                {device.ip}
              </div>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
              <div className="flex items-center gap-1 text-xs font-semibold text-[#64748B]">
                <Clock className="h-3.5 w-3.5" strokeWidth={2} />
                <span>Uptime</span>
              </div>
              <div className="mt-1 font-mono text-sm font-bold text-[#0F2A4A] tabular-nums">
                {device.status === 'offline' ? '0.00%' : `${device.uptimePct.toFixed(2)}%`}
              </div>
              <div className="text-xs text-[#64748B] font-mono">
                {device.status === 'offline' ? 'Down' : device.uptimeDuration}
              </div>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
              <div className="flex items-center gap-1 text-xs font-semibold text-[#64748B]">
                <Cpu className="h-3.5 w-3.5" strokeWidth={2} />
                <span>Model</span>
              </div>
              <div className="mt-1 text-sm font-bold text-[#0F2A4A] leading-snug">
                {device.model}
              </div>
            </div>
          </div>

          {/* Ports & Simulated Traffic Split */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border-2 border-[#E2E8F0] bg-white p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="font-bold text-[#0F2A4A]">Active Ports</span>
                <span className="font-mono font-bold text-[#0F2A4A] tabular-nums">
                  {device.status === 'offline' ? 0 : device.portsUsed} / {device.portsTotal} ({device.status === 'offline' ? 0 : portUtilizationPct}%)
                </span>
              </div>
              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                <div
                  className={`h-full rounded-full transition-all ${
                    device.status === 'offline'
                      ? 'bg-[#B91C1C]'
                      : portUtilizationPct > 85
                      ? 'bg-[#0F766E]'
                      : 'bg-[#0F2A4A]'
                  }`}
                  style={{ width: `${device.status === 'offline' ? 0 : portUtilizationPct}%` }}
                />
              </div>
              <div className="mt-2 text-xs font-medium text-[#64748B]">
                Added {new Date(device.createdAt).toLocaleDateString()}
              </div>
            </div>

            <div className="rounded-lg border-2 border-[#E2E8F0] bg-white p-4">
              <div className="flex items-center gap-1.5 text-sm font-bold text-[#0F2A4A]">
                <Activity className="h-4 w-4 text-[#0F766E]" strokeWidth={2} />
                <span>Simulated Interface Traffic</span>
              </div>
              <div className="mt-3 flex items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-1 text-xs font-semibold text-[#64748B]">
                    <ArrowDownLeft className="h-3.5 w-3.5 text-[#0F2A4A]" strokeWidth={2} />
                    <span>Incoming</span>
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-[#0F2A4A] tabular-nums">
                    {device.trafficInMbps} <span className="text-xs font-medium text-[#64748B]">Mbps</span>
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-1 text-xs font-semibold text-[#64748B]">
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#0F766E]" strokeWidth={2} />
                    <span>Outgoing</span>
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-[#0F2A4A] tabular-nums">
                    {device.trafficOutMbps} <span className="text-xs font-medium text-[#64748B]">Mbps</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Directly Connected Devices (1-Hop) */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#0F2A4A]">
                <Link2 className="h-4 w-4 text-[#0F2A4A]" strokeWidth={2} />
                <span>Directly Connected (1-Hop · {connectedNeighbors.length})</span>
              </h3>
              {connectedNeighbors.length > 0 && (
                <span className="text-xs font-medium text-[#64748B]">Click neighbor to inspect</span>
              )}
            </div>
            {connectedNeighbors.length === 0 ? (
              <div className="rounded-lg border-2 border-[#5EEAD4] bg-[#F0FDFA] px-4 py-3 text-sm font-medium text-[#134E4A]">
                No directly connected devices — this node is currently isolated from the campus network.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {connectedNeighbors.map(({ link, peer }) => (
                  <button
                    key={link.id}
                    type="button"
                    onClick={() => peer && onSelectDevice(peer.id)}
                    className="flex items-center justify-between gap-2 rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-left hover:border-[#0F2A4A] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#0F2A4A] truncate">
                        {peer?.name}
                      </div>
                      <div className="font-mono text-xs text-[#64748B] truncate">
                        {link.id} · Cost {link.cost} · {link.latencyMs}ms
                      </div>
                    </div>
                    <span
                      className={`shrink-0 text-xs font-bold capitalize ${
                        link.status === 'active'
                          ? 'text-[#047857]'
                          : link.status === 'degraded'
                          ? 'text-[#115E59]'
                          : 'text-[#B91C1C]'
                      }`}
                    >
                      {link.status}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Reachable via Network (Multi-Hop) */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#0F2A4A]">
                <Network className="h-4 w-4 text-[#0F766E]" strokeWidth={2} />
                <span>Reachable via Network (Multi-Hop · {reachableIndirect.length})</span>
              </h3>
              <span className="text-xs font-medium text-[#64748B] tabular-nums">
                {activeDirectCount + reachableIndirect.length} total reachable
              </span>
            </div>
            {reachableIndirect.length === 0 ? (
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-sm text-[#64748B]">
                {activeDirectCount === 0
                  ? 'Isolated — 0 reachable devices across the campus network.'
                  : 'No additional multi-hop devices beyond direct neighbors.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {reachableIndirect.map(({ peer, hops }) => (
                  <button
                    key={peer.id}
                    type="button"
                    onClick={() => onSelectDevice(peer.id)}
                    className="flex items-center justify-between gap-2 rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-left hover:border-[#0F2A4A] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#0F2A4A] truncate">
                        {peer.name}
                      </div>
                      <div className="font-mono text-xs text-[#64748B] truncate">
                        {peer.id} · {peer.department}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-bold text-[#0F766E] tabular-nums">
                      {hops} hops
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Fault History */}
          <div>
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-[#0F2A4A]">
              <AlertTriangle className="h-4 w-4 text-[#0F766E]" strokeWidth={2} />
              <span>Fault History ({deviceFaultHistory.length})</span>
            </h3>
            {deviceFaultHistory.length === 0 ? (
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-sm text-[#64748B]">
                No simulated faults recorded for this device.
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8F0] rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC]">
                {deviceFaultHistory.slice(0, 4).map((f) => (
                  <div key={f.id} className="px-4 py-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#0F2A4A]">
                        {f.id} · <span className="capitalize">{f.severity}</span>
                      </span>
                      <span
                        className={`font-bold capitalize ${
                          f.status === 'resolved' ? 'text-[#047857]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {f.status}
                      </span>
                    </div>
                    <p className="mt-1 text-[#1E293B]">{f.description}</p>
                    <div className="mt-1 font-mono text-xs text-[#64748B] tabular-nums">
                      {new Date(f.createdAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: timeFormat === '12h',
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
          <div className="text-sm font-medium text-[#64748B]">
            Changes sync immediately across Topology and Dashboard.
          </div>
          <div className="flex items-center gap-2.5">
            {device.status === 'offline' ? (
              permissions.canRecoverFault && (
                <button
                  type="button"
                  onClick={() => restoreDevice(device.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2A4A] px-4 py-2 text-sm font-bold text-white hover:bg-[#1E3A5F] transition-colors"
                >
                  <ShieldCheck className="h-4 w-4 text-[#14B8A6]" strokeWidth={2} />
                  <span>Restore Device</span>
                </button>
              )
            ) : (
              permissions.canSimulateFault && (
                <button
                  type="button"
                  onClick={() => triggerDeviceFault(device.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-4 py-2 text-sm font-bold text-white hover:bg-[#991B1B] transition-colors"
                >
                  <ZapOff className="h-4 w-4" strokeWidth={2} />
                  <span>Simulate Device Failure</span>
                </button>
              )
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border-2 border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
