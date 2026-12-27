import { NetworkDevice, NetworkLink, PathResult } from '../types/network';

interface NeighborEdge {
  to: string;
  linkId: string;
  cost: number;
}

/**
 * Builds a lookup table mapping each device ID to its connected links.
 * Offline devices and failed links are skipped unless `ignoreFailures` is true
 * (used when calculating the original baseline path before a fault).
 */
function buildAdjacencyList(
  devices: NetworkDevice[],
  links: NetworkLink[],
  ignoreFailures = false
): Map<string, NeighborEdge[]> {
  const usableDeviceIds = new Set<string>();
  for (const device of devices) {
    if (ignoreFailures || device.status !== 'offline') {
      usableDeviceIds.add(device.id);
    }
  }

  const neighborsByNode = new Map<string, NeighborEdge[]>();
  for (const device of devices) {
    neighborsByNode.set(device.id, []);
  }

  for (const link of links) {
    if (!ignoreFailures && link.status === 'failed') continue;
    if (!usableDeviceIds.has(link.sourceId) || !usableDeviceIds.has(link.targetId)) continue;

    // Dijkstra requires nonnegative weights, so clamp any negative cost to 0.
    const linkCost = Math.max(0, link.cost);
    neighborsByNode.get(link.sourceId)?.push({
      to: link.targetId,
      linkId: link.id,
      cost: linkCost,
    });
    neighborsByNode.get(link.targetId)?.push({
      to: link.sourceId,
      linkId: link.id,
      cost: linkCost,
    });
  }

  return neighborsByNode;
}

/** Returns true when both endpoint devices exist and are reachable for routing. */
function canStartPath(
  devices: NetworkDevice[],
  sourceId: string,
  targetId: string,
  ignoreFailures: boolean
): boolean {
  const sourceDevice = devices.find((d) => d.id === sourceId);
  const targetDevice = devices.find((d) => d.id === targetId);
  if (!sourceDevice || !targetDevice) return false;
  if (!ignoreFailures && (sourceDevice.status === 'offline' || targetDevice.status === 'offline')) {
    return false;
  }
  return true;
}

/** Creates a standard "no route found" result with measured runtime. */
function createEmptyResult(algorithm: 'dijkstra' | 'bfs', startMs: number): PathResult {
  return {
    found: false,
    algorithm,
    nodeIds: [],
    linkIds: [],
    totalCost: 0,
    hops: 0,
    executionTimeMs: Number((performance.now() - startMs).toFixed(3)),
  };
}

/**
 * Reconstructs the winning path by walking backwards from `targetId` to `sourceId`.
 */
function reconstructPath(
  targetId: string,
  previousNode: Map<string, string | null>,
  previousLink: Map<string, string | null>
): { nodeIds: string[]; linkIds: string[] } {
  const nodeIds: string[] = [];
  const linkIds: string[] = [];
  let cursor: string | null = targetId;

  while (cursor) {
    nodeIds.unshift(cursor);
    const linkId = previousLink.get(cursor);
    if (linkId) {
      linkIds.unshift(linkId);
    }
    cursor = previousNode.get(cursor) ?? null;
  }

  return { nodeIds, linkIds };
}

/**
 * Dijkstra's algorithm: finds the route with the LOWEST total link cost.
 * Skips offline devices and failed links unless `ignoreFailures` is true.
 */
