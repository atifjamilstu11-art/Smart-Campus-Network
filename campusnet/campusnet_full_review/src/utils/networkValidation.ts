import { DEPARTMENT_ZONES } from '../data/campusSeed';
import { DeviceType, NetworkDevice, NetworkLink, ValidationIssue } from '../types/network';

const IPV4_REGEX =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;

export function isValidIPv4(ip: string): boolean {
  return IPV4_REGEX.test(ip.trim());
}

/**
 * Validates a network design against Spec Section 3.3:
 * - missing required fields
 * - duplicate device IDs & duplicate IPs
 * - invalid IPv4 addresses
 * - invalid links (missing endpoints, self-loops, duplicate links, negative cost, invalid latency/bandwidth)
 * - disconnected devices (warning so users can still inspect or fix before finalizing)
 */
export function validateTopology(
  devices: NetworkDevice[],
  links: NetworkLink[]
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const idCounts = new Map<string, number>();
  const ipCounts = new Map<string, number>();
  const deviceIds = new Set<string>();

  for (const d of devices) {
    const cleanId = d.id.trim();
    const cleanIp = d.ip.trim();
    if (cleanId) {
      deviceIds.add(cleanId);
      idCounts.set(cleanId, (idCounts.get(cleanId) ?? 0) + 1);
    }
    if (cleanIp) {
      ipCounts.set(cleanIp, (ipCounts.get(cleanIp) ?? 0) + 1);
    }
  }

  for (const d of devices) {
    if (!d.id.trim() || !d.name.trim() || !d.ip.trim()) {
      issues.push({
        id: `missing-${d.id || d.x}`,
        severity: 'error',
        code: 'missing_field',
        message: `Device "${d.name || d.id || 'Unnamed'}" is missing a required ID, name, or IP address.`,
        targetKind: 'device',
        targetId: d.id,
      });
    }

    if (d.id.trim() && (idCounts.get(d.id.trim()) ?? 0) > 1) {
      issues.push({
        id: `dup-id-${d.id}`,
        severity: 'error',
        code: 'duplicate_id',
        message: `Duplicate device ID "${d.id}" detected.`,
        targetKind: 'device',
        targetId: d.id,
      });
    }

    if (d.ip.trim() && !isValidIPv4(d.ip)) {
      issues.push({
        id: `invalid-ip-${d.id}`,
        severity: 'error',
        code: 'invalid_ip',
        message: `Device "${d.name || d.id}" has an invalid IPv4 address (${d.ip}).`,
        targetKind: 'device',
        targetId: d.id,
      });
    } else if (d.ip.trim() && (ipCounts.get(d.ip.trim()) ?? 0) > 1) {
      issues.push({
        id: `dup-ip-${d.id}`,
        severity: 'error',
        code: 'duplicate_ip',
        message: `IP address ${d.ip} is assigned to multiple devices.`,
        targetKind: 'device',
        targetId: d.id,
      });
    }
  }

  // Link validation & degree count
  const degree = new Map<string, number>();
  for (const d of devices) degree.set(d.id, 0);

  const pairSeen = new Set<string>();
  const linkIdCounts = new Map<string, number>();

  for (const l of links) {
    linkIdCounts.set(l.id, (linkIdCounts.get(l.id) ?? 0) + 1);

    if (!deviceIds.has(l.sourceId) || !deviceIds.has(l.targetId)) {
      issues.push({
        id: `invalid-endpoints-${l.id}`,
        severity: 'error',
        code: 'invalid_link',
        message: `Link ${l.id} references a missing device endpoint.`,
        targetKind: 'link',
        targetId: l.id,
      });
      continue;
    }

    if (l.sourceId === l.targetId) {
      issues.push({
        id: `self-loop-${l.id}`,
        severity: 'error',
        code: 'invalid_link',
        message: `Link ${l.id} connects ${l.sourceId} to itself.`,
        targetKind: 'link',
        targetId: l.id,
      });
    }

    const pairKey = [l.sourceId, l.targetId].sort().join('::');
    if (pairSeen.has(pairKey)) {
      issues.push({
        id: `dup-link-${l.id}`,
        severity: 'error',
        code: 'invalid_link',
        message: `Duplicate link ${l.id} between ${l.sourceId} and ${l.targetId}.`,
        targetKind: 'link',
        targetId: l.id,
      });
    } else {
      pairSeen.add(pairKey);
    }

    if (l.cost < 0 || Number.isNaN(l.cost)) {
      issues.push({
        id: `neg-cost-${l.id}`,
        severity: 'error',
        code: 'invalid_link',
        message: `Link ${l.id} cost must be a nonnegative number for Dijkstra pathfinding.`,
        targetKind: 'link',
        targetId: l.id,
      });
    }

    if (l.latencyMs < 0 || l.bandwidthMbps <= 0) {
      issues.push({
        id: `metrics-${l.id}`,
        severity: 'error',
        code: 'invalid_link',
        message: `Link ${l.id} must have valid nonnegative latency and positive bandwidth.`,
        targetKind: 'link',
        targetId: l.id,
      });
    }

    degree.set(l.sourceId, (degree.get(l.sourceId) ?? 0) + 1);
    degree.set(l.targetId, (degree.get(l.targetId) ?? 0) + 1);
  }

  for (const [id, count] of linkIdCounts.entries()) {
    if (count > 1) {
      issues.push({
        id: `dup-link-id-${id}`,
        severity: 'error',
        code: 'duplicate_id',
        message: `Duplicate link ID "${id}" detected.`,
        targetKind: 'link',
        targetId: id,
      });
    }
  }

  // Disconnected device check (warns when a device has zero links attached)
  for (const d of devices) {
    if ((degree.get(d.id) ?? 0) === 0) {
      issues.push({
        id: `disconnected-${d.id}`,
        severity: 'warning',
        code: 'disconnected_device',
        message: `Device "${d.name || d.id}" has no active connections.`,
        targetKind: 'device',
        targetId: d.id,
      });
    }
  }

  return issues;
}

