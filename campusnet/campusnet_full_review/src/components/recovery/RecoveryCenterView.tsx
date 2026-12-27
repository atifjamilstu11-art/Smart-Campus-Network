import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  Link2,
  PencilRuler,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
  ZapOff,
} from 'lucide-react';
import { findNearestConnectionTarget, useNetwork } from '../../store/networkStore';
import { FaultRecord } from '../../types/network';
import { FAULT_SEVERITY_META } from '../../utils/faultMeta';
import { MotionButton, MotionReveal, SPRING_SNAPPY } from '../common/MotionPrimitives';
import { RouteTopologyCanvas } from './RouteTopologyCanvas';

export function RecoveryCenterView() {
  const {
    devices,
    links,
    faults,
    permissions,
    restoreAllFaults,
    restoreDevice,
    restoreLink,
    connectIsolatedDeviceToNearest,
    deleteDevice,
    setActiveModule,
  } = useNetwork();

  const [isolatedModalOpen, setIsolatedModalOpen] = useState(false);

  const activeFaults = useMemo(
    () => faults.filter((f) => f.status !== 'resolved'),
    [faults]
  );

  // Devices with zero physical links in the network
  const unlinkedDevices = useMemo(() => {
    const linkedIds = new Set<string>();
    for (const l of links) {
      linkedIds.add(l.sourceId);
      linkedIds.add(l.targetId);
    }
    return devices.filter((d) => !linkedIds.has(d.id));
  }, [devices, links]);

  // Extract ONLY the faulty subgraph: offline/warning devices, failed/degraded links,
  // plus immediate connected endpoints of failed links/devices so broken edges render clearly.
  const faultySubgraph = useMemo(() => {
    const faultyNodeIds = new Set<string>();
    const faultyLinksList = links.filter((l) => {
      const src = devices.find((d) => d.id === l.sourceId);
      const dst = devices.find((d) => d.id === l.targetId);
      return (
        l.status !== 'active' ||
        src?.status !== 'online' ||
        dst?.status !== 'online'
      );
    });

    for (const d of devices) {
      if (d.status !== 'online') {
        faultyNodeIds.add(d.id);
      }
    }

    for (const l of faultyLinksList) {
      faultyNodeIds.add(l.sourceId);
      faultyNodeIds.add(l.targetId);
    }

    for (const f of activeFaults) {
      if (f.affectedComponentKind === 'device') {
        faultyNodeIds.add(f.affectedComponentId);
      } else {
        const link = links.find((l) => l.id === f.affectedComponentId);
        if (link) {
          faultyNodeIds.add(link.sourceId);
          faultyNodeIds.add(link.targetId);
        }
      }
    }

    const filteredDevices = devices.filter((d) => faultyNodeIds.has(d.id));
    const filteredDeviceSet = new Set(filteredDevices.map((d) => d.id));
    const filteredLinks = faultyLinksList.filter(
      (l) => filteredDeviceSet.has(l.sourceId) && filteredDeviceSet.has(l.targetId)
    );

    return {
      devices: filteredDevices,
      links: filteredLinks,
    };
  }, [activeFaults, devices, links]);

  const offlineOrWarningCount = devices.filter((d) => d.status !== 'online').length;
  const failedLinksCount = links.filter((l) => l.status !== 'active').length;
  const hasAnyFault =
    activeFaults.length > 0 || offlineOrWarningCount > 0 || failedLinksCount > 0;

  const handleRestoreEveryFault = () => {
    const result = restoreAllFaults();
    if (result.isolatedDevices.length > 0) {
      setIsolatedModalOpen(true);
    }
  };

  const handleRestoreSingle = (fault: FaultRecord) => {
    if (fault.affectedComponentKind === 'device') {
      const dev = devices.find((d) => d.id === fault.affectedComponentId);
      if (dev?.status === 'offline') {
        restoreDevice(dev.id);
      } else if (dev) {
        const attachedLinks = links.filter(
          (l) => l.sourceId === dev.id || l.targetId === dev.id
        );
        if (attachedLinks.length === 0) {
          setIsolatedModalOpen(true);
          return;
        }
        for (const l of attachedLinks) {
          const peerId = l.sourceId === dev.id ? l.targetId : l.sourceId;
          const peer = devices.find((d) => d.id === peerId);
          if (peer?.status === 'offline') {
            restoreDevice(peer.id);
          } else if (l.status !== 'active') {
            restoreLink(l.id);
          }
        }
      }
    } else {
      const link = links.find((l) => l.id === fault.affectedComponentId);
      if (link) {
        const src = devices.find((d) => d.id === link.sourceId);
        const dst = devices.find((d) => d.id === link.targetId);
        if (src?.status === 'offline') restoreDevice(src.id);
        if (dst?.status === 'offline') restoreDevice(dst.id);
        restoreLink(link.id);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Bar: Fault Summary + Restore Every Fault Button */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] px-6 py-4">
        <div className="flex flex-wrap items-center gap-3 text-base text-[#64748B] tabular-nums">
          <span className="font-bold text-[#0F2A4A]">Faulty Network Topology</span>
          <span aria-hidden="true">·</span>
          <span className={hasAnyFault ? 'font-semibold text-[#B91C1C]' : 'font-semibold text-[#047857]'}>
            {hasAnyFault
              ? `${activeFaults.length} active fault(s) · ${offlineOrWarningCount} device(s) · ${failedLinksCount} link(s)`
              : 'All components healthy'}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {!hasAnyFault && (
            <button
              type="button"
              onClick={() => setActiveModule('faults')}
              className="inline-flex h-10 items-center gap-2 rounded-lg border-2 border-[#CBD5E1] bg-[#FFFFFF] px-4 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F766E] hover:text-[#0F766E] transition-colors whitespace-nowrap"
            >
              <ZapOff className="h-4 w-4 text-[#0F766E]" strokeWidth={2} />
              <span>Fault Management</span>
            </button>
          )}
          {permissions.canRecoverFault && (
            <MotionButton
              type="button"
              disabled={!hasAnyFault}
              onClick={handleRestoreEveryFault}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0F2A4A] px-5 text-sm font-bold text-white hover:bg-[#1E3A5F] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" strokeWidth={2} />
              <span>Restore Every Fault</span>
            </MotionButton>
          )}
        </div>
      </section>

      {!hasAnyFault ? (
        <MotionReveal
          immediate
          className="flex flex-col items-center justify-center rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] px-6 py-24 text-center"
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]">
            <CheckCircle2 className="h-8 w-8" strokeWidth={2} />
          </div>
          <h2 className="mt-5 font-display text-xl font-bold text-[#0F2A4A]">
            No Faulty Components in Network
          </h2>
          <p className="mt-2 max-w-md text-base text-[#64748B]">
            The campus topology currently has zero active faults. Any failed devices, broken links, or isolated nodes will appear here for recovery.
          </p>
          <button
            type="button"
            onClick={() => setActiveModule('faults')}
            className="mt-6 inline-flex items-center gap-2 rounded-lg border-2 border-[#CBD5E1] bg-[#F8FAFC] px-5 py-2.5 text-sm font-bold text-[#0F2A4A] hover:border-[#0F2A4A] hover:bg-[#FFFFFF] transition-colors"
          >
            <ZapOff className="h-4 w-4 text-[#0F766E]" strokeWidth={2} />
            <span>Go to Fault Management</span>
          </button>
        </MotionReveal>
      ) : (
        <MotionReveal immediate className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Faulty-Only Topology Canvas */}
          <div className="xl:col-span-8 rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#0F2A4A]">
                Impacted Topology Segment
              </h2>
              <span className="text-sm font-medium text-[#64748B] tabular-nums">
                Showing {faultySubgraph.devices.length} node(s) · {faultySubgraph.links.length} link(s)
              </span>
            </div>

            <RouteTopologyCanvas
              devices={faultySubgraph.devices}
              links={faultySubgraph.links}
              overlays={[]}
              heightClass="h-[460px]"
            />
          </div>

          {/* Active Faults List with Individual Restore / Connect Nearest / Delete */}
          <div className="xl:col-span-4 flex flex-col rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b-2 border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4">
              <h2 className="font-display text-lg font-bold text-[#0F2A4A]">
                Active Faults ({activeFaults.length})
              </h2>
              {permissions.canRecoverFault && activeFaults.length > 1 && (
                <button
                  type="button"
                  onClick={handleRestoreEveryFault}
                  className="text-sm font-bold text-[#0F766E] hover:text-[#115E59] hover:underline whitespace-nowrap"
                >
                  Restore All
                </button>
              )}
            </div>

            <div className="flex-1 divide-y divide-[#E2E8F0] overflow-y-auto max-h-[468px]">
              {activeFaults.length === 0 ? (
                <div className="px-5 py-12 text-center text-base text-[#64748B]">
                  Impacted components detected on canvas. Click Restore Every Fault above to bring all devices and links back online.
                </div>
              ) : (
                activeFaults.map((fault) => {
                  const sev = FAULT_SEVERITY_META[fault.severity];
                  const SevIcon = sev.icon;
                  const relatedDev =
                    fault.affectedComponentKind === 'device'
                      ? devices.find((d) => d.id === fault.affectedComponentId)
                      : null;
                  const isUnlinkedIsolated =
                    Boolean(relatedDev) &&
                    links.every(
                      (l) => l.sourceId !== relatedDev!.id && l.targetId !== relatedDev!.id
                    );
                  const nearestMatch =
                    isUnlinkedIsolated && relatedDev
                      ? findNearestConnectionTarget(relatedDev, devices)
                      : null;

                  return (
                    <div key={fault.id} className="p-5 space-y-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm">
                          <span className={`inline-flex items-center gap-1.5 font-bold ${sev.textClass}`}>
                            <SevIcon className="h-4 w-4 shrink-0" strokeWidth={2} />
                            <span>{sev.label}</span>
                          </span>
                          <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                          <span className="font-mono text-xs font-semibold text-[#64748B]">{fault.id}</span>
                        </div>
                        <div className="mt-1.5 text-base font-bold text-[#1E293B] truncate">
                          {fault.affectedComponentName}
                        </div>
                        <div className="mt-1 text-sm text-[#64748B] leading-relaxed">
                          {fault.description}
                        </div>
                      </div>

                      {permissions.canRecoverFault && (
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {isUnlinkedIsolated && relatedDev ? (
                            <>
                              {nearestMatch ? (
                                <button
                                  type="button"
                                  onClick={() => connectIsolatedDeviceToNearest(relatedDev.id)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#0F2A4A] bg-[#0F2A4A] px-3.5 py-2 text-sm font-bold text-white hover:bg-[#1E3A5F] transition-colors"
                                >
                                  <Link2 className="h-4 w-4" strokeWidth={2} />
                                  <span>Connect to {nearestMatch.target.id}</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setActiveModule('designer')}
                                  className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] transition-colors"
                                >
                                  <PencilRuler className="h-4 w-4" strokeWidth={2} />
                                  <span>Open Designer</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => deleteDevice(relatedDev.id)}
                                className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-sm font-bold text-[#B91C1C] hover:bg-[#B91C1C] hover:text-white hover:border-[#B91C1C] transition-colors"
                              >
                                <Trash2 className="h-4 w-4" strokeWidth={2} />
                                <span>Delete</span>
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleRestoreSingle(fault)}
                              className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2 text-sm font-bold text-[#047857] hover:bg-[#047857] hover:text-white hover:border-[#047857] transition-colors"
                            >
                              <ShieldCheck className="h-4 w-4" strokeWidth={2} />
                              <span>Restore</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </MotionReveal>
      )}

      {/* Isolated Unconnected Device Resolution Modal */}
      <AnimatePresence>
        {isolatedModalOpen && unlinkedDevices.length > 0 && (
          <motion.div
            key="isolated-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="isolated-modal-title"
          >
            <div
              className="fixed inset-0 bg-[#0F2A4A]/50 backdrop-blur-xs"
              onClick={() => setIsolatedModalOpen(false)}
              aria-hidden="true"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={SPRING_SNAPPY}
              className="relative z-10 flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border-2 border-[#CBD5E1] bg-[#FFFFFF]"
            >
              <div className="flex items-start justify-between gap-4 border-b-2 border-[#E2E8F0] bg-[#F8FAFC] px-6 py-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-2 border-[#5EEAD4] bg-[#F0FDFA] text-[#0F766E]">
                    <AlertTriangle className="h-6 w-6" strokeWidth={2} />
                  </div>
                  <div>
                    <h2
                      id="isolated-modal-title"
                      className="font-display text-lg font-bold text-[#0F2A4A]"
                    >
                      Isolated Device{unlinkedDevices.length > 1 ? 's' : ''} Detected
                    </h2>
                    <p className="mt-1 text-sm text-[#64748B] leading-relaxed">
                      The device{unlinkedDevices.length > 1 ? 's' : ''} below{' '}
                      {unlinkedDevices.length > 1 ? 'are' : 'is'} not connected to any switch, router,
                      or link. Connect each to its nearest department device or delete it.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsolatedModalOpen(false)}
                  aria-label="Close isolated devices modal"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F2A4A] transition-colors"
                >
                  <X className="h-5 w-5" strokeWidth={2} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-[#E2E8F0] px-6 py-2">
                {unlinkedDevices.map((dev) => {
                  const nearest = findNearestConnectionTarget(dev, devices);
                  return (
                    <div key={dev.id} className="py-4 space-y-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm">
                          <span className="font-mono font-bold text-[#0F2A4A]">{dev.id}</span>
                          <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                          <span className="text-[#64748B] font-medium">{dev.department}</span>
                        </div>
                        <div className="mt-0.5 text-base font-bold text-[#1E293B]">
                          {dev.name}
                        </div>
                        <div className="mt-1 text-sm font-medium text-[#115E59]">
                          {nearest
                            ? `Isolated (0 links) · Suggested: ${nearest.reason} (${nearest.target.name})`
                            : 'Isolated (0 links) · No other device available in the topology to connect.'}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {nearest ? (
                          <button
                            type="button"
                            onClick={() => connectIsolatedDeviceToNearest(dev.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2A4A] px-4 py-2 text-sm font-bold text-white hover:bg-[#1E3A5F] transition-colors"
                          >
                            <Link2 className="h-4 w-4" strokeWidth={2} />
                            <span>Connect to {nearest.target.name}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setIsolatedModalOpen(false);
                              setActiveModule('designer');
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2 text-sm font-semibold text-[#0F2A4A] hover:bg-[#E2E8F0] transition-colors"
                          >
                            <PencilRuler className="h-4 w-4" strokeWidth={2} />
                            <span>Open Designer</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteDevice(dev.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#FECACA] bg-[#FEF2F2] px-4 py-2 text-sm font-bold text-[#B91C1C] hover:bg-[#B91C1C] hover:text-white hover:border-[#B91C1C] transition-colors"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={2} />
                          <span>Delete Device</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-3 border-t-2 border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
                <span className="text-sm text-[#64748B]">
                  Other hardware and link faults have already been restored.
                </span>
                <button
                  type="button"
                  onClick={() => setIsolatedModalOpen(false)}
                  className="rounded-lg border-2 border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-sm font-bold text-[#0F2A4A] hover:bg-[#E2E8F0] transition-colors"
                >
                  Keep Isolated
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
