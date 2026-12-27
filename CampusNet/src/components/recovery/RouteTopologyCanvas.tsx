import { useMemo } from 'react';
import { useTheme } from '../../store/themeStore';
import { NetworkDevice, NetworkLink } from '../../types/network';
import { computeTopologyViewBox } from '../../utils/faultMeta';
import { DeviceSvgIcon } from '../topology/DeviceSvgIcon';

interface RouteOverlay {
  label: string;
  linkIds: string[];
  nodeIds: string[];
  color: string;
  dashed?: boolean;
  offsetPx?: number;
}

interface RouteTopologyCanvasProps {
  devices: NetworkDevice[];
  links: NetworkLink[];
  sourceId?: string;
  destinationId?: string;
  overlays: RouteOverlay[];
  heightClass?: string;
}

export function RouteTopologyCanvas({
  devices,
  links,
  sourceId,
  destinationId,
  overlays,
  heightClass = 'h-[380px]',
}: RouteTopologyCanvasProps) {
  const { isDark } = useTheme();
  const deviceMap = useMemo(
    () => new Map(devices.map((d) => [d.id, d])),
    [devices]
  );

  // Auto-fit viewBox to the user's placed campus devices with generous margins
  const viewBox = useMemo(
    () =>
      computeTopologyViewBox(devices, {
        emptyViewBox: '0 0 960 520',
        padX: 110,
        padY: 90,
        minWidth: 640,
        minHeight: 360,
      }),
    [devices]
  );

  const highlightedNodeColor = useMemo(() => {
    const map = new Map<string, string>();
    for (const overlay of overlays) {
      for (const nId of overlay.nodeIds) {
        map.set(nId, overlay.color);
      }
    }
    return map;
  }, [overlays]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-lg border-2 border-[#E2E8F0] topology-grid-bg ${heightClass}`}
    >
      <svg
        viewBox={viewBox}
        className="h-full w-full select-none"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Campus network route visualization"
      >
        {/* Base Topology Links */}
        {links.map((link) => {
          const src = deviceMap.get(link.sourceId);
          const dst = deviceMap.get(link.targetId);
          if (!src || !dst) return null;

          const isFailed =
            link.status === 'failed' || src.status === 'offline' || dst.status === 'offline';
          const midX = (src.x + dst.x) / 2;
          const midY = (src.y + dst.y) / 2;

          return (
            <g key={link.id}>
              <line
                x1={src.x}
                y1={src.y}
                x2={dst.x}
                y2={dst.y}
                stroke={isFailed ? (isDark ? '#F87171' : '#B91C1C') : isDark ? '#334155' : '#CBD5E1'}
                strokeWidth={isFailed ? 2.6 : 2.2}
                strokeDasharray={isFailed ? '7 5' : undefined}
              />
              {/* Cost label on every link so weighted cost vs hop count is immediately clear */}
              <g transform={`translate(${midX}, ${midY})`}>
                <rect
                  x="-19"
                  y="-10"
                  width="38"
                  height="20"
                  rx="4"
                  fill={isFailed ? (isDark ? '#3F1D1D' : '#FEF2F2') : isDark ? '#131C2E' : '#FFFFFF'}
                  stroke={isFailed ? (isDark ? '#F87171' : '#FECACA') : isDark ? '#334155' : '#CBD5E1'}
                  strokeWidth="1.5"
                />
                <text
                  textAnchor="middle"
                  dy="3.5"
                  className="font-mono text-[10px] font-bold"
                  fill={isFailed ? (isDark ? '#FCA5A5' : '#B91C1C') : isDark ? '#E2E8F0' : '#0F2A4A'}
                >
                  c:{link.cost}
                </text>
              </g>
            </g>
          );
        })}

        {/* Path Overlays */}
        {overlays.map((overlay, idx) => {
          const offset = overlay.offsetPx ?? 0;
          return (
            <g key={`${overlay.label}-${idx}`}>
              {overlay.linkIds.map((lId) => {
                const link = links.find((l) => l.id === lId);
                if (!link) return null;
                const src = deviceMap.get(link.sourceId);
                const dst = deviceMap.get(link.targetId);
                if (!src || !dst) return null;

                // Perpendicular offset so overlapping dual paths remain both visible
                const dx = dst.x - src.x;
                const dy = dst.y - src.y;
                const len = Math.hypot(dx, dy) || 1;
                const nx = (-dy / len) * offset;
                const ny = (dx / len) * offset;

                return (
                  <line
                    key={`${overlay.label}-${lId}`}
                    x1={src.x + nx}
                    y1={src.y + ny}
                    x2={dst.x + nx}
                    y2={dst.y + ny}
                    stroke={overlay.color}
                    strokeWidth={4}
                    strokeLinecap="round"
                    strokeDasharray={overlay.dashed ? '8 5' : undefined}
                  />
                );
              })}
            </g>
          );
        })}

        {/* Campus Devices */}
        {devices.map((device) => {
          const isSource = device.id === sourceId;
          const isDest = device.id === destinationId;
          const isOffline = device.status === 'offline';
          const isWarning = device.status === 'warning';
          const pathColor = highlightedNodeColor.get(device.id);

          const accentColor = isOffline
            ? isDark ? '#F87171' : '#B91C1C'
            : isWarning
            ? isDark ? '#2DD4BF' : '#0F766E'
            : pathColor ?? (isDark ? '#93C5FD' : '#0F2A4A');

          return (
            <g key={device.id} transform={`translate(${device.x}, ${device.y})`}>
              {/* Outer pulse ring for failed nodes or source/destination endpoints */}
              {isOffline && (
                <circle
                  r="31"
                  fill="rgba(185,28,28,0.12)"
                  stroke={isDark ? '#F87171' : '#B91C1C'}
                  strokeWidth="2"
                  className="fault-ring-animate"
                />
              )}
              {(isSource || isDest) && !isOffline && (
                <circle
                  r="30"
                  fill="none"
                  stroke={isSource ? (isDark ? '#60A5FA' : '#0F2A4A') : isDark ? '#2DD4BF' : '#0F766E'}
                  strokeWidth="2.2"
                  strokeDasharray="4 3"
                />
              )}

              {/* Device container */}
              <circle
                r="23"
                fill={
                  isOffline
                    ? isDark ? '#3F1D1D' : '#FEF2F2'
                    : isWarning
                    ? isDark ? '#113030' : '#F0FDFA'
                    : isDark ? '#131C2E' : '#FFFFFF'
                }
                stroke={
                  isOffline
                    ? isDark ? '#F87171' : '#B91C1C'
                    : isWarning
                    ? isDark ? '#2DD4BF' : '#0F766E'
                    : pathColor ?? (isDark ? '#60A5FA' : '#0F2A4A')
                }
                strokeWidth={pathColor || isOffline || isWarning ? 2.5 : 2}
              />

              <DeviceSvgIcon type={device.type} accentColor={accentColor} />

              {/* Endpoint role tag (SRC / DST) */}
              {(isSource || isDest) && (
                <g transform="translate(0, -35)">
                  <rect
                    x="-21"
                    y="-10"
                    width="42"
                    height="18"
                    rx="4"
                    fill={isSource ? (isDark ? '#1E3A5F' : '#0F2A4A') : '#0F766E'}
                  />
                  <text
                    textAnchor="middle"
                    dy="3"
                    className="font-mono text-[9.5px] font-bold"
                    fill="#FFFFFF"
                  >
                    {isSource ? 'SRC' : 'DST'}
                  </text>
                </g>
              )}

              {/* Device label */}
              <text
                y="38"
                textAnchor="middle"
                className="font-mono text-[10.5px] font-bold"
                fill={isOffline ? (isDark ? '#FCA5A5' : '#B91C1C') : isDark ? '#F1F5F9' : '#0F2A4A'}
              >
                {device.id}
              </text>
              <text
                y="51"
                textAnchor="middle"
                className="text-[9.5px] font-medium"
                fill={isDark ? '#94A3B8' : '#475569'}
              >
                {device.name.length > 18 ? `${device.name.slice(0, 17)}…` : device.name}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Bottom Legend Bar */}
      <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-4 rounded-lg border-2 border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#1E293B]">
        {overlays.map((o) => (
          <div key={o.label} className="flex items-center gap-2">
            <span
              className="inline-block h-1 w-5 rounded-full"
              style={{
                backgroundColor: o.dashed ? 'transparent' : o.color,
                borderTop: o.dashed ? `3px dashed ${o.color}` : undefined,
              }}
            />
            <span>{o.label}</span>
          </div>
        ))}
        <div className="flex items-center gap-2 text-[#B91C1C]">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#B91C1C]" />
          <span>Failed</span>
        </div>
        <div className="flex items-center gap-2 text-[#0F766E]">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#0F766E]" />
          <span>Warning</span>
        </div>
      </div>
    </div>
  );
}