/**
 * Generates a non-overlapping default canvas coordinate for a device created in Device Manager.
 */
export function computeAutoPlacement(
  existingDevices: NetworkDevice[],
  department: NetworkDevice['department']
): { x: number; y: number } {
  const zoneCenters: Record<NetworkDevice['department'], { cx: number; cy: number }> = {
    'Core Data Center': { cx: 630, cy: 365 },
    'Computer Science': { cx: 215, cy: 170 },
    'Engineering Wing': { cx: 1040, cy: 170 },
    'Central Library': { cx: 215, cy: 565 },
    'Admin & Hostels': { cx: 1040, cy: 565 },
  };

  const base = zoneCenters[department] ?? { cx: 630, cy: 365 };
  const inZoneCount = existingDevices.filter((d) => d.department === department).length;

  // Arrange in a neat 3-column grid inside the department zone
  const col = inZoneCount % 3;
  const row = Math.floor(inZoneCount / 3);
  const offsetX = (col - 1) * 105;
  const offsetY = (row - 1) * 84 + 35;

  return {
    x: Math.max(84, Math.min(1176, Math.round((base.cx + offsetX) / 24) * 24)),
    y: Math.max(84, Math.min(660, Math.round((base.cy + offsetY) / 24) * 24)),
  };
}

const TYPE_TIER_ORDER: Record<DeviceType, number> = {
  router: 0,
  switch: 1,
  server: 2,
  access_point: 3,
  computer: 4,
};

/**
 * Arranges all devices cleanly inside their assigned campus department zones,
 * ordered by network tier (routers/switches first, then servers, APs, computers).
 */
export function arrangeDevicesByDepartment(devices: NetworkDevice[]): NetworkDevice[] {
  if (devices.length === 0) return devices;

  const grouped = new Map<NetworkDevice['department'], NetworkDevice[]>();
  for (const d of devices) {
    const list = grouped.get(d.department) ?? [];
    list.push(d);
    grouped.set(d.department, list);
  }

  const nextPos = new Map<string, { x: number; y: number }>();

  for (const [deptName, group] of grouped.entries()) {
    const zone =
      DEPARTMENT_ZONES.find((z) => z.name === deptName) ?? DEPARTMENT_ZONES[0];

    const sorted = [...group].sort((a, b) => {
      const tierDiff = TYPE_TIER_ORDER[a.type] - TYPE_TIER_ORDER[b.type];
      return tierDiff !== 0 ? tierDiff : a.id.localeCompare(b.id);
    });

    const count = sorted.length;
    const cols = count === 1 ? 1 : count <= 4 ? 2 : count <= 9 ? 3 : 4;
    const rows = Math.ceil(count / cols);

    const padX = 58;
    const padTop = 74; // space below department title bar
    const padBottom = 56; // space for device ID + IP labels

    const innerW = Math.max(60, zone.width - padX * 2);
    const innerH = Math.max(60, zone.height - padTop - padBottom);

    sorted.forEach((dev, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const itemsInRow = r === rows - 1 ? count - r * cols : cols;

      const x =
        itemsInRow === 1
          ? zone.x + zone.width / 2
          : zone.x + padX + (c / (itemsInRow - 1)) * innerW;
      const y =
        rows === 1
          ? zone.y + padTop + innerH / 2
          : zone.y + padTop + (r / (rows - 1)) * innerH;

      nextPos.set(dev.id, {
        x: Math.round(x),
        y: Math.round(y),
      });
    });
  }

  return devices.map((d) => {
    const pos = nextPos.get(d.id);
    return pos ? { ...d, x: pos.x, y: pos.y } : d;
  });
}
