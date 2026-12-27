import React, { useEffect, useState } from 'react';
import { Server, X } from 'lucide-react';
import { DEPARTMENT_ZONES } from '../../data/campusSeed';
import { useNetwork } from '../../store/networkStore';
import {
  DepartmentName,
  DeviceStatus,
  DeviceType,
  NetworkDevice,
} from '../../types/network';
import { isValidIPv4 } from '../../utils/networkValidation';

interface DeviceFormDrawerProps {
  open: boolean;
  editingDevice: NetworkDevice | null;
  onClose: () => void;
}

const DEFAULT_PORTS: Record<DeviceType, number> = {
  router: 8,
  switch: 24,
  server: 4,
  access_point: 2,
  computer: 1,
};

const DEFAULT_MODELS: Record<DeviceType, string> = {
  router: 'Cisco ASR Virtual',
  switch: 'Catalyst 9300 Sim',
  server: 'PowerEdge R750 Sim',
  access_point: 'Aruba AP-635 Sim',
  computer: 'Campus Workstation',
};

export function DeviceFormDrawer({ open, editingDevice, onClose }: DeviceFormDrawerProps) {
  const { devices, addDevice, updateDevice } = useNetwork();

  const [id, setId] = useState('');
  const [name, setName] = useState('');
  const [type, setType] = useState<DeviceType>('router');
  const [ip, setIp] = useState('');
  const [department, setDepartment] = useState<DepartmentName>('Core Data Center');
  const [status, setStatus] = useState<DeviceStatus>('online');
  const [portsTotal, setPortsTotal] = useState(8);
  const [model, setModel] = useState(DEFAULT_MODELS.router);
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);

    if (editingDevice) {
      setId(editingDevice.id);
      setName(editingDevice.name);
      setType(editingDevice.type);
      setIp(editingDevice.ip);
      setDepartment(editingDevice.department);
      setStatus(editingDevice.status);
      setPortsTotal(editingDevice.portsTotal);
      setModel(editingDevice.model);
      setDescription(editingDevice.description);
    } else {
      const nextNum = devices.length + 1;
      setId(`RTR-${String(nextNum).padStart(2, '0')}`);
      setName('');
      setType('router');
      setIp(`10.0.0.${nextNum}`);
      setDepartment('Core Data Center');
      setStatus('online');
      setPortsTotal(8);
      setModel(DEFAULT_MODELS.router);
      setDescription('');
    }
  }, [devices.length, editingDevice, open]);

  if (!open) return null;

  const handleTypeChange = (nextType: DeviceType) => {
    setType(nextType);
    if (!editingDevice) {
      setPortsTotal(DEFAULT_PORTS[nextType]);
      setModel(DEFAULT_MODELS[nextType]);
      const prefixMap: Record<DeviceType, string> = {
        router: 'RTR',
        switch: 'SW',
        server: 'SRV',
        access_point: 'AP',
        computer: 'PC',
      };
      const count = devices.filter((d) => d.type === nextType).length + 1;
      setId(`${prefixMap[nextType]}-${String(count).padStart(2, '0')}`);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!id.trim() || !name.trim() || !ip.trim()) {
      setError('Device ID, Name, and IP Address are required.');
      return;
    }
    if (!isValidIPv4(ip)) {
      setError('Enter a valid IPv4 address (e.g. 10.10.0.1).');
      return;
    }

    const res = editingDevice
      ? updateDevice(editingDevice.id, {
          id,
          name,
          type,
          ip,
          department,
          status,
          portsTotal,
          model: model.trim() || DEFAULT_MODELS[type],
          description: description.trim(),
        })
      : addDevice({
          id,
          name,
          type,
          ip,
          department,
          status,
          portsTotal,
          model: model.trim() || DEFAULT_MODELS[type],
          description: description.trim(),
        });

    if (!res.ok) {
      setError(res.error ?? 'Could not save device.');
      return;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#0F2A4A]/45"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="device-drawer-title"
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l-2 border-[#E2E8F0] bg-white"
      >
        <div className="flex items-center justify-between border-b-2 border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Server className="h-5 w-5 text-[#0F766E]" strokeWidth={2} />
            <h2 id="device-drawer-title" className="font-display text-lg font-bold text-[#0F2A4A]">
              {editingDevice ? `Edit ${editingDevice.id}` : 'Add Campus Device'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close device form"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F2A4A]"
          >
            <X className="h-5 w-5" strokeWidth={2} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-y-auto">
          <div className="flex-1 space-y-5 px-6 py-5">
            {error && (
              <div
                role="alert"
                className="rounded-lg border-2 border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-semibold text-[#991B1B]"
              >
                {error}
              </div>
            )}

            {/* Section 1: Identity */}
            <div className="space-y-3.5">
              <div className="text-sm font-bold text-[#0F2A4A]">Device Identity</div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="dev-id" className="block text-sm font-semibold text-[#1E293B]">
                    Device ID *
                  </label>
                  <input
                    id="dev-id"
                    type="text"
                    required
                    value={id}
                    onChange={(e) => setId(e.target.value)}
                    placeholder="RTR-01"
                    className="h-11 w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 font-mono text-base text-[#0F2A4A] focus:border-[#0F2A4A] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="dev-type" className="block text-sm font-semibold text-[#1E293B]">
                    Device Type *
                  </label>
                  <select
                    id="dev-type"
                    value={type}
                    onChange={(e) => handleTypeChange(e.target.value as DeviceType)}
                    className="h-11 w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 text-base text-[#1E293B] focus:border-[#0F2A4A] focus:outline-none"
                  >
                    <option value="router">Router</option>
                    <option value="switch">Switch</option>
                    <option value="server">Server</option>
                    <option value="access_point">Access Point</option>
                    <option value="computer">Computer</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="dev-name" className="block text-sm font-semibold text-[#1E293B]">
                  Device Name *
                </label>
                <input
                  id="dev-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Core Gateway Router"
                  className="h-11 w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 text-base text-[#1E293B] placeholder:text-[#94A3B8] focus:border-[#0F2A4A] focus:outline-none"
                />
              </div>
            </div>

            {/* Section 2: Network Configuration */}
            <div className="space-y-3.5 border-t border-[#E2E8F0] pt-5">
              <div className="text-sm font-bold text-[#0F2A4A]">Network & Location</div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="dev-ip" className="block text-sm font-semibold text-[#1E293B]">
                    IPv4 Address *
                  </label>
                  <input
                    id="dev-ip"
                    type="text"
                    required
                    value={ip}
                    onChange={(e) => setIp(e.target.value)}
                    placeholder="10.0.0.1"
                    className="h-11 w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 font-mono text-base text-[#0F2A4A] focus:border-[#0F2A4A] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="dev-status" className="block text-sm font-semibold text-[#1E293B]">
                    Status
                  </label>
                  <select
                    id="dev-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as DeviceStatus)}
                    className="h-11 w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 text-base text-[#1E293B] focus:border-[#0F2A4A] focus:outline-none"
                  >
                    <option value="online">Online</option>
                    <option value="warning">Warning</option>
                    <option value="offline">Offline</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="dev-dept" className="block text-sm font-semibold text-[#1E293B]">
                  Department
                </label>
                <select
                  id="dev-dept"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value as DepartmentName)}
                  className="h-11 w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 text-base text-[#1E293B] focus:border-[#0F2A4A] focus:outline-none"
                >
                  {DEPARTMENT_ZONES.map((z) => (
                    <option key={z.name} value={z.name}>
                      {z.shortLabel}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Section 3: Hardware Details */}
            <div className="space-y-3.5 border-t border-[#E2E8F0] pt-5">
              <div className="text-sm font-bold text-[#0F2A4A]">Hardware Specs</div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="dev-ports" className="block text-sm font-semibold text-[#1E293B]">
                    Total Ports
                  </label>
                  <input
                    id="dev-ports"
                    type="number"
                    min={1}
                    max={64}
                    value={portsTotal}
                    onChange={(e) => setPortsTotal(Math.max(1, Number(e.target.value) || 1))}
                    className="h-11 w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 font-mono text-base text-[#0F2A4A] focus:border-[#0F2A4A] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="dev-model" className="block text-sm font-semibold text-[#1E293B]">
                    Model
                  </label>
                  <input
                    id="dev-model"
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="h-11 w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 text-base text-[#1E293B] focus:border-[#0F2A4A] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="dev-desc" className="block text-sm font-semibold text-[#1E293B]">
                  Description
                </label>
                <textarea
                  id="dev-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional operational notes..."
                  className="w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] p-3 text-base text-[#1E293B] placeholder:text-[#94A3B8] focus:border-[#0F2A4A] focus:outline-none resize-none"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t-2 border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border-2 border-[#E2E8F0] bg-white px-4 py-2 text-base font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0F2A4A] px-5 py-2 text-base font-bold text-white hover:bg-[#1E3A5F] transition-colors"
            >
              {editingDevice ? 'Save Changes' : 'Add Device'}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
