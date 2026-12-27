import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { GitCompare, Play } from 'lucide-react';
import { useNetwork } from '../../store/networkStore';
import { useTheme } from '../../store/themeStore';
import { NetworkDevice, NetworkLink, PathResult } from '../../types/network';
import { computeTopologyViewBox } from '../../utils/faultMeta';
import { runBFS, runDijkstra } from '../../utils/graphAlgorithms';
import {
  EASE_OUT_EXPO,
  InteractiveCard,
  MotionButton,
  MotionReveal,
  StaggerGroup,
  StaggerItem,
} from '../common/MotionPrimitives';

interface AlgorithmMiniGraphProps {
  devices: NetworkDevice[];
  links: NetworkLink[];
  path: PathResult;
  accentColor: string;
  label: string;
}

function AlgorithmMiniGraph({
  devices,
  links,
  path,
  accentColor,
  label,
}: AlgorithmMiniGraphProps) {
  const { isDark } = useTheme();
  const deviceMap = useMemo(
    () => new Map(devices.map((d) => [d.id, d])),
    [devices]
  );

  const pathLinkSet = useMemo(() => new Set(path.linkIds), [path.linkIds]);
  const pathNodeSet = useMemo(() => new Set(path.nodeIds), [path.nodeIds]);

  const viewBox = useMemo(
    () =>
      computeTopologyViewBox(devices, {
        emptyViewBox: '0 0 600 240',
        padX: 80,
        padY: 60,
        minWidth: 460,
        minHeight: 220,
      }),
    [devices]
  );

  return (
    <div className="h-[220px] w-full overflow-hidden rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC]">
      <svg
        viewBox={viewBox}
        className="h-full w-full select-none"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`${label} path graph`}
      >
        {/* Base Edges */}
        {links.map((link) => {
          const src = deviceMap.get(link.sourceId);
          const dst = deviceMap.get(link.targetId);
          if (!src || !dst) return null;

          const isOnPath = path.found && pathLinkSet.has(link.id);
          const isFailed =
            link.status === 'failed' || src.status === 'offline' || dst.status === 'offline';

          if (isOnPath) return null;

          return (
            <line
              key={link.id}
              x1={src.x}
              y1={src.y}
              x2={dst.x}
              y2={dst.y}
              stroke={isFailed ? (isDark ? '#F87171' : '#B91C1C') : isDark ? '#334155' : '#CBD5E1'}
              strokeWidth={isFailed ? 2 : 1.6}
              strokeDasharray={isFailed ? '5 4' : undefined}
              opacity={isFailed ? 0.9 : 0.85}
            >
              <title>
                {link.id}: {src.name} ↔ {dst.name} (Cost {link.cost}, {link.status})
              </title>
            </line>
          );
        })}

        {/* Highlighted Algorithm Path Edges */}
        {path.found &&
          path.linkIds.map((lId, idx) => {
            const link = links.find((l) => l.id === lId);
            if (!link) return null;
            const src = deviceMap.get(link.sourceId);
            const dst = deviceMap.get(link.targetId);
            if (!src || !dst) return null;

            return (
              <motion.line
                key={`path-${lId}-${path.nodeIds.join('-')}`}
                x1={src.x}
                y1={src.y}
                x2={dst.x}
                y2={dst.y}
                stroke={accentColor}
                strokeWidth={3.5}
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0.4 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.45, delay: idx * 0.08, ease: EASE_OUT_EXPO }}
              >
                <title>
                  {link.id}: {src.name} ↔ {dst.name} (Cost {link.cost})
                </title>
              </motion.line>
            );
          })}

        {/* Nodes */}
        {devices.map((device) => {
          const isOnPath = path.found && pathNodeSet.has(device.id);
          const isOffline = device.status === 'offline';
          return (
            <g key={device.id} transform={`translate(${device.x}, ${device.y})`}>
              <circle
                r={isOnPath ? 9 : 6.5}
                fill={isDark ? '#131C2E' : '#FFFFFF'}
                stroke={isOffline ? (isDark ? '#F87171' : '#B91C1C') : isOnPath ? accentColor : isDark ? '#64748B' : '#94A3B8'}
                strokeWidth={isOnPath ? 2.8 : 1.8}
              />
              {isOnPath && <circle r={3} fill={accentColor} />}
              <title>
                {device.name} ({device.id} · {device.status})
              </title>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function AlgorithmComparisonView() {
  const { devices, links, faults, recordComparisonRun, setActiveModule } = useNetwork();
  const { isDark } = useTheme();

  const [sourceId, setSourceId] = useState<string>('');
  const [destinationId, setDestinationId] = useState<string>('');
  const [runCounter, setRunCounter] = useState<number>(0);

  const deviceMap = useMemo(
    () => new Map(devices.map((d) => [d.id, d])),
    [devices]
  );

  const activeFaultWithPair = useMemo(
    () =>
      faults.find(
        (f) =>
          f.status === 'active' &&
          f.affectedSourceId &&
          f.affectedTargetId &&
          devices.some((d) => d.id === f.affectedSourceId) &&
          devices.some((d) => d.id === f.affectedTargetId)
      ) ?? null,
    [devices, faults]
  );

  useEffect(() => {
    if (devices.length < 2) {
      setSourceId('');
      setDestinationId('');
      return;
    }

    if (!sourceId || !devices.some((d) => d.id === sourceId)) {
      const firstOnline = devices.find((d) => d.status !== 'offline') ?? devices[0];
      setSourceId(activeFaultWithPair?.affectedSourceId ?? firstOnline.id);
    }
    if (
      !destinationId ||
      destinationId === sourceId ||
      !devices.some((d) => d.id === destinationId)
    ) {
      const src = activeFaultWithPair?.affectedSourceId ?? devices[0].id;
      const other =
        devices.find((d) => d.id !== src && d.status !== 'offline') ??
        devices.find((d) => d.id !== src);
      setDestinationId(activeFaultWithPair?.affectedTargetId ?? other?.id ?? '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [devices.length]);

  const comparison = useMemo(() => {
    void runCounter;
    if (!sourceId || !destinationId || sourceId === destinationId) return null;

    const dijkstra = runDijkstra(devices, links, sourceId, destinationId, false);
    const bfs = runBFS(devices, links, sourceId, destinationId, false);
    return { dijkstra, bfs };
  }, [destinationId, devices, links, runCounter, sourceId]);

  const excludedDevicesCount = devices.filter((d) => d.status === 'offline').length;
  const excludedLinksCount = links.filter((l) => l.status === 'failed').length;

  const formatRouteNames = (nodeIds: string[]) =>
    nodeIds.map((id) => deviceMap.get(id)?.name ?? id).join(' → ');

  const handleRunAndRecord = () => {
    if (!sourceId || !destinationId || sourceId === destinationId) return;
    setRunCounter((c) => c + 1);
    const freshDijkstra = runDijkstra(devices, links, sourceId, destinationId, false);
    const freshBfs = runBFS(devices, links, sourceId, destinationId, false);
    recordComparisonRun({
      sourceId,
      destinationId,
      dijkstra: freshDijkstra,
      bfs: freshBfs,
    });
  };

  if (devices.length < 2) {
    return (
      <section className="flex flex-col items-center justify-center rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] px-6 py-24 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#E2E8F0] bg-[#F8FAFC] text-[#0F2A4A]">
          <GitCompare className="h-8 w-8" strokeWidth={2} />
        </div>
        <h2 className="mt-5 font-display text-xl font-bold text-[#0F2A4A]">
          Create a Campus Topology to Compare Algorithms
        </h2>
        <p className="mt-2 max-w-md text-base text-[#64748B]">
          Add devices and multiple paths with varied link costs in Network Designer to compare Dijkstra (lowest cost) against BFS (fewest hops).
        </p>
        <button
          type="button"
          onClick={() => setActiveModule('designer')}
          className="mt-6 rounded-lg bg-[#0F2A4A] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#1E3A5F] transition-colors"
        >
          Open Network Designer
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Controls Bar */}
      <section className="flex flex-wrap items-end justify-between gap-4 rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] px-6 py-5">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="cmp-source" className="block text-sm font-semibold text-[#1E293B]">
              Source Device
            </label>
            <select
              id="cmp-source"
              value={sourceId}
              onChange={(e) => setSourceId(e.target.value)}
              className="mt-1.5 h-10 min-w-[220px] rounded-lg border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3 text-sm font-semibold text-[#0F2A4A] focus:border-[#0F2A4A] focus:bg-[#FFFFFF] focus:outline-none"
            >
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.status.charAt(0).toUpperCase() + d.status.slice(1)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="cmp-dest" className="block text-sm font-semibold text-[#1E293B]">
              Destination Device
            </label>
            <select
              id="cmp-dest"
              value={destinationId}
              onChange={(e) => setDestinationId(e.target.value)}
              className="mt-1.5 h-10 min-w-[220px] rounded-lg border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3 text-sm font-semibold text-[#0F2A4A] focus:border-[#0F2A4A] focus:bg-[#FFFFFF] focus:outline-none"
            >
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.status.charAt(0).toUpperCase() + d.status.slice(1)})
                </option>
              ))}
            </select>
          </div>

          <MotionButton
            type="button"
            disabled={!comparison}
            onClick={handleRunAndRecord}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0F766E] px-5 text-sm font-bold text-white hover:bg-[#115E59] disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            <Play className="h-4 w-4" strokeWidth={2} />
            <span>Run &amp; Record Comparison</span>
          </MotionButton>
        </div>

        <div className="font-mono text-sm font-semibold text-[#64748B] tabular-nums whitespace-nowrap">
          Excluded failures: {excludedDevicesCount} device(s), {excludedLinksCount} link(s)
        </div>
      </section>

      {/* Side-by-Side Algorithm Cards with Dedicated Graphs */}
      {comparison && (
        <StaggerGroup immediate stagger={0.08} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Left Card: Dijkstra (Deep Navy) */}
          <StaggerItem>
            <InteractiveCard
              lift={2}
              className="flex h-full flex-col rounded-xl border-2 border-[#0F2A4A] bg-[#FFFFFF] p-6 space-y-4 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F2A4A]">
                    Dijkstra (Weighted Shortest Path)
                  </h2>
                  <p className="mt-0.5 text-sm text-[#64748B]">
                    Minimizes cumulative link cost
                  </p>
                </div>
                <span
                  className={`rounded-md border px-2.5 py-1 text-xs font-bold whitespace-nowrap ${
                    comparison.dijkstra.found
                      ? 'border-[#CBD5E1] bg-[#F1F5F9] text-[#0F2A4A]'
                      : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                  }`}
                >
                  {comparison.dijkstra.found ? 'Path Found' : 'No Path'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                  <div className="text-xs font-semibold text-[#64748B]">Total Cost</div>
                  <div className="mt-1 font-mono text-xl font-bold text-[#0F2A4A] tabular-nums">
                    {comparison.dijkstra.found ? comparison.dijkstra.totalCost : '—'}
                  </div>
                </div>
                <div className="rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                  <div className="text-xs font-semibold text-[#64748B]">Hop Count</div>
                  <div className="mt-1 font-mono text-xl font-bold text-[#0F2A4A] tabular-nums">
                    {comparison.dijkstra.found ? comparison.dijkstra.hops : '—'}
                  </div>
                </div>
                <div className="rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                  <div className="text-xs font-semibold text-[#64748B]">Observed Time</div>
                  <div className="mt-1 font-mono text-base font-bold text-[#0F2A4A] tabular-nums">
                    {comparison.dijkstra.executionTimeMs.toFixed(4)} ms
                  </div>
                </div>
              </div>

              <div className="rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                <div className="text-xs font-semibold text-[#64748B]">Computed Route</div>
                <div className="mt-1 font-mono text-sm font-bold text-[#0F2A4A] break-words">
                  {comparison.dijkstra.found
                    ? formatRouteNames(comparison.dijkstra.nodeIds)
                    : `No active route between ${deviceMap.get(sourceId)?.name ?? sourceId} and ${
                        deviceMap.get(destinationId)?.name ?? destinationId
                      }`}
                </div>
              </div>

              <AlgorithmMiniGraph
                devices={devices}
                links={links}
                path={comparison.dijkstra}
                accentColor={isDark ? '#60A5FA' : '#0F2A4A'}
                label="Dijkstra"
              />
            </InteractiveCard>
          </StaggerItem>

          {/* Right Card: BFS (Modern Teal) */}
          <StaggerItem>
            <InteractiveCard
              lift={2}
              className="flex h-full flex-col rounded-xl border-2 border-[#0F766E] bg-[#FFFFFF] p-6 space-y-4 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#115E59]">
                    BFS (Minimum-Hop Path)
                  </h2>
                  <p className="mt-0.5 text-sm text-[#64748B]">
                    Minimizes edge count in unweighted graph
                  </p>
                </div>
                <span
                  className={`rounded-md border px-2.5 py-1 text-xs font-bold whitespace-nowrap ${
                    comparison.bfs.found
                      ? 'border-[#5EEAD4] bg-[#F0FDFA] text-[#115E59]'
                      : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                  }`}
                >
                  {comparison.bfs.found ? 'Path Found' : 'No Path'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                  <div className="text-xs font-semibold text-[#64748B]">Resulting Cost</div>
                  <div className="mt-1 font-mono text-xl font-bold text-[#1E293B] tabular-nums">
                    {comparison.bfs.found ? comparison.bfs.totalCost : '—'}
                  </div>
                </div>
                <div className="rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                  <div className="text-xs font-semibold text-[#64748B]">Hop Count</div>
                  <div className="mt-1 font-mono text-xl font-bold text-[#1E293B] tabular-nums">
                    {comparison.bfs.found ? comparison.bfs.hops : '—'}
                  </div>
                </div>
                <div className="rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                  <div className="text-xs font-semibold text-[#64748B]">Observed Time</div>
                  <div className="mt-1 font-mono text-base font-bold text-[#115E59] tabular-nums">
                    {comparison.bfs.executionTimeMs.toFixed(4)} ms
                  </div>
                </div>
              </div>

              <div className="rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                <div className="text-xs font-semibold text-[#64748B]">Computed Route</div>
                <div className="mt-1 font-mono text-sm font-bold text-[#115E59] break-words">
                  {comparison.bfs.found
                    ? formatRouteNames(comparison.bfs.nodeIds)
                    : `No active route between ${deviceMap.get(sourceId)?.name ?? sourceId} and ${
                        deviceMap.get(destinationId)?.name ?? destinationId
                      }`}
                </div>
              </div>

              <AlgorithmMiniGraph
                devices={devices}
                links={links}
                path={comparison.bfs}
                accentColor={isDark ? '#2DD4BF' : '#0F766E'}
                label="BFS"
              />
            </InteractiveCard>
          </StaggerItem>
        </StaggerGroup>
      )}

      {/* Side-by-Side Comparison Metrics Table */}
      {comparison && (
        <MotionReveal delay={0.08} className="overflow-hidden rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF]">
          <div className="flex items-center gap-2.5 border-b-2 border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
            <GitCompare className="h-5 w-5 text-[#0F2A4A]" strokeWidth={2} />
            <h2 className="font-display text-lg font-bold text-[#0F2A4A]">
              Side-by-Side Comparison Metrics
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-base">
              <thead>
                <tr className="border-b-2 border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  <th className="px-6 py-3.5">Algorithm</th>
                  <th className="px-6 py-3.5">Path Found</th>
                  <th className="px-6 py-3.5">Route</th>
                  <th className="px-6 py-3.5 text-right">Hops</th>
                  <th className="px-6 py-3.5 text-right">Total Link Cost</th>
                  <th className="px-6 py-3.5 text-right">Execution Time (ms)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                <tr className="hover:bg-[#F8FAFC] transition-colors">
                  <td className="px-6 py-4 font-bold text-[#0F2A4A] whitespace-nowrap">
                    Dijkstra
                  </td>
                  <td className="px-6 py-4 font-semibold text-[#1E293B] whitespace-nowrap">
                    {comparison.dijkstra.found ? 'Yes' : 'No'}
                  </td>
                  <td className="px-6 py-4 font-mono text-sm font-medium text-[#1E293B]">
                    {comparison.dijkstra.found
                      ? comparison.dijkstra.nodeIds.join(' → ')
                      : '—'}
                  </td>
                  <td className="px-6 py-4 text-right font-mono font-bold text-[#1E293B] tabular-nums">
                    {comparison.dijkstra.found ? comparison.dijkstra.hops : '—'}
                  </td>
                  <td className="px-6 py-4 text-right font-mono font-bold text-[#0F2A4A] tabular-nums">
                    {comparison.dijkstra.found ? comparison.dijkstra.totalCost : '—'}
                  </td>
                  <td className="px-6 py-4 text-right font-mono text-sm font-semibold text-[#64748B] tabular-nums whitespace-nowrap">
                    {comparison.dijkstra.executionTimeMs.toFixed(4)}
                  </td>
                </tr>
                <tr className="hover:bg-[#F8FAFC] transition-colors">
                  <td className="px-6 py-4 font-bold text-[#115E59] whitespace-nowrap">
                    BFS
                  </td>
                  <td className="px-6 py-4 font-semibold text-[#1E293B] whitespace-nowrap">
                    {comparison.bfs.found ? 'Yes' : 'No'}
                  </td>
                  <td className="px-6 py-4 font-mono text-sm font-medium text-[#1E293B]">
                    {comparison.bfs.found ? comparison.bfs.nodeIds.join(' → ') : '—'}
                  </td>
                  <td className="px-6 py-4 text-right font-mono font-bold text-[#1E293B] tabular-nums">
                    {comparison.bfs.found ? comparison.bfs.hops : '—'}
                  </td>
                  <td className="px-6 py-4 text-right font-mono font-bold text-[#115E59] tabular-nums">
                    {comparison.bfs.found ? comparison.bfs.totalCost : '—'}
                  </td>
                  <td className="px-6 py-4 text-right font-mono text-sm font-semibold text-[#64748B] tabular-nums whitespace-nowrap">
                    {comparison.bfs.executionTimeMs.toFixed(4)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </MotionReveal>
      )}
    </div>
  );
}
