import { Activity, Cpu, Link2 } from 'lucide-react';
import { useNetwork } from '../../store/networkStore';
import { useTheme } from '../../store/themeStore';

export function HealthGaugeCard() {
  const { health } = useNetwork();
  const { isDark } = useTheme();

  const radius = 64;
  const strokeWidth = 12;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, health.score));
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  const gaugeColor = isDark
    ? health.level === 'Excellent'
      ? '#60A5FA'
      : health.level === 'Good'
      ? '#34D399'
      : health.level === 'Fair'
      ? '#2DD4BF'
      : health.level === 'Poor'
      ? '#FB7185'
      : health.level === 'Critical'
      ? '#F87171'
      : health.color
    : health.color;

  const bands = [
    { range: '95–100', label: 'Excellent', active: health.level === 'Excellent', color: 'text-[#0F2A4A]' },
    { range: '85–94', label: 'Good', active: health.level === 'Good', color: 'text-[#047857]' },
    { range: '70–84', label: 'Fair', active: health.level === 'Fair', color: 'text-[#115E59]' },
    { range: '50–69', label: 'Poor', active: health.level === 'Poor', color: 'text-[#BE123C]' },
    { range: '<50', label: 'Critical', active: health.level === 'Critical', color: 'text-[#B91C1C]' },
  ];

  return (
    <section className="flex flex-col justify-between rounded-xl border-2 border-[#E2E8F0] bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold text-[#0F2A4A]">
          Network Health
        </h2>
        <Activity className="h-5 w-5 text-[#0F766E] shrink-0" strokeWidth={2} />
      </div>

      {/* Animated Circular Gauge */}
      <div className="my-5 flex flex-col items-center justify-center">
        <div className="relative flex h-44 w-44 items-center justify-center">
          <svg
            viewBox="0 0 160 160"
            className="h-full w-full -rotate-90"
            role="img"
            aria-label={
              health.isEmpty
                ? 'Network health unavailable: no devices configured'
                : `Network health ${health.score} percent, ${health.level}`
            }
          >
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke={isDark ? '#263449' : '#E2E8F0'}
              strokeWidth={strokeWidth}
            />
            {!health.isEmpty && (
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke={gaugeColor}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                style={{
                  transition: 'stroke-dashoffset 650ms cubic-bezier(0.16, 1, 0.3, 1), stroke 300ms ease',
                }}
              />
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-mono text-3xl font-bold tracking-tight text-[#0F2A4A] tabular-nums">
              {health.isEmpty ? '—' : `${health.score.toFixed(1)}%`}
            </span>
            <span className={`mt-1 text-sm font-bold ${health.textColorClass}`}>
              {health.level}
            </span>
          </div>
        </div>
      </div>

      {/* Equal-Weight Formula Breakdown */}
      <div className="grid grid-cols-2 gap-3 border-t border-[#E2E8F0] pt-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-[#64748B]">
            <Cpu className="h-4 w-4 text-[#0F2A4A]" strokeWidth={2} />
            <span>Devices</span>
          </div>
          <span className="font-mono text-sm font-bold text-[#0F2A4A] tabular-nums">
            {health.isEmpty ? '—' : `${health.deviceAvailabilityPct.toFixed(1)}%`}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-[#64748B]">
            <Link2 className="h-4 w-4 text-[#0F2A4A]" strokeWidth={2} />
            <span>Links</span>
          </div>
          <span className="font-mono text-sm font-bold text-[#0F2A4A] tabular-nums">
            {health.isEmpty ? '—' : `${health.connectionAvailabilityPct.toFixed(1)}%`}
          </span>
        </div>
      </div>

      {/* 5-level scale reference */}
      <div className="mt-3.5 flex items-center justify-between gap-1 border-t border-[#E2E8F0] pt-3 text-xs">
        {bands.map((b) => (
          <div
            key={b.label}
            className={`text-center leading-tight ${
              b.active ? `${b.color} font-bold` : 'text-[#64748B]'
            }`}
          >
            <div>{b.label}</div>
            <div className="font-mono text-[11px] tabular-nums">{b.range}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
