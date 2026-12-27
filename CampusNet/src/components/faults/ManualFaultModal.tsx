import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Info,
  Link2Off,
  Router,
  Server,
  Wifi,
  X,
  ZapOff,
} from 'lucide-react';
import { useNetwork } from '../../store/networkStore';
import { DeviceType, FaultSeverity, FaultType } from '../../types/network';

interface ManualFaultModalProps {
  open: boolean;
  onClose: () => void;
}

interface FaultTypeOption {
  type: FaultType;
  label: string;
  deviceType?: DeviceType;
  defaultSeverity: FaultSeverity;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const FAULT_TYPE_OPTIONS: FaultTypeOption[] = [
  {
    type: 'router_failure',
    label: 'Router Failure',
    deviceType: 'router',
    defaultSeverity: 'critical',
    icon: Router,
  },
  {
    type: 'switch_failure',
    label: 'Switch Failure',
    deviceType: 'switch',
    defaultSeverity: 'critical',
    icon: Server,
  },
  {
    type: 'server_failure',
    label: 'Server Failure',
    deviceType: 'server',
    defaultSeverity: 'high',
    icon: Server,
  },
  {
    type: 'ap_failure',
    label: 'Access Point Failure',
    deviceType: 'access_point',
    defaultSeverity: 'medium',
    icon: Wifi,
  },
  {
    type: 'link_failure',
    label: 'Link Disconnection',
    defaultSeverity: 'high',
    icon: Link2Off,
  },
];

const SEVERITY_OPTIONS: {
  value: FaultSeverity;
  label: string;
  activeClass: string;
  icon: typeof AlertCircle;
}[] = [
  {
    value: 'critical',
    label: 'Critical',
    activeClass: 'border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B]',
    icon: AlertCircle,
  },
  {
    value: 'high',
    label: 'High',
    activeClass: 'border-[#0F766E] bg-[#F0FDFA] text-[#134E4A]',
    icon: AlertTriangle,
  },
  {
    value: 'medium',
    label: 'Medium',
    activeClass: 'border-[#115E59] bg-[#CCFBF1] text-[#115E59]',
    icon: AlertTriangle,
  },
  {
    value: 'low',
    label: 'Low',
    activeClass: 'border-[#0F2A4A] bg-[#F1F5F9] text-[#0F2A4A]',
    icon: Info,
  },
];

export function ManualFaultModal({ open, onClose }: ManualFaultModalProps) {
  const { devices, links, triggerDeviceFault, triggerLinkFault } = useNetwork();

  const [selectedType, setSelectedType] = useState<FaultType>('switch_failure');
  const [selectedTargetId, setSelectedTargetId] = useState<string>('');
  const [severity, setSeverity] = useState<FaultSeverity>('critical');
  const [note, setNote] = useState<string>('');

  const typeMeta = useMemo(
    () => FAULT_TYPE_OPTIONS.find((o) => o.type === selectedType) ?? FAULT_TYPE_OPTIONS[0],
    [selectedType]
  );

  const eligibleCandidates = useMemo(() => {
    if (selectedType === 'link_failure') {
      return links
        .filter((l) => l.status !== 'failed')
        .map((l) => {
          const src = devices.find((d) => d.id === l.sourceId);
          const dst = devices.find((d) => d.id === l.targetId);
          return {
            id: l.id,
            title: `${src?.name ?? l.sourceId} ↔ ${dst?.name ?? l.targetId}`,
            subtitle: `${l.id} · ${l.linkType} · Cost ${l.cost} · ${l.bandwidthMbps} Mbps`,
            isBackbone: l.linkType === 'uplink' || l.linkType === 'fiber',
          };
        });
    }

    return devices
      .filter((d) => d.type === typeMeta.deviceType && d.status !== 'offline')
      .map((d) => ({
        id: d.id,
        title: d.name,
        subtitle: `${d.id} · ${d.ip} · ${d.department}`,
        isBackbone: d.type === 'router' || d.type === 'switch',
      }));
  }, [devices, links, selectedType, typeMeta.deviceType]);

  const unavailableCount = useMemo(() => {
    if (selectedType === 'link_failure') {
      return links.filter((l) => l.status === 'failed').length;
    }
    return devices.filter((d) => d.type === typeMeta.deviceType && d.status === 'offline').length;
  }, [devices, links, selectedType, typeMeta.deviceType]);

  useEffect(() => {
    if (!open) return;
    setSeverity(typeMeta.defaultSeverity);
    setSelectedTargetId(eligibleCandidates[0]?.id ?? '');
  }, [open, selectedType, typeMeta.defaultSeverity, eligibleCandidates]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTargetId) return;

    if (selectedType === 'link_failure') {
      triggerLinkFault(selectedTargetId, { severity, note });
    } else {
      triggerDeviceFault(selectedTargetId, { severity, note });
    }
    setNote('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-fault-title"
    >
      <div
        className="fixed inset-0 bg-[#0F2A4A]/45"
        onClick={onClose}
        aria-hidden="true"
      />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border-2 border-[#E2E8F0] bg-white"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b-2 border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#FEF2F2] text-[#B91C1C]">
              <ZapOff className="h-5 w-5" strokeWidth={2} />
            </div>
            <div>
              <h2
                id="manual-fault-title"
                className="font-display text-lg font-bold text-[#0F2A4A]"
              >
                Inject Simulated Fault
              </h2>
              <p className="text-sm text-[#64748B]">
                Select an active component to simulate a controlled failure.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close manual fault dialog"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F2A4A] transition-colors"
          >
            <X className="h-5 w-5" strokeWidth={2} />
          </button>
        </div>

        {/* Form Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <div>
            <label className="block text-sm font-bold text-[#0F2A4A]">
              Fault Type
            </label>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {FAULT_TYPE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = selectedType === opt.type;
                return (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => setSelectedType(opt.type)}
                    className={`flex items-center gap-2 rounded-lg border-2 px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
                      active
                        ? 'border-[#0F2A4A] bg-[#F1F5F9] text-[#0F2A4A]'
                        : 'border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#CBD5E1] hover:text-[#0F2A4A]'
                    }`}
                  >
                    <Icon strokeWidth={2} className={`h-4 w-4 shrink-0 ${active ? 'text-[#0F766E]' : ''}`} />
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="manual-fault-target"
                className="block text-sm font-bold text-[#0F2A4A]"
              >
                Eligible Active Component ({eligibleCandidates.length})
              </label>
              {unavailableCount > 0 && (
                <span className="text-xs font-medium text-[#64748B] tabular-nums">
                  {unavailableCount} already failed
                </span>
              )}
            </div>

            {eligibleCandidates.length === 0 ? (
              <div className="mt-2 rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-sm text-[#64748B]">
                No eligible active {typeMeta.label.toLowerCase().replace(' failure', '')} components found.
              </div>
            ) : (
              <select
                id="manual-fault-target"
                value={selectedTargetId}
                onChange={(e) => setSelectedTargetId(e.target.value)}
                className="mt-2 h-11 w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm font-semibold text-[#1E293B] focus:border-[#0F2A4A] focus:outline-none"
              >
                {eligibleCandidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.subtitle})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block text-sm font-bold text-[#0F2A4A]">
              Severity Level
            </label>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SEVERITY_OPTIONS.map((sev) => {
                const Icon = sev.icon;
                const active = severity === sev.value;
                return (
                  <button
                    key={sev.value}
                    type="button"
                    onClick={() => setSeverity(sev.value)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border-2 px-3 py-2 text-sm font-bold transition-colors ${
                      active
                        ? sev.activeClass
                        : 'border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#CBD5E1] hover:text-[#0F2A4A]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={2} />
                    <span>{sev.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="manual-fault-note"
              className="block text-sm font-bold text-[#0F2A4A]"
            >
              Description / Scenario Note <span className="font-normal text-[#64748B]">(optional)</span>
            </label>
            <textarea
              id="manual-fault-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Power supply interruption on building distribution switch"
              className="mt-2 w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1E293B] placeholder:text-[#94A3B8] focus:border-[#0F2A4A] focus:outline-none resize-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t-2 border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border-2 border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!selectedTargetId}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-4 py-2 text-sm font-bold text-white hover:bg-[#991B1B] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ZapOff className="h-4 w-4" strokeWidth={2} />
            <span>Inject Fault</span>
          </button>
        </div>
      </form>
    </div>
  );
}
