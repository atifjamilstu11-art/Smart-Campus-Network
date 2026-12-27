import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  LayoutGrid,
  Maximize2,
  Network,
  PencilRuler,
  RotateCcw,
  Route,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { DEPARTMENT_ZONES } from '../../data/campusSeed';
import { useNetwork } from '../../store/networkStore';
import { useTheme } from '../../store/themeStore';
import {
  DepartmentName,
  DeviceStatus,
  DeviceType,
  NetworkLink,
} from '../../types/network';
import { DeviceDetailsModal } from './DeviceDetailsModal';
import { DeviceSvgIcon } from './DeviceSvgIcon';

const CANVAS_WIDTH = 1260;
const CANVAS_HEIGHT = 740;

const DEVICE_TYPE_OPTIONS: { id: DeviceType | 'all'; label: string }[] = [
  { id: 'all', label: 'All Types' },
  { id: 'router', label: 'Routers' },
  { id: 'switch', label: 'Switches' },
  { id: 'server', label: 'Servers' },
  { id: 'access_point', label: 'Access Points' },
  { id: 'computer', label: 'Computers' },
];

const STATUS_OPTIONS: { id: DeviceStatus | 'all'; label: string }[] = [
  { id: 'all', label: 'All Statuses' },
  { id: 'online', label: 'Online' },
  { id: 'warning', label: 'Warning' },
  { id: 'offline', label: 'Offline / Failed' },
];

interface NetworkTopologyViewProps {
  onRequestReset: () => void;
}

