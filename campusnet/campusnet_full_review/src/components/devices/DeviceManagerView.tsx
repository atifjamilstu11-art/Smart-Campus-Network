import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Edit3,
  Eye,
  MapPin,
  PencilRuler,
  Plus,
  Server,
  XCircle,
} from 'lucide-react';
import { DEPARTMENT_ZONES } from '../../data/campusSeed';
import { useNetwork } from '../../store/networkStore';
import {
  DepartmentName,
  DeviceStatus,
  DeviceType,
  NetworkDevice,
} from '../../types/network';
import { DeviceDetailsModal } from '../topology/DeviceDetailsModal';
import { DeviceFormDrawer } from './DeviceFormDrawer';

type SortKey = 'id' | 'name' | 'type' | 'status' | 'connections' | 'createdAt';

const TYPE_LABEL: Record<DeviceType, string> = {
  router: 'Router',
  switch: 'Switch',
  server: 'Server',
  access_point: 'Access Point',
  computer: 'Computer',
};

const PAGE_SIZE = 10;

export function DeviceManagerView() {
  const {
    devices,
    links,
    permissions,
    openTopologyWithDevice,
    setActiveModule,
  } = useNetwork();

  const [typeFilter, setTypeFilter] = useState<DeviceType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<DeviceStatus | 'all'>('all');
  const [deptFilter, setDeptFilter] = useState<DepartmentName | 'all'>('all');
  const [sortKey, setSortKey] = useState<SortKey>('createdAt');
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState<NetworkDevice | null>(null);
  const [inspectDeviceId, setInspectDeviceId] = useState<string | null>(null);

  const connectionCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of links) {
      map.set(l.sourceId, (map.get(l.sourceId) ?? 0) + 1);
      map.set(l.targetId, (map.get(l.targetId) ?? 0) + 1);
    }
    return map;
  }, [links]);

  const filteredDevices = useMemo(() => {
    const list = devices.filter((d) => {
      if (typeFilter !== 'all' && d.type !== typeFilter) return false;
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (deptFilter !== 'all' && d.department !== deptFilter) return false;
      return true;
    });

    const sorted = [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'connections') {
        cmp = (connectionCountMap.get(a.id) ?? 0) - (connectionCountMap.get(b.id) ?? 0);
      } else if (sortKey === 'createdAt') {
        cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      } else {
        cmp = a[sortKey].localeCompare(b[sortKey]);
      }
      return sortAsc ? cmp : -cmp;
    });

    return sorted;
  }, [connectionCountMap, deptFilter, devices, sortAsc, sortKey, statusFilter, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredDevices.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedDevices = filteredDevices.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const inspectDevice = useMemo(
    () => (inspectDeviceId ? devices.find((d) => d.id === inspectDeviceId) ?? null : null),
    [devices, inspectDeviceId]
  );

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((v) => !v);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const onlineCount = devices.filter((d) => d.status === 'online').length;
  const warningCount = devices.filter((d) => d.status === 'warning').length;
  const offlineCount = devices.filter((d) => d.status === 'offline').length;

  return (
    <div className="space-y-5">
      {/* Top Action & Filter Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#E2E8F0] bg-white p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter devices by type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as DeviceType | 'all');
              setPage(1);
            }}
            className="h-10 rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm font-semibold text-[#1E293B] focus:border-[#0F2A4A] focus:outline-none cursor-pointer"
          >
            <option value="all">All Types</option>
            <option value="router">Routers</option>
            <option value="switch">Switches</option>
            <option value="server">Servers</option>
            <option value="access_point">Access Points</option>
            <option value="computer">Computers</option>
          </select>

          <select
            aria-label="Filter devices by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as DeviceStatus | 'all');
              setPage(1);
            }}
            className="h-10 rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm font-semibold text-[#1E293B] focus:border-[#0F2A4A] focus:outline-none cursor-pointer"
          >
            <option value="all">All Statuses</option>
            <option value="online">Online</option>
            <option value="warning">Warning</option>
            <option value="offline">Offline</option>
          </select>

          <select
            aria-label="Filter devices by department"
            value={deptFilter}
            onChange={(e) => {
              setDeptFilter(e.target.value as DepartmentName | 'all');
              setPage(1);
            }}
            className="h-10 rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm font-semibold text-[#1E293B] focus:border-[#0F2A4A] focus:outline-none cursor-pointer"
          >
            <option value="all">All Departments</option>
            {DEPARTMENT_ZONES.map((z) => (
              <option key={z.name} value={z.name}>
                {z.shortLabel}
              </option>
            ))}
          </select>

          <div className="hidden md:flex items-center gap-2 pl-2 text-sm text-[#64748B] tabular-nums">
            <span className="font-semibold text-[#0F2A4A]">{devices.length} total</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#047857] font-semibold">{onlineCount} online</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#115E59] font-semibold">{warningCount} warning</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#B91C1C] font-semibold">{offlineCount} offline</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setActiveModule('designer')}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border-2 border-[#E2E8F0] bg-white px-3.5 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] transition-colors whitespace-nowrap"
          >
            <PencilRuler className="h-4 w-4 text-[#64748B]" strokeWidth={2} />
            <span>Open Designer</span>
          </button>
          {permissions.canEditTopology && (
            <button
              type="button"
              onClick={() => {
                setEditingDevice(null);
                setDrawerOpen(true);
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#0F2A4A] px-4 text-sm font-bold text-white hover:bg-[#1E3A5F] transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4 text-[#14B8A6]" strokeWidth={2} />
              <span>Add Device</span>
            </button>
          )}
        </div>
      </section>

      {/* Inventory Table */}
      <section className="overflow-hidden rounded-xl border-2 border-[#E2E8F0] bg-white">
        {devices.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#E2E8F0] bg-[#F8FAFC] text-[#0F2A4A]">
              <Server className="h-7 w-7" strokeWidth={2} />
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-[#0F2A4A]">
              No Devices in Inventory
            </h2>
            <p className="mt-1 max-w-sm text-base text-[#64748B]">
              Add devices here or place them directly on the Network Designer canvas.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {permissions.canEditTopology && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingDevice(null);
                    setDrawerOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2A4A] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#1E3A5F] transition-colors"
                >
                  <Plus className="h-4 w-4 text-[#14B8A6]" strokeWidth={2} />
                  <span>Add First Device</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveModule('designer')}
                className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] transition-colors"
              >
                <PencilRuler className="h-4 w-4" strokeWidth={2} />
                <span>Network Designer</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-base">
                <thead>
                  <tr className="border-b-2 border-[#E2E8F0] bg-[#F8FAFC] text-sm font-bold text-[#0F2A4A]">
                    <th className="px-4 py-3.5">
                      <button type="button" onClick={() => handleSort('id')} className="inline-flex items-center gap-1 hover:text-[#0F766E]">
                        Device ID
                        <ArrowUpDown className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={2} />
                      </button>
                    </th>
                    <th className="px-4 py-3.5">
                      <button type="button" onClick={() => handleSort('name')} className="inline-flex items-center gap-1 hover:text-[#0F766E]">
                        Name
                        <ArrowUpDown className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={2} />
                      </button>
                    </th>
                    <th className="px-4 py-3.5">
                      <button type="button" onClick={() => handleSort('type')} className="inline-flex items-center gap-1 hover:text-[#0F766E]">
                        Type
                        <ArrowUpDown className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={2} />
                      </button>
                    </th>
                    <th className="px-4 py-3.5">IP Address</th>
                    <th className="px-4 py-3.5">Department</th>
                    <th className="px-4 py-3.5">
                      <button type="button" onClick={() => handleSort('status')} className="inline-flex items-center gap-1 hover:text-[#0F766E]">
                        Status
                        <ArrowUpDown className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={2} />
                      </button>
                    </th>
                    <th className="px-4 py-3.5 text-right">
                      <button type="button" onClick={() => handleSort('connections')} className="inline-flex items-center gap-1 hover:text-[#0F766E]">
                        Links
                        <ArrowUpDown className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={2} />
                      </button>
                    </th>
                    <th className="px-4 py-3.5">
                      <button type="button" onClick={() => handleSort('createdAt')} className="inline-flex items-center gap-1 hover:text-[#0F766E]">
                        Date Added
                        <ArrowUpDown className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={2} />
                      </button>
                    </th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-sm">
                  {paginatedDevices.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-10 text-center text-base text-[#64748B]">
                        No devices match the active filters.
                      </td>
                    </tr>
                  ) : (
                    paginatedDevices.map((device) => {
                      const connCount = connectionCountMap.get(device.id) ?? 0;
                      return (
                        <tr key={device.id} className="hover:bg-[#F8FAFC] transition-colors">
                          <td className="px-4 py-3.5 font-mono font-bold text-[#0F2A4A] whitespace-nowrap">
                            {device.id}
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-[#1E293B]">
                            <button
                              type="button"
                              onClick={() => setInspectDeviceId(device.id)}
                              className="hover:text-[#0F766E] hover:underline text-left"
                            >
                              {device.name}
                            </button>
                          </td>
                          <td className="px-4 py-3.5 text-[#1E293B] whitespace-nowrap">
                            {TYPE_LABEL[device.type]}
                          </td>
                          <td className="px-4 py-3.5 font-mono font-medium text-[#1E293B] tabular-nums whitespace-nowrap">
                            {device.ip}
                          </td>
                          <td className="px-4 py-3.5 text-[#64748B] font-medium whitespace-nowrap">
                            {device.department}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 font-bold capitalize ${
                                device.status === 'online'
                                  ? 'text-[#047857]'
                                  : device.status === 'warning'
                                  ? 'text-[#115E59]'
                                  : 'text-[#B91C1C]'
                              }`}
                            >
                              {device.status === 'online' ? (
                                <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
                              ) : device.status === 'warning' ? (
                                <AlertTriangle className="h-4 w-4" strokeWidth={2} />
                              ) : (
                                <XCircle className="h-4 w-4" strokeWidth={2} />
                              )}
                              {device.status}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono font-bold text-[#0F2A4A] tabular-nums">
                            {connCount}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-[#64748B] tabular-nums whitespace-nowrap">
                            {new Date(device.createdAt).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setInspectDeviceId(device.id)}
                                title="Inspect device"
                                aria-label={`Inspect ${device.name}`}
                                className="flex h-8 w-8 items-center justify-center rounded-md text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F2A4A]"
                              >
                                <Eye className="h-4 w-4" strokeWidth={2} />
                              </button>
                              <button
                                type="button"
                                onClick={() => openTopologyWithDevice(device.id)}
                                title="Locate on Campus Map"
                                aria-label={`Locate ${device.name} on map`}
                                className="flex h-8 w-8 items-center justify-center rounded-md text-[#64748B] hover:bg-[#F0FDFA] hover:text-[#0F766E]"
                              >
                                <MapPin className="h-4 w-4" strokeWidth={2} />
                              </button>
                              {permissions.canEditTopology && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingDevice(device);
                                    setDrawerOpen(true);
                                  }}
                                  title="Edit device"
                                  aria-label={`Edit ${device.name}`}
                                  className="flex h-8 w-8 items-center justify-center rounded-md text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F2A4A]"
                                >
                                  <Edit3 className="h-4 w-4" strokeWidth={2} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            {filteredDevices.length > PAGE_SIZE && (
              <div className="flex items-center justify-between border-t-2 border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-sm text-[#64748B]">
                <span className="tabular-nums font-medium">
                  Showing {(safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, filteredDevices.length)} of{' '}
                  {filteredDevices.length}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-md border-2 border-[#E2E8F0] bg-white px-3 py-1.5 font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="font-mono font-bold text-[#0F2A4A] tabular-nums">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="rounded-md border-2 border-[#E2E8F0] bg-white px-3 py-1.5 font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      <DeviceFormDrawer
        open={drawerOpen}
        editingDevice={editingDevice}
        onClose={() => {
          setDrawerOpen(false);
          setEditingDevice(null);
        }}
      />

      <DeviceDetailsModal
        device={inspectDevice}
        onClose={() => setInspectDeviceId(null)}
        onSelectDevice={(id) => setInspectDeviceId(id)}
      />
    </div>
  );
}
