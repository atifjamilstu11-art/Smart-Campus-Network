import { useMemo, useState } from 'react';
import { ArrowUpRight, Server } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useNetwork } from '../../store/networkStore';
import { useTheme } from '../../store/themeStore';
import { DeviceStatus } from '../../types/network';

interface SliceData {
  key: DeviceStatus;
  name: string;
  value: number;
  pct: number;
  color: string;
  textClass: string;
}

export function DeviceAvailabilityCard() {
  const { devices, openTopologyWithDevice, openTopologyWithStatus } = useNetwork();
  const { isDark } = useTheme();
  const [selectedStatus, setSelectedStatus] = useState<DeviceStatus | null>(null);

  const slices = useMemo<SliceData[]>(() => {
    const total = devices.length || 1;
    const online = devices.filter((d) => d.status === 'online').length;
    const warning = devices.filter((d) => d.status === 'warning').length;
    const offline = devices.filter((d) => d.status === 'offline').length;

    return [
      {
        key: 'online',
        name: 'Online',
        value: online,
        pct: Math.round((online / total) * 1000) / 10,
        color: isDark ? '#60A5FA' : '#0F2A4A',
        textClass: 'text-[#0F2A4A]',
      },
      {
        key: 'warning',
        name: 'Warning',
        value: warning,
        pct: Math.round((warning / total) * 1000) / 10,
        color: isDark ? '#2DD4BF' : '#0F766E',
        textClass: 'text-[#115E59]',
      },
      {
        key: 'offline',
        name: 'Offline',
        value: offline,
        pct: Math.round((offline / total) * 1000) / 10,
        color: isDark ? '#F87171' : '#B91C1C',
        textClass: 'text-[#B91C1C]',
      },
    ];
  }, [devices, isDark]);

  const chartData = slices.filter((s) => s.value > 0);

  const filteredDevices = useMemo(() => {
    if (!selectedStatus) return [];
    return devices.filter((d) => d.status === selectedStatus);
  }, [devices, selectedStatus]);

  return (
    <section className="flex flex-col justify-between rounded-xl border-2 border-[#E2E8F0] bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold text-[#0F2A4A]">
          Device Availability
        </h2>
        <Server className="h-5 w-5 text-[#64748B] shrink-0" strokeWidth={2} />
      </div>

      {/* Doughnut Chart */}
      <div className="relative my-2 h-44 w-full">
        {devices.length === 0 ? (
          <div className="flex h-full w-full items-center justify-center">
            <div className="flex h-36 w-36 flex-col items-center justify-center rounded-full border-[12px] border-[#E2E8F0]">
              <span className="font-mono text-2xl font-bold text-[#0F2A4A] tabular-nums">0</span>
              <span className="text-xs font-medium text-[#64748B]">Nodes</span>
            </div>
          </div>
        ) : (
          <>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={74}
                  paddingAngle={2}
                  stroke={isDark ? '#131C2E' : '#FFFFFF'}
                  strokeWidth={2}
                  onClick={(entry) => {
                    const key = (entry as { key?: DeviceStatus }).key;
                    if (key) {
                      setSelectedStatus((prev) => (prev === key ? null : key));
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.key}
                      fill={entry.color}
                      opacity={selectedStatus && selectedStatus !== entry.key ? 0.3 : 1}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    border: `2px solid ${isDark ? '#334155' : '#E2E8F0'}`,
                    borderRadius: '8px',
                    fontSize: '14px',
                    color: isDark ? '#F1F5F9' : '#0F2A4A',
                    fontWeight: 600,
                  }}
                  itemStyle={{ color: isDark ? '#F1F5F9' : '#0F2A4A' }}
                  formatter={(value, name) => [`${value ?? 0} devices`, String(name ?? '')]}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Center total */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-2xl font-bold text-[#0F2A4A] tabular-nums">
                {devices.length}
              </span>
              <span className="text-xs font-semibold text-[#64748B]">Total Nodes</span>
            </div>
          </>
        )}
      </div>

      {/* Clickable Status Totals */}
      <div className="space-y-1.5 border-t border-[#E2E8F0] pt-3">
        {slices.map((s) => {
          const isSelected = selectedStatus === s.key;
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => setSelectedStatus((prev) => (prev === s.key ? null : s.key))}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm transition-colors ${
                isSelected
                  ? 'bg-[#F1F5F9] text-[#0F2A4A] font-bold'
                  : 'hover:bg-[#F8FAFC] text-[#1E293B] font-medium'
              }`}
            >
              <span className="flex items-center gap-2">
                <span
                  className="h-3 w-3 rounded-sm shrink-0"
                  style={{ backgroundColor: s.color }}
                />
                <span>{s.name}</span>
              </span>
              <span className="font-mono tabular-nums">
                <span className={`font-bold ${s.textClass}`}>{s.value}</span>
                <span className="text-[#64748B]"> · {s.pct.toFixed(1)}%</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Inline Drill-Down Details when a segment is clicked */}
      {selectedStatus && (
        <div className="mt-3 border-t border-[#E2E8F0] pt-3">
          <div className="flex items-center justify-between text-sm">
            <span className="font-bold capitalize text-[#0F2A4A]">
              {selectedStatus} ({filteredDevices.length})
            </span>
            <button
              type="button"
              onClick={() => openTopologyWithStatus(selectedStatus)}
              className="inline-flex items-center gap-1 font-bold text-[#0F766E] hover:underline"
            >
              <span>Filter Map</span>
              <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>
          {filteredDevices.length === 0 ? (
            <p className="mt-1.5 text-sm text-[#64748B]">
              No devices are currently in {selectedStatus} state.
            </p>
          ) : (
            <div className="mt-2 max-h-28 space-y-1.5 overflow-y-auto pr-1">
              {filteredDevices.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => openTopologyWithDevice(d.id)}
                  className="flex w-full items-center justify-between rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-left text-sm hover:border-[#0F2A4A] transition-colors"
                >
                  <span className="truncate font-semibold text-[#0F2A4A]">{d.name}</span>
                  <span className="ml-2 shrink-0 font-mono text-xs text-[#64748B]">
                    {d.ip}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