export function runDijkstra(
  devices: NetworkDevice[],
  links: NetworkLink[],
  sourceId: string,
  targetId: string,
  ignoreFailures = false
): PathResult {
  const startMs = performance.now();

  if (!canStartPath(devices, sourceId, targetId, ignoreFailures)) {
    return createEmptyResult('dijkstra', startMs);
  }

  const neighborsByNode = buildAdjacencyList(devices, links, ignoreFailures);

  // Step 1: Track best-known distance and previous step for every device.
  const distance = new Map<string, number>();
  const previousNode = new Map<string, string | null>();
  const previousLink = new Map<string, string | null>();
  const visited = new Set<string>();

  for (const device of devices) {
    distance.set(device.id, Infinity);
    previousNode.set(device.id, null);
    previousLink.set(device.id, null);
  }
  distance.set(sourceId, 0);

  // Step 2: Repeatedly pick the unvisited device with the smallest total cost.
  while (visited.size < devices.length) {
    let currentNodeId: string | null = null;
    let smallestCost = Infinity;

    for (const [nodeId, nodeCost] of distance.entries()) {
      if (!visited.has(nodeId) && nodeCost < smallestCost) {
        smallestCost = nodeCost;
        currentNodeId = nodeId;
      }
    }

    if (currentNodeId === null || smallestCost === Infinity) break;
    if (currentNodeId === targetId) break;

    visited.add(currentNodeId);

    // Step 3: Check whether traveling through `currentNodeId` improves any neighbor's cost.
    const neighbors = neighborsByNode.get(currentNodeId) ?? [];
    for (const edge of neighbors) {
      if (visited.has(edge.to)) continue;
      const candidateCost = smallestCost + edge.cost;
      if (candidateCost < (distance.get(edge.to) ?? Infinity)) {
        distance.set(edge.to, candidateCost);
        previousNode.set(edge.to, currentNodeId);
        previousLink.set(edge.to, edge.linkId);
      }
    }
  }

  const totalCost = distance.get(targetId) ?? Infinity;
  if (totalCost === Infinity) {
    return createEmptyResult('dijkstra', startMs);
  }

  const { nodeIds, linkIds } = reconstructPath(targetId, previousNode, previousLink);

  return {
    found: true,
    algorithm: 'dijkstra',
    nodeIds,
    linkIds,
    totalCost,
    hops: Math.max(0, nodeIds.length - 1),
    executionTimeMs: Number((performance.now() - startMs).toFixed(3)),
  };
}

/**
 * Breadth-First Search (BFS): finds the route with the FEWEST hops (links),
 * ignoring link weights when choosing the path.
 */
export function runBFS(
  devices: NetworkDevice[],
  links: NetworkLink[],
  sourceId: string,
  targetId: string,
  ignoreFailures = false
): PathResult {
  const startMs = performance.now();

  if (!canStartPath(devices, sourceId, targetId, ignoreFailures)) {
    return createEmptyResult('bfs', startMs);
  }

  const neighborsByNode = buildAdjacencyList(devices, links, ignoreFailures);

  // Step 1: Explore outward layer-by-layer using a first-in, first-out queue.
  const queue: string[] = [sourceId];
  const visited = new Set<string>([sourceId]);
  const previousNode = new Map<string, string | null>([[sourceId, null]]);
  const previousLink = new Map<string, string | null>([[sourceId, null]]);

  let found = sourceId === targetId;

  while (queue.length > 0 && !found) {
    const currentNodeId = queue.shift()!;
    const neighbors = neighborsByNode.get(currentNodeId) ?? [];

    for (const edge of neighbors) {
      if (visited.has(edge.to)) continue;
      visited.add(edge.to);
      previousNode.set(edge.to, currentNodeId);
      previousLink.set(edge.to, edge.linkId);

      if (edge.to === targetId) {
        found = true;
        break;
      }
      queue.push(edge.to);
    }
  }

  if (!found) {
    return createEmptyResult('bfs', startMs);
  }

  const { nodeIds, linkIds } = reconstructPath(targetId, previousNode, previousLink);

  // Build a link lookup map once so summing the path cost is O(1) per hop.
  const linkById = new Map<string, NetworkLink>();
  for (const link of links) {
    linkById.set(link.id, link);
  }

  let totalCost = 0;
  for (const linkId of linkIds) {
    const link = linkById.get(linkId);
    if (link) {
      totalCost += link.cost;
    }
  }

  return {
    found: true,
    algorithm: 'bfs',
    nodeIds,
    linkIds,
    totalCost,
    hops: Math.max(0, nodeIds.length - 1),
    executionTimeMs: Number((performance.now() - startMs).toFixed(3)),
  };
}