export function NetworkTopologyView({ onRequestReset }: NetworkTopologyViewProps) {
  const {
    devices,
    links,
    faults,
    permissions,
    setActiveModule,
    focusedDeviceId,
    setFocusedDeviceId,
    topologyStatusFilter,
    setTopologyStatusFilter,
    simulateRandomFault,
    triggerLinkFault,
    restoreLink,
    activeRouteAnalysis,
    arrangeByDepartment,
  } = useNetwork();
  const { isDark } = useTheme();

  // Combined filters
  const [typeFilter, setTypeFilter] = useState<DeviceType | 'all'>('all');
  const [departmentFilter, setDepartmentFilter] = useState<DepartmentName | 'all'>('all');

  // Path highlighting toggle (original red, alternative green)
  const [highlightPaths, setHighlightPaths] = useState(true);
  const [routeAlgo, setRouteAlgo] = useState<'dijkstra' | 'bfs'>('dijkstra');

  // Pan & Zoom state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panOrigin = useRef({ x: 0, y: 0, startPanX: 0, startPanY: 0, scale: 1 });
  const viewportRef = useRef<HTMLDivElement>(null);

  // Interactive selections & hover tooltips
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(null);
  const [hoveredLink, setHoveredLink] = useState<{
    link: NetworkLink;
    x: number;
    y: number;
  } | null>(null);

  // Sync external focus (e.g., from Dashboard search or Alert Center "Inspect on Map")
  useEffect(() => {
    if (focusedDeviceId) {
      setSelectedDeviceId(focusedDeviceId);
      setFocusedDeviceId(null);
    }
  }, [focusedDeviceId, setFocusedDeviceId]);

  // Lookup map so links and modals can find any device by ID in O(1) time.
  const deviceMap = useMemo(() => {
    const map = new Map<string, (typeof devices)[number]>();
    for (const d of devices) map.set(d.id, d);
    return map;
  }, [devices]);

  // Precompute visible department zones and node/offline counts in a single pass.
  const visibleZones = useMemo(() => {
    const counts = new Map<string, { total: number; failed: number }>();
    for (const d of devices) {
      const entry = counts.get(d.department) ?? { total: 0, failed: 0 };
      entry.total += 1;
      if (d.status === 'offline') entry.failed += 1;
      counts.set(d.department, entry);
    }

    return DEPARTMENT_ZONES.flatMap((zone) => {
      const stats = counts.get(zone.name);
      if (!stats) return [];
      return [{ zone, deviceCount: stats.total, failedCount: stats.failed }];
    });
  }, [devices]);

  const selectedDevice = useMemo(
    () => (selectedDeviceId ? deviceMap.get(selectedDeviceId) ?? null : null),
    [deviceMap, selectedDeviceId]
  );

  const selectedLink = useMemo(
    () => (selectedLinkId ? links.find((l) => l.id === selectedLinkId) ?? null : null),
    [links, selectedLinkId]
  );

  // Determine which devices match active filters
  const matchingDeviceIds = useMemo(() => {
    const matched = new Set<string>();
    for (const d of devices) {
      if (typeFilter !== 'all' && d.type !== typeFilter) continue;
      if (topologyStatusFilter !== 'all' && d.status !== topologyStatusFilter) continue;
      if (departmentFilter !== 'all' && d.department !== departmentFilter) continue;
      matched.add(d.id);
    }
    return matched;
  }, [departmentFilter, devices, topologyStatusFilter, typeFilter]);

  const hasActiveFilter =
    typeFilter !== 'all' ||
    topologyStatusFilter !== 'all' ||
    departmentFilter !== 'all';

  // Active alternative route overlay sets
  const chosenAltPath = useMemo(() => {
    if (!activeRouteAnalysis) return null;
    return routeAlgo === 'dijkstra'
      ? activeRouteAnalysis.alternativeDijkstra
      : activeRouteAnalysis.alternativeBfs;
  }, [activeRouteAnalysis, routeAlgo]);

  const originalPathLinkIds = useMemo(() => {
    if (!highlightPaths || !activeRouteAnalysis) return new Set<string>();
    return new Set(activeRouteAnalysis.originalPath.linkIds);
  }, [activeRouteAnalysis, highlightPaths]);

  const altPathLinkIds = useMemo(() => {
    if (!highlightPaths || !chosenAltPath || !chosenAltPath.found) return new Set<string>();
    return new Set(chosenAltPath.linkIds);
  }, [chosenAltPath, highlightPaths]);

  const altPathNodeIds = useMemo(() => {
    if (!highlightPaths || !chosenAltPath || !chosenAltPath.found) return new Set<string>();
    return new Set(chosenAltPath.nodeIds);
  }, [chosenAltPath, highlightPaths]);

  const activeFaults = useMemo(() => faults.filter((f) => f.status === 'active'), [faults]);

  // Zoom / Pan handlers
  const handleZoomIn = () => setZoom((z) => Math.min(1.85, Number((z + 0.15).toFixed(2))));
  const handleZoomOut = () => setZoom((z) => Math.max(0.55, Number((z - 0.15).toFixed(2))));
  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    // Ignore drag start on interactive SVG nodes/links
    if ((e.target as HTMLElement).closest('[data-interactive="true"]')) return;
    const rect = viewportRef.current?.getBoundingClientRect();
    const scale = rect
      ? Math.min(rect.width / CANVAS_WIDTH, rect.height / CANVAS_HEIGHT) || 1
      : 1;
    setIsPanning(true);
    panOrigin.current = {
      x: e.clientX,
      y: e.clientY,
      startPanX: pan.x,
      startPanY: pan.y,
      scale,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isPanning) {
      const { x, y, startPanX, startPanY, scale } = panOrigin.current;
      setPan({
        x: startPanX + (e.clientX - x) / scale,
        y: startPanY + (e.clientY - y) / scale,
      });
    }
  };

  const handleMouseUp = () => setIsPanning(false);

  const clearAllFilters = () => {
    setTypeFilter('all');
    setTopologyStatusFilter('all');
    setDepartmentFilter('all');
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Grouped Topology Toolbar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#E2E8F0] bg-white p-4">
        {/* Group 1: Combined Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by device type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as DeviceType | 'all')}
            className="h-10 rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm font-semibold text-[#1E293B] focus:border-[#0F2A4A] focus:outline-none cursor-pointer"
          >
            {DEVICE_TYPE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id} className="bg-white">
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by device status"
            value={topologyStatusFilter}
            onChange={(e) => setTopologyStatusFilter(e.target.value as DeviceStatus | 'all')}
            className="h-10 rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm font-semibold text-[#1E293B] focus:border-[#0F2A4A] focus:outline-none cursor-pointer"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id} className="bg-white">
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by department"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value as DepartmentName | 'all')}
            className="h-10 rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm font-semibold text-[#1E293B] focus:border-[#0F2A4A] focus:outline-none cursor-pointer"
          >
            <option value="all" className="bg-white">
              All Departments
            </option>
            {DEPARTMENT_ZONES.map((z) => (
              <option key={z.name} value={z.name} className="bg-white">
                {z.shortLabel}
              </option>
            ))}
          </select>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="h-10 rounded-lg border-2 border-[#E2E8F0] bg-white px-3 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] transition-colors"
            >
              Clear ({matchingDeviceIds.size}/{devices.length})
            </button>
          )}
        </div>

        {/* Group 2: Zoom & Pan Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
            <button
              type="button"
              onClick={handleZoomOut}
              aria-label="Zoom out"
              className="flex h-8 w-8 items-center justify-center rounded-md text-[#0F2A4A] hover:bg-[#E2E8F0] transition-colors"
            >
              <ZoomOut className="h-4 w-4" strokeWidth={2} />
            </button>
            <span className="w-12 text-center font-mono text-xs font-bold tabular-nums text-[#0F2A4A]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={handleZoomIn}
              aria-label="Zoom in"
              className="flex h-8 w-8 items-center justify-center rounded-md text-[#0F2A4A] hover:bg-[#E2E8F0] transition-colors"
            >
              <ZoomIn className="h-4 w-4" strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              title="Reset zoom & pan"
              aria-label="Fit canvas to screen"
              className="flex h-8 w-8 items-center justify-center rounded-md text-[#0F2A4A] hover:bg-[#E2E8F0] transition-colors border-l border-[#E2E8F0]"
            >
              <Maximize2 className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>

          {devices.length > 0 && permissions.canEditTopology && (
            <button
              type="button"
              onClick={() => {
                arrangeByDepartment();
                handleResetView();
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border-2 border-[#E2E8F0] bg-white px-3 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] transition-colors whitespace-nowrap"
            >
              <LayoutGrid className="h-4 w-4 text-[#64748B]" strokeWidth={2} />
              <span>Arrange</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setHighlightPaths((v) => !v)}
            className={`inline-flex h-10 items-center gap-1.5 rounded-lg border-2 px-3 text-sm font-semibold transition-colors whitespace-nowrap ${
              highlightPaths
                ? 'border-[#0F2A4A] bg-[#0F2A4A] text-white'
                : 'border-[#E2E8F0] bg-white text-[#0F2A4A] hover:border-[#0F2A4A]'
            }`}
          >
            <Route className={`h-4 w-4 ${highlightPaths ? 'text-[#14B8A6]' : 'text-[#64748B]'}`} strokeWidth={2} />
            <span>Alt Paths</span>
          </button>

          {permissions.canSimulateFault && (
            <button
              type="button"
              onClick={simulateRandomFault}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 text-sm font-bold text-white hover:bg-[#115E59] transition-colors whitespace-nowrap"
            >
              <Zap className="h-4 w-4" strokeWidth={2} />
              <span>Simulate Fault</span>
            </button>
          )}

          {permissions.canResetSimulation && (
            <button
              type="button"
              onClick={onRequestReset}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border-2 border-[#E2E8F0] bg-white px-3 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4 text-[#64748B]" strokeWidth={2} />
              <span>Reset</span>
            </button>
          )}
        </div>
      </section>

      {/* Active Fault Message Banner */}
      {activeFaults.length > 0 && (() => {
        const bannerFault =
          (activeRouteAnalysis
            ? activeFaults.find((f) => f.id === activeRouteAnalysis.faultId)
            : null) ?? activeFaults[0];
        const hasAltRoute = Boolean(activeRouteAnalysis && highlightPaths);

        return (
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm">
            <div className="flex flex-wrap items-center gap-3 min-w-0">
              <div className="flex items-center gap-1.5 font-bold text-[#B91C1C] shrink-0">
                <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={2} />
                <span>Incident {bannerFault.id}</span>
              </div>
              <span className="text-[#FECACA]" aria-hidden="true">|</span>
              {hasAltRoute && activeRouteAnalysis ? (
                chosenAltPath?.found ? (
                  <div className="flex flex-wrap items-center gap-2 text-[#1E293B]">
                    <span className="font-bold text-[#0F2A4A]">
                      Alternative {routeAlgo === 'dijkstra' ? 'Dijkstra' : 'BFS'} Route:
                    </span>
                    <span className="font-mono font-bold text-[#0F2A4A]">
                      {chosenAltPath.nodeIds.join(' → ')}
                    </span>
                    <span className="text-[#64748B] font-mono tabular-nums">
                      (Cost {chosenAltPath.totalCost} · {chosenAltPath.hops} hops · {chosenAltPath.executionTimeMs} ms)
                    </span>
                  </div>
                ) : (
                  <span className="font-bold text-[#B91C1C]">
                    No alternative path between {activeRouteAnalysis.sourceId} and{' '}
                    {activeRouteAnalysis.targetId}.
                  </span>
                )
              ) : (
                <div className="flex flex-wrap items-center gap-2 text-[#1E293B]">
                  <span className="font-bold text-[#0F2A4A]">
                    {bannerFault.affectedComponentName} ({bannerFault.affectedComponentId})
                  </span>
                  <span className="text-[#475569]">{bannerFault.description}</span>
                </div>
              )}
            </div>

            {hasAltRoute && (
              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center rounded-md border border-[#E2E8F0] bg-white p-0.5">
                  {(['dijkstra', 'bfs'] as const).map((alg) => (
                    <button
                      key={alg}
                      type="button"
                      onClick={() => setRouteAlgo(alg)}
                      className={`rounded px-3 py-1 text-xs font-bold transition-colors uppercase ${
                        routeAlgo === alg
                          ? 'bg-[#0F2A4A] text-white'
                          : 'text-[#64748B] hover:text-[#0F2A4A]'
                      }`}
                    >
                      {alg}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        );
      })()}

      {/* Interactive Flat Light Grid Campus Network Map Canvas */}
      <section
        className={`relative overflow-hidden rounded-xl border-2 border-[#E2E8F0] ${
          devices.length === 0 ? 'topology-grid-bg' : 'bg-[#F8FAFC]'
        }`}
      >
        {devices.length === 0 ? (
          <div className="flex h-[610px] w-full flex-col items-center justify-center px-6 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#E2E8F0] bg-white text-[#0F2A4A]">
              <Network className="h-8 w-8" strokeWidth={2} />
            </div>
            <h2 className="mt-4 font-display text-xl font-bold text-[#0F2A4A]">
              Empty Campus Canvas
            </h2>
            <p className="mt-1.5 max-w-sm text-base text-[#64748B]">
              No devices or links have been added yet. Build your custom campus topology in Network Designer.
            </p>
            <button
              type="button"
              onClick={() => setActiveModule('designer')}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#0F2A4A] px-5 py-2.5 text-base font-bold text-white hover:bg-[#1E3A5F] transition-colors"
            >
              <PencilRuler className="h-4 w-4 text-[#14B8A6]" strokeWidth={2} />
              <span>Open Network Designer</span>
            </button>
          </div>
        ) : (
        <div
          ref={viewportRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={() => {
            handleMouseUp();
            setHoveredLink(null);
          }}
          className={`relative h-[610px] w-full overflow-hidden select-none ${
            isPanning ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <svg
            viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
            className="h-full w-full"
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              <pattern
                id="topology-world-grid"
                width={28}
                height={28}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 28 0 L 0 0 0 28"
                  fill="none"
                  stroke={isDark ? '#1E293B' : '#E2E8F0'}
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                />
              </pattern>
            </defs>

            {/* Full-viewport background fill matching grid base */}
            <rect
              x={-6000}
              y={-6000}
              width={14000}
              height={14000}
              fill={isDark ? '#0F172A' : '#F8FAFC'}
            />

            {/* Pan + Zoom transform group (grid moves locked with the network) */}
            <g
              transform={`translate(${pan.x + (CANVAS_WIDTH * (1 - zoom)) / 2}, ${
                pan.y + (CANVAS_HEIGHT * (1 - zoom)) / 2
              }) scale(${zoom})`}
            >
              {/* Moving grid plane anchored to network coordinates */}
              <rect
                x={-6000}
                y={-6000}
                width={14000}
                height={14000}
                fill="url(#topology-world-grid)"
                className="pointer-events-none"
              />
              {/* 1. Department Zone Enclosures */}
              {visibleZones.map(({ zone, deviceCount, failedCount: zoneFailed }) => {
                const dimmed = departmentFilter !== 'all' && departmentFilter !== zone.name;
                return (
                  <g key={zone.name} opacity={dimmed ? 0.25 : 1}>
                    <rect
                      x={zone.x}
                      y={zone.y}
                      width={zone.width}
                      height={zone.height}
                      rx={14}
                      fill={
                        zone.name === 'Core Data Center'
                          ? isDark ? 'rgba(59, 130, 246, 0.10)' : 'rgba(15, 42, 74, 0.06)'
                          : isDark ? 'rgba(19, 28, 46, 0.85)' : 'rgba(255, 255, 255, 0.85)'
                      }
                      stroke={
                        zoneFailed > 0
                          ? isDark ? '#F87171' : '#DC2626'
                          : zone.name === 'Core Data Center'
                          ? isDark ? '#60A5FA' : '#0F2A4A'
                          : isDark ? '#334155' : '#CBD5E1'
                      }
                      strokeWidth={zone.name === 'Core Data Center' || zoneFailed > 0 ? 2 : 1.5}
                    />
                    <text
                      x={zone.x + 14}
                      y={zone.y + 23}
                      fill={zoneFailed > 0 ? (isDark ? '#FCA5A5' : '#B91C1C') : isDark ? '#F1F5F9' : '#0F2A4A'}
                      fontSize="13"
                      fontWeight="700"
                      fontFamily="Plus Jakarta Sans, Inter, sans-serif"
                    >
                      {zone.shortLabel}
                    </text>
                    <text
                      x={zone.x + zone.width - 14}
                      y={zone.y + 23}
                      textAnchor="end"
                      fill={zoneFailed > 0 ? (isDark ? '#FCA5A5' : '#B91C1C') : isDark ? '#94A3B8' : '#64748B'}
                      fontSize="11"
                      fontWeight="600"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {zone.buildingCode} · {deviceCount} nodes
                    </text>
                  </g>
                );
              })}

              {/* 2. Straight Solid Connection Lines */}
              {links.map((link) => {
                const src = deviceMap.get(link.sourceId);
                const dst = deviceMap.get(link.targetId);
                if (!src || !dst) return null;

                const isHovered = hoveredLink?.link.id === link.id;
                const isSelected = selectedLinkId === link.id;
                const isFailed = link.status === 'failed';
                const isDegraded = link.status === 'degraded';
                const isAlt = altPathLinkIds.has(link.id) && !isFailed;
                const isOrigAffected = originalPathLinkIds.has(link.id) && isFailed;

                const endpointsVisible =
                  !hasActiveFilter ||
                  matchingDeviceIds.has(src.id) ||
                  matchingDeviceIds.has(dst.id);

                let strokeColor = isDark ? '#475569' : '#64748B';
                let strokeWidth = link.linkType === 'uplink' ? 2.8 : 2.1;

                if (isAlt) {
                  strokeColor = isDark ? '#34D399' : '#047857';
                  strokeWidth = 4;
                } else if (isFailed || isOrigAffected) {
                  strokeColor = isDark ? '#F87171' : '#B91C1C';
                  strokeWidth = 3.2;
                } else if (isDegraded) {
                  strokeColor = isDark ? '#2DD4BF' : '#0F766E';
                  strokeWidth = 2.8;
                } else if (link.linkType === 'uplink') {
                  strokeColor = isDark ? '#60A5FA' : '#0F2A4A';
                }

                if (isHovered || isSelected) {
                  strokeWidth += 1.4;
                }

                const midX = (src.x + dst.x) / 2;
                const midY = (src.y + dst.y) / 2;

                return (
                  <g
                    key={link.id}
                    data-interactive="true"
                    opacity={endpointsVisible ? 1 : 0.16}
                    className="cursor-pointer"
                    onMouseEnter={(e) => {
                      const rect = viewportRef.current?.getBoundingClientRect();
                      if (rect) {
                        setHoveredLink({
                          link,
                          x: e.clientX - rect.left,
                          y: e.clientY - rect.top,
                        });
                      }
                    }}
                    onMouseMove={(e) => {
                      const rect = viewportRef.current?.getBoundingClientRect();
                      if (rect) {
                        setHoveredLink({
                          link,
                          x: e.clientX - rect.left,
                          y: e.clientY - rect.top,
                        });
                      }
                    }}
                    onMouseLeave={() => setHoveredLink(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedLinkId((prev) => (prev === link.id ? null : link.id));
                    }}
                  >
                    <line
                      x1={src.x}
                      y1={src.y}
                      x2={dst.x}
                      y2={dst.y}
                      stroke="transparent"
                      strokeWidth={14}
                    />

                    {(isAlt || isFailed) && (
                      <line
                        x1={src.x}
                        y1={src.y}
                        x2={dst.x}
                        y2={dst.y}
                        stroke={isAlt ? '#047857' : '#B91C1C'}
                        strokeOpacity={0.2}
                        strokeWidth={strokeWidth + 6}
                        strokeLinecap="round"
                      />
                    )}

                    <line
                      x1={src.x}
                      y1={src.y}
                      x2={dst.x}
                      y2={dst.y}
                      stroke={strokeColor}
                      strokeWidth={strokeWidth}
                      strokeLinecap="round"
                      strokeDasharray={isFailed ? '7 5' : undefined}
                    />

                    {isFailed && (
                      <g transform={`translate(${midX}, ${midY})`}>
                        <circle r="10" fill="#FEF2F2" stroke="#B91C1C" strokeWidth="2" />
                        <path
                          d="M-3.5 -3.5 L3.5 3.5 M3.5 -3.5 L-3.5 3.5"
                          stroke="#B91C1C"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </g>
                    )}

                    {isAlt && (
                      <g transform={`translate(${midX}, ${midY})`}>
                        <rect
                          x="-22"
                          y="-10"
                          width="44"
                          height="20"
                          rx="4"
                          fill="#ECFDF5"
                          stroke="#047857"
                          strokeWidth="1.8"
                        />
                        <text
                          x="0"
                          y="4"
                          textAnchor="middle"
                          fill="#065F46"
                          fontSize="10.5"
                          fontWeight="700"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          C:{link.cost}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* 3. Crisp Campus Network Device Nodes */}
              {devices.map((device) => {
                const isMatched = matchingDeviceIds.has(device.id);
                const isSelected = selectedDeviceId === device.id;
                const isAltNode = altPathNodeIds.has(device.id);

                const isFailed = device.status === 'offline';
                const isWarning = device.status === 'warning';

                const statusColor = isFailed
                  ? isDark ? '#F87171' : '#B91C1C'
                  : isWarning
                  ? isDark ? '#2DD4BF' : '#0F766E'
                  : isDark ? '#60A5FA' : '#0F2A4A';

                return (
                  <g
                    key={device.id}
                    data-interactive="true"
                    transform={`translate(${device.x}, ${device.y})`}
                    opacity={hasActiveFilter && !isMatched ? 0.2 : 1}
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedLinkId(null);
                      setSelectedDeviceId(device.id);
                    }}
                  >
                    {isFailed && (
                      <circle
                        r="28"
                        fill="rgba(185, 28, 28, 0.14)"
                        stroke={isDark ? '#F87171' : '#B91C1C'}
                        strokeWidth="2.2"
                        className="fault-ring-animate"
                      />
                    )}

                    {(isSelected || isAltNode) && !isFailed && (
                      <circle
                        r="29"
                        fill="none"
                        stroke={isSelected ? (isDark ? '#2DD4BF' : '#0F766E') : isDark ? '#34D399' : '#047857'}
                        strokeWidth={2.4}
                        strokeDasharray={isSelected ? undefined : '5 3'}
                      />
                    )}

                    <circle
                      r="23"
                      fill={isDark ? '#131C2E' : '#FFFFFF'}
                      stroke={statusColor}
                      strokeWidth={isFailed ? 3 : 2.4}
                    />

                    <DeviceSvgIcon type={device.type} accentColor={statusColor} />

                    <circle
                      cx="16"
                      cy="-16"
                      r="5"
                      fill={isFailed ? (isDark ? '#F87171' : '#B91C1C') : isWarning ? (isDark ? '#2DD4BF' : '#0F766E') : isDark ? '#34D399' : '#047857'}
                      stroke={isDark ? '#131C2E' : '#FFFFFF'}
                      strokeWidth="2"
                    />

                    <text
                      y="37"
                      textAnchor="middle"
                      fill={isFailed ? (isDark ? '#FCA5A5' : '#B91C1C') : isDark ? '#F1F5F9' : '#0F2A4A'}
                      fontSize="11.5"
                      fontWeight="700"
                      fontFamily="Inter, sans-serif"
                    >
                      {device.id}
                    </text>
                    <text
                      y="50"
                      textAnchor="middle"
                      fill={isDark ? '#94A3B8' : '#64748B'}
                      fontSize="10"
                      fontWeight="600"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {device.ip}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>

          {/* Hover Connection Label Tooltip */}
          {hoveredLink && (
            <div
              className="pointer-events-none absolute z-30 w-68 rounded-xl border-2 border-[#0F2A4A] bg-white p-3.5"
              style={{
                left: Math.min(
                  (viewportRef.current?.clientWidth ?? 900) - 280,
                  Math.max(12, hoveredLink.x + 14)
                ),
                top: Math.min(
                  (viewportRef.current?.clientHeight ?? 580) - 180,
                  Math.max(12, hoveredLink.y - 12)
                ),
              }}
            >
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="font-mono font-bold text-[#0F2A4A]">
                  {hoveredLink.link.id}
                </span>
                <span
                  className={`font-bold capitalize ${
                    hoveredLink.link.status === 'active'
                      ? 'text-[#047857]'
                      : hoveredLink.link.status === 'degraded'
                      ? 'text-[#115E59]'
                      : 'text-[#B91C1C]'
                  }`}
                >
                  {hoveredLink.link.status}
                </span>
              </div>
              <div className="mt-1 text-sm text-[#1E293B] font-semibold">
                {deviceMap.get(hoveredLink.link.sourceId)?.name ?? hoveredLink.link.sourceId} ↔{' '}
                {deviceMap.get(hoveredLink.link.targetId)?.name ?? hoveredLink.link.targetId}
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-[#E2E8F0] pt-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#64748B] font-medium">Cost</span>
                  <span className="font-mono font-bold text-[#0F2A4A] tabular-nums">
                    {hoveredLink.link.cost}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B] font-medium">Latency</span>
                  <span className="font-mono font-bold text-[#0F2A4A] tabular-nums">
                    {hoveredLink.link.status === 'failed'
                      ? 'Timeout'
                      : `${hoveredLink.link.latencyMs} ms`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B] font-medium">Bandwidth</span>
                  <span className="font-mono font-bold text-[#0F2A4A] tabular-nums">
                    {hoveredLink.link.bandwidthMbps >= 1000
                      ? `${hoveredLink.link.bandwidthMbps / 1000} Gbps`
                      : `${hoveredLink.link.bandwidthMbps} Mbps`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B] font-medium">Avail.</span>
                  <span className="font-mono font-bold text-[#0F2A4A] tabular-nums">
                    {hoveredLink.link.status === 'failed'
                      ? '0.0%'
                      : `${hoveredLink.link.availabilityPct}%`}
                  </span>
                </div>
              </div>
              <div className="mt-2 text-xs text-[#64748B]">
                Click link to disconnect or restore
              </div>
            </div>
          )}

          {/* Selected Link Action Bar */}
          {selectedLink && (
            <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 flex-wrap items-center gap-3 rounded-xl border-2 border-[#0F2A4A] bg-white px-4 py-3">
              <div className="text-sm">
                <span className="font-mono font-bold text-[#0F2A4A]">{selectedLink.id}</span>
                <span className="mx-2 text-[#CBD5E1]">·</span>
                <span className="text-[#1E293B] font-semibold">
                  {selectedLink.sourceId} ↔ {selectedLink.targetId}
                </span>
                <span className="mx-2 text-[#CBD5E1]">·</span>
                <span className="font-mono text-[#64748B]">
                  Cost {selectedLink.cost} · {selectedLink.latencyMs}ms
                </span>
              </div>
              <div className="flex items-center gap-2">
                {selectedLink.status === 'failed' ? (
                  permissions.canRecoverFault && (
                    <button
                      type="button"
                      onClick={() => restoreLink(selectedLink.id)}
                      className="rounded-lg bg-[#0F2A4A] px-3.5 py-1.5 text-sm font-bold text-white hover:bg-[#1E3A5F]"
                    >
                      Restore Link
                    </button>
                  )
                ) : (
                  permissions.canSimulateFault && (
                    <button
                      type="button"
                      onClick={() => triggerLinkFault(selectedLink.id)}
                      className="rounded-lg bg-[#B91C1C] px-3.5 py-1.5 text-sm font-bold text-white hover:bg-[#991B1B]"
                    >
                      Simulate Failure
                    </button>
                  )
                )}
                <button
                  type="button"
                  onClick={() => setSelectedLinkId(null)}
                  aria-label="Close link controls"
                  className="text-[#64748B] hover:text-[#0F2A4A]"
                >
                  <X className="h-4 w-4" strokeWidth={2} />
                </button>
              </div>
            </div>
          )}
        </div>
        )}

        {/* Bottom Canvas Legend Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t-2 border-[#E2E8F0] bg-white px-4 py-3 text-sm font-medium text-[#1E293B]">
          <div className="flex flex-wrap items-center gap-5">
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-[#0F2A4A]" />
              Online
            </span>
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-[#0F766E]" />
              Warning / Degraded
            </span>
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-[#B91C1C]" />
              Failed
            </span>
            <span className="flex items-center gap-2">
              <span className="h-1 w-6 rounded bg-[#047857]" />
              Alternative Path
            </span>
            <span className="flex items-center gap-2">
              <span className="h-1 w-6 rounded bg-[#B91C1C]" />
              Failed Link
            </span>
          </div>
          <div className="font-mono text-xs font-bold text-[#64748B] tabular-nums">
            {devices.length} devices · {links.length} links · {activeFaults.length} active fault
            {activeFaults.length === 1 ? '' : 's'}
          </div>
        </div>
      </section>

      <DeviceDetailsModal
        device={selectedDevice}
        onClose={() => setSelectedDeviceId(null)}
        onSelectDevice={(id) => setSelectedDeviceId(id)}
      />
    </div>
  );
}
