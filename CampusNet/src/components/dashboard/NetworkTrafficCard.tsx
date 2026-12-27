import { useMemo } from 'react';
import { Activity, ArrowDownLeft, ArrowUpRight, Gauge } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useNetwork } from '../../store/networkStore';
import { useTheme } from '../../store/themeStore';

export function NetworkTrafficCard() {
  const { devices, trafficSeries, openTopologyWithDevice } = useNetwork();
  const { isDark } = useTheme();
  const inColor = isDark ? '#60A5FA' : '#0F2A4A';
  const outColor = isDark ? '#2DD4BF' : '#0F766E';

  const latest = trafficSeries[trafficSeries.length - 1] ?? {
    incomingMbps: 0,
    outgoingMbps: 0,
    utilizationPct: 0,
  };

  const topDevices = useMemo(() => {
    return [...devices]
      .filter((d) => d.status !== 'offline')
      .sort((a, b) => b.trafficInMbps + b.trafficOutMbps - (a.trafficInMbps + a.trafficOutMbps))
      .slice(0, 4);
  }, [devices]);

  return (
    <section className="flex flex-col justify-between rounded-xl border-2 border-[#E2E8F0] bg-white p-5 lg:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-bold text-[#0F2A4A]">
          Network Traffic
        </h2>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <div className="flex items-center gap-1.5">
            <ArrowDownLeft className="h-4 w-4 text-[#0F2A4A]" strokeWidth={2} />
            <span className="text-[#64748B] font-medium">In:</span>
            <span className="font-mono font-bold text-[#0F2A4A] tabular-nums">
              {latest.incomingMbps.toLocaleString()} Mbps
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <ArrowUpRight className="h-4 w-4 text-[#0F766E]" strokeWidth={2} />
            <span className="text-[#64748B] font-medium">Out:</span>
            <span className="font-mono font-bold text-[#0F2A4A] tabular-nums">
              {latest.outgoingMbps.toLocaleString()} Mbps
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Gauge className="h-4 w-4 text-[#0F766E]" strokeWidth={2} />
            <span className="text-[#64748B] font-medium">Load:</span>
            <span className="font-mono font-bold text-[#0F2A4A] tabular-nums">
              {latest.utilizationPct}%
            </span>
          </div>
        </div>
      </div>

      {trafficSeries.length === 0 ? (
        <div className="my-6 flex flex-1 flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#E2E8F0] bg-[#F8FAFC] py-14 text-center">
          <Activity className="h-8 w-8 text-[#94A3B8]" strokeWidth={2} />
          <p className="mt-2.5 text-base font-semibold text-[#64748B]">No traffic data yet</p>
        </div>
      ) : (
        <>
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trafficSeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid stroke={isDark ? '#263449' : '#E2E8F0'} strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke={isDark ? '#94A3B8' : '#64748B'}
                  fontSize={12}
                  tickLine={false}
                  axisLine={{ stroke: isDark ? '#334155' : '#CBD5E1' }}
                />
                <YAxis
                  stroke={isDark ? '#94A3B8' : '#64748B'}
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${(v / 1000).toFixed(1)}G`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    border: `2px solid ${isDark ? '#334155' : '#E2E8F0'}`,
                    borderRadius: '8px',
                    fontSize: '14px',
                    color: isDark ? '#F1F5F9' : '#0F2A4A',
                    fontWeight: 600,
                  }}
                  formatter={(value, name) => [
                    `${Number(value ?? 0).toLocaleString()} Mbps`,
                    name === 'incomingMbps' ? 'Incoming' : 'Outgoing',
                  ]}
                />
                <Line
                  type="monotone"
                  dataKey="incomingMbps"
                  stroke={inColor}
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: inColor, strokeWidth: 0 }}
                  activeDot={{ r: 5.5, fill: inColor }}
                />
                <Line
                  type="monotone"
                  dataKey="outgoingMbps"
                  stroke={outColor}
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: outColor, strokeWidth: 0 }}
                  activeDot={{ r: 5.5, fill: outColor }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {topDevices.length > 0 && (
            <div className="mt-4 border-t border-[#E2E8F0] pt-4">
              <div className="mb-2.5 flex items-center justify-between text-sm font-semibold text-[#64748B]">
                <span>Top Nodes</span>
                <span className="font-mono">In / Out (Mbps)</span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {topDevices.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => openTopologyWithDevice(d.id)}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-left text-sm hover:border-[#0F2A4A] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#0F2A4A] truncate">{d.name}</div>
                      <div className="text-xs font-mono text-[#64748B] truncate">{d.id}</div>
                    </div>
                    <div className="shrink-0 font-mono text-sm font-bold tabular-nums text-right">
                      <span className="text-[#0F2A4A]">{d.trafficInMbps}</span>
                      <span className="text-[#94A3B8]"> / </span>
                      <span className="text-[#0F766E]">{d.trafficOutMbps}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
