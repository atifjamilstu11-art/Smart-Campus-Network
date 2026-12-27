import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ROLE_PERMISSIONS,
  ROLE_PROFILES,
} from '../data/campusSeed';
import {
  createUniversityDesign,
  createUniversityDevices,
  createUniversityLinks,
  UNIVERSITY_DESIGN_ID,
  UNIVERSITY_DESIGN_NAME,
} from '../data/universityNetwork';
import {
  ActiveModule,
  ActivityLogEntry,
  AlertNotification,
  DashboardWidgetVisibility,
  DateRangePreset,
  DepartmentName,
  DeviceStatus,
  FaultRecord,
  FaultSeverity,
  FaultType,
  HealthClassification,
  LoginLogEntry,
  NetworkDesign,
  NetworkDevice,
  NetworkLink,
  PathResult,
  RecoveryAttempt,
  UserProfile,
  UserRole,
} from '../types/network';
import { runBFS, runDijkstra } from '../utils/graphAlgorithms';
import {
  arrangeDevicesByDepartment,
  computeAutoPlacement,
  isValidIPv4,
} from '../utils/networkValidation';

// Browser localStorage keys used to save the network state across page reloads.
const STORAGE_KEY = 'campusnet_sim_state_v2';
const UNI_MIGRATION_KEY = 'campusnet_uni_network_v1';

interface ToastItem {
  id: string;
  tone: 'emerald' | 'amber' | 'red' | 'blue';
  title: string;
  message: string;
}

interface TrafficSample {
  label: string;
  incomingMbps: number;
  outgoingMbps: number;
  utilizationPct: number;
}

// Lightweight local hash so demo passwords are not stored as plain text in localStorage.
function hashPasswordLocal(raw: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  const salted = `campusnet::v1::${raw}`;
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

const DEFAULT_PASSWORD_HASHES: Record<UserRole, string> = {
  admin: hashPasswordLocal('admin123'),
  network_manager: hashPasswordLocal('manager123'),
  technician: hashPasswordLocal('tech123'),
  viewer: hashPasswordLocal('viewer123'),
};

const DEFAULT_PASSWORD_CUSTOMIZED: Record<UserRole, boolean> = {
  admin: false,
  network_manager: false,
  technician: false,
  viewer: false,
};

interface PersistedState {
  devices: NetworkDevice[];
  links: NetworkLink[];
  faults: FaultRecord[];
  recoveries: RecoveryAttempt[];
  activities: ActivityLogEntry[];
  loginLogs: LoginLogEntry[];
  alerts: AlertNotification[];
  savedDesigns: NetworkDesign[];
  activeDesignId: string | null;
  activeDesignName: string;
  role: UserRole;
  isAuthenticated: boolean;
  passwordHashes: Record<UserRole, string>;
  passwordCustomized: Record<UserRole, boolean>;
  timeFormat: '12h' | '24h';
  widgetVisibility: DashboardWidgetVisibility;
}

const DEFAULT_WIDGET_VISIBILITY: DashboardWidgetVisibility = {
  kpiCards: true,
  healthGauge: true,
  deviceAvailability: true,
  networkTraffic: true,
  recoverySummary: true,
  recentFaults: true,
  activityFeed: true,
};

function createInitialLoginLog(role: UserRole): LoginLogEntry {
  const profile = ROLE_PROFILES[role];
  return {
    id: `LOG-${Math.floor(1000 + Math.random() * 9000)}`,
    userName: profile.name,
    email: profile.email,
    role,
    roleLabel: ROLE_PERMISSIONS[role].label,
    timestamp: new Date().toISOString(),
  };
}

function loadInitialState(): PersistedState {
  const freshDevices = createUniversityDevices();
  const freshLinks = createUniversityLinks();
  const freshDesign = createUniversityDesign();

  try {
    const alreadyMigrated = localStorage.getItem(UNI_MIGRATION_KEY) === '1';
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const resolvedRole: UserRole = parsed.role ?? 'admin';
      const existingLogs =
        Array.isArray(parsed.loginLogs) && parsed.loginLogs.length > 0
          ? parsed.loginLogs
          : [createInitialLoginLog(resolvedRole)];
      const existingDesigns = Array.isArray(parsed.savedDesigns) ? parsed.savedDesigns : [];

      if (!alreadyMigrated) {
        const mergedDesigns = existingDesigns.some((d) => d.id === UNIVERSITY_DESIGN_ID)
          ? existingDesigns
          : [freshDesign, ...existingDesigns];
        localStorage.setItem(UNI_MIGRATION_KEY, '1');
        return {
          devices: freshDevices,
          links: freshLinks,
          faults: [],
          recoveries: parsed.recoveries ?? [],
          activities: parsed.activities ?? [],
          loginLogs: existingLogs,
          alerts: [],
          savedDesigns: mergedDesigns,
          activeDesignId: UNIVERSITY_DESIGN_ID,
          activeDesignName: UNIVERSITY_DESIGN_NAME,
          role: resolvedRole,
          isAuthenticated: false,
          passwordHashes: { ...DEFAULT_PASSWORD_HASHES, ...(parsed.passwordHashes ?? {}) },
          passwordCustomized: {
            ...DEFAULT_PASSWORD_CUSTOMIZED,
            ...(parsed.passwordCustomized ?? {}),
          },
          timeFormat: parsed.timeFormat ?? '12h',
          widgetVisibility: { ...DEFAULT_WIDGET_VISIBILITY, ...(parsed.widgetVisibility ?? {}) },
        };
      }

      const hasExistingTopology =
        Array.isArray(parsed.devices) && parsed.devices.length > 0;

      return {
        devices: hasExistingTopology ? parsed.devices! : freshDevices,
        links: hasExistingTopology ? (parsed.links ?? []) : freshLinks,
        faults: parsed.faults ?? [],
        recoveries: parsed.recoveries ?? [],
        activities: parsed.activities ?? [],
        loginLogs: existingLogs,
        alerts: parsed.alerts ?? [],
        savedDesigns:
          existingDesigns.length > 0 ? existingDesigns : [freshDesign],
        activeDesignId: hasExistingTopology
          ? (parsed.activeDesignId ?? null)
          : UNIVERSITY_DESIGN_ID,
        activeDesignName: hasExistingTopology
          ? (parsed.activeDesignName ?? UNIVERSITY_DESIGN_NAME)
          : UNIVERSITY_DESIGN_NAME,
        role: resolvedRole,
        isAuthenticated: false,
        passwordHashes: { ...DEFAULT_PASSWORD_HASHES, ...(parsed.passwordHashes ?? {}) },
        passwordCustomized: {
          ...DEFAULT_PASSWORD_CUSTOMIZED,
          ...(parsed.passwordCustomized ?? {}),
        },
        timeFormat: parsed.timeFormat ?? '12h',
        widgetVisibility: { ...DEFAULT_WIDGET_VISIBILITY, ...(parsed.widgetVisibility ?? {}) },
      };
    }

    localStorage.setItem(UNI_MIGRATION_KEY, '1');
  } catch {
    // Fallback to clean university topology if localStorage is unavailable or corrupt
  }

  return {
    devices: freshDevices,
    links: freshLinks,
    faults: [],
    recoveries: [],
    activities: [],
    loginLogs: [createInitialLoginLog('admin')],
    alerts: [],
    savedDesigns: [freshDesign],
    activeDesignId: UNIVERSITY_DESIGN_ID,
    activeDesignName: UNIVERSITY_DESIGN_NAME,
    role: 'admin',
    isAuthenticated: false,
    passwordHashes: DEFAULT_PASSWORD_HASHES,
    passwordCustomized: DEFAULT_PASSWORD_CUSTOMIZED,
    timeFormat: '12h',
    widgetVisibility: DEFAULT_WIDGET_VISIBILITY,
  };
}

// Calculates the overall campus health score (0-100) from device and link statuses.
function classifyHealth(
  devices: NetworkDevice[],
  links: NetworkLink[]
): HealthClassification {
  if (devices.length === 0 && links.length === 0) {
    return {
      score: 0,
      deviceAvailabilityPct: 0,
      connectionAvailabilityPct: 0,
      level: 'No Data',
      color: '#64748B',
      textColorClass: 'text-[#64748B]',
      bgTintClass: 'bg-[#F1F5F9] text-[#475569]',
      isEmpty: true,
    };
  }

  const deviceAvailabilityPct =
    devices.length === 0
      ? 0
      : Math.round(
          (devices.reduce((acc, d) => {
            if (d.status === 'online') return acc + 1;
            if (d.status === 'warning') return acc + 0.5;
            return acc;
          }, 0) /
            devices.length) *
            1000
        ) / 10;

  const hasUnhealthyOrUnlinked =
    devices.length >= 2 || devices.some((d) => d.status !== 'online');

  const connectionAvailabilityPct =
    links.length === 0
      ? hasUnhealthyOrUnlinked
        ? 0
        : deviceAvailabilityPct
      : Math.round(
          (links.reduce((acc, l) => {
            if (l.status === 'active') return acc + 1;
            if (l.status === 'degraded') return acc + 0.5;
            return acc;
          }, 0) /
            links.length) *
            1000
        ) / 10;

  // Equal weight: 50% Device Availability + 50% Connection Availability
  const score = Math.round((deviceAvailabilityPct * 0.5 + connectionAvailabilityPct * 0.5) * 10) / 10;

  if (score >= 95) {
    return {
      score,
      deviceAvailabilityPct,
      connectionAvailabilityPct,
      level: 'Excellent',
      color: '#0F2A4A',
      textColorClass: 'text-[#0F2A4A]',
      bgTintClass: 'bg-[#E2E8F0] text-[#0F2A4A]',
      isEmpty: false,
    };
  }
  if (score >= 85) {
    return {
      score,
      deviceAvailabilityPct,
      connectionAvailabilityPct,
      level: 'Good',
      color: '#047857',
      textColorClass: 'text-[#047857]',
      bgTintClass: 'bg-[#ECFDF5] text-[#065F46]',
      isEmpty: false,
    };
  }
  if (score >= 70) {
    return {
      score,
      deviceAvailabilityPct,
      connectionAvailabilityPct,
      level: 'Fair',
      color: '#0F766E',
      textColorClass: 'text-[#115E59]',
      bgTintClass: 'bg-[#F0FDFA] text-[#134E4A]',
      isEmpty: false,
    };
  }
  if (score >= 50) {
    return {
      score,
      deviceAvailabilityPct,
      connectionAvailabilityPct,
      level: 'Poor',
      color: '#BE123C',
      textColorClass: 'text-[#BE123C]',
      bgTintClass: 'bg-[#FFF1F2] text-[#9F1239]',
      isEmpty: false,
    };
  }
  return {
    score,
    deviceAvailabilityPct,
    connectionAvailabilityPct,
    level: 'Critical',
    color: '#B91C1C',
    textColorClass: 'text-[#B91C1C]',
    bgTintClass: 'bg-[#FEF2F2] text-[#991B1B]',
    isEmpty: false,
  };
}

interface NetworkContextValue {
  // Navigation & UI coordination
  activeModule: ActiveModule;
  setActiveModule: (module: ActiveModule) => void;
  focusedDeviceId: string | null;
  setFocusedDeviceId: (id: string | null) => void;
  topologyStatusFilter: DeviceStatus | 'all';
  setTopologyStatusFilter: (status: DeviceStatus | 'all') => void;
  openTopologyWithDevice: (deviceId: string) => void;
  openTopologyWithStatus: (status: DeviceStatus) => void;

  // Core shared simulation state
  devices: NetworkDevice[];
  links: NetworkLink[];
  faults: FaultRecord[];
  recoveries: RecoveryAttempt[];
  activities: ActivityLogEntry[];
  loginLogs: LoginLogEntry[];
  alerts: AlertNotification[];
  health: HealthClassification;
  trafficSeries: TrafficSample[];

  // Refresh & date range
  dateRange: DateRangePreset;
  setDateRange: (range: DateRangePreset) => void;
  customStartDate: string;
  customEndDate: string;
  setCustomDateRange: (start: string, end: string) => void;
  isRefreshing: boolean;
  triggerManualRefresh: () => void;

  // User role, auth, password, preferences, widgets
  role: UserRole;
  isAuthenticated: boolean;
  passwordCustomized: Record<UserRole, boolean>;
  signIn: (email: string, password: string) => { ok: boolean; error?: string };
  signOut: () => void;
  changePassword: (currentPassword: string, newPassword: string) => { ok: boolean; error?: string };
  userProfile: UserProfile;
  permissions: (typeof ROLE_PERMISSIONS)[UserRole];
  timeFormat: '12h' | '24h';
  widgetVisibility: DashboardWidgetVisibility;
  toggleWidget: (key: keyof DashboardWidgetVisibility) => void;
  resetWidgets: () => void;

  // Simulation actions
  simulateRandomFault: () => void;
  triggerDeviceFault: (
    deviceId: string,
    options?: { severity?: FaultSeverity; note?: string }
  ) => void;
  triggerLinkFault: (
    linkId: string,
    options?: { severity?: FaultSeverity; note?: string }
  ) => void;
  restoreDevice: (deviceId: string) => void;
  restoreLink: (linkId: string) => void;
  runQuickRecovery: (faultId: string, algorithm?: 'dijkstra' | 'bfs') => void;
  restoreAllFaults: () => {
    restoredDevices: number;
    restoredLinks: number;
    resolvedFaults: number;
    isolatedDevices: NetworkDevice[];
  };
  connectIsolatedDeviceToNearest: (deviceId: string) => {
    ok: boolean;
    targetName?: string;
    reason?: string;
  };
  recordComparisonRun: (params: {
    sourceId: string;
    destinationId: string;
    dijkstra: PathResult;
    bfs: PathResult;
  }) => void;
  resetSimulation: () => void;

  // Pathfinding helper for active fault overlay
  activeRouteAnalysis: {
    faultId: string;
    sourceId: string;
    targetId: string;
    originalPath: PathResult;
    alternativeDijkstra: PathResult;
    alternativeBfs: PathResult;
  } | null;

  // Phase 2: Network Designer & Saved Designs
  savedDesigns: NetworkDesign[];
  activeDesignId: string | null;
  activeDesignName: string;
  saveDesign: (
    nextDevices: NetworkDevice[],
    nextLinks: NetworkLink[],
    designName: string,
    options?: { saveAsNew?: boolean; silent?: boolean }
  ) => boolean;
  loadDesign: (designId: string) => void;
  deleteDesign: (designId: string) => void;
  arrangeByDepartment: () => void;

  // Phase 2: Device Manager CRUD
  addDevice: (
    input: Omit<NetworkDevice, 'createdAt' | 'portsUsed' | 'uptimePct' | 'uptimeDuration' | 'trafficInMbps' | 'trafficOutMbps' | 'x' | 'y'> & {
      x?: number;
      y?: number;
    }
  ) => { ok: boolean; error?: string };
  updateDevice: (
    originalId: string,
    updates: Partial<NetworkDevice>
  ) => { ok: boolean; error?: string };
  deleteDevice: (deviceId: string) => void;

  // Phase 2: Unsaved changes guard for Network Designer
  designerDirty: boolean;
  setDesignerDirty: (dirty: boolean) => void;
  pendingModule: ActiveModule | null;
  cancelPendingModule: () => void;
  confirmDiscardAndNavigate: () => void;
  confirmSaveAndNavigate: () => void;
  registerDesignerSaveHandler: (handler: (() => boolean) | null) => void;

  // Notifications & toasts
  alertDrawerOpen: boolean;
  setAlertDrawerOpen: (open: boolean) => void;
  markAlertRead: (id: string) => void;
  markAllAlertsRead: () => void;
  dismissCriticalBanner: () => void;
  criticalBannerDismissed: boolean;
  toasts: ToastItem[];
  dismissToast: (id: string) => void;
  pushToast: (tone: ToastItem['tone'], title: string, message: string) => void;
}

const NetworkContext = createContext<NetworkContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
}

const DEFAULT_DEVICE_TRAFFIC: Record<NetworkDevice['type'], { inM: number; outM: number }> = {
  router: { inM: 420, outM: 390 },
  switch: { inM: 280, outM: 260 },
  server: { inM: 310, outM: 340 },
  access_point: { inM: 145, outM: 120 },
  computer: { inM: 75, outM: 60 },
};

const DEVICE_TYPE_NAMES: Record<NetworkDevice['type'], string> = {
  router: 'Router',
  switch: 'Switch',
  server: 'Server',
  access_point: 'Access Point',
  computer: 'Computer',
};

export function findNearestConnectionTarget(
  isolated: NetworkDevice,
  allDevices: NetworkDevice[]
): { target: NetworkDevice; sameDepartment: boolean; reason: string } | null {
  const others = allDevices.filter((d) => d.id !== isolated.id);
  if (others.length === 0) return null;

  const activeOthers = others.filter((d) => d.status !== 'offline');
  const pool = activeOthers.length > 0 ? activeOthers : others;

  const preferredTypes: NetworkDevice['type'][] =
    isolated.type === 'switch' || isolated.type === 'router'
      ? ['router', 'switch']
      : ['switch', 'router'];

  const dist = (a: NetworkDevice, b: NetworkDevice) =>
    Math.hypot(a.x - b.x, a.y - b.y);

  const pickNearest = (list: NetworkDevice[]) =>
    [...list].sort((a, b) => dist(isolated, a) - dist(isolated, b))[0] ?? null;

  const sameDept = pool.filter((d) => d.department === isolated.department);
  const sameDeptPreferred = sameDept.filter((d) => preferredTypes.includes(d.type));
  if (sameDeptPreferred.length > 0) {
    const target = pickNearest(sameDeptPreferred)!;
    return {
      target,
      sameDepartment: true,
      reason: `Nearest ${DEVICE_TYPE_NAMES[target.type]} in ${target.department}`,
    };
  }

  if (sameDept.length > 0) {
    const target = pickNearest(sameDept)!;
    return {
      target,
      sameDepartment: true,
      reason: `Nearest ${DEVICE_TYPE_NAMES[target.type]} in ${target.department}`,
    };
  }

  const anyPreferred = pool.filter((d) => preferredTypes.includes(d.type));
  if (anyPreferred.length > 0) {
    const target = pickNearest(anyPreferred)!;
    return {
      target,
      sameDepartment: false,
      reason: `Nearest ${DEVICE_TYPE_NAMES[target.type]} (${target.department})`,
    };
  }

  const target = pickNearest(pool)!;
  return {
    target,
    sameDepartment: false,
    reason: `Nearest ${DEVICE_TYPE_NAMES[target.type]} (${target.department})`,
  };
}

interface ConnectivityReconcileResult {
  devices: NetworkDevice[];
  newFaults: FaultRecord[];
  newAlerts: AlertNotification[];
  newActivities: ActivityLogEntry[];
  resolvedFaultIds: Set<string>;
  newlyIsolatedDevices: NetworkDevice[];
  reconnectedDevices: NetworkDevice[];
}

function reconcileConnectivity(params: {
  nextDevices: NetworkDevice[];
  nextLinks: NetworkLink[];
  prevLinks: NetworkLink[];
  existingFaults: FaultRecord[];
  actorName: string;
  actorRole: UserRole;
  timestamp: string;
  forceFlagSingleIfUnlinked?: boolean;
}): ConnectivityReconcileResult {
  const {
    nextDevices,
    nextLinks,
    prevLinks,
    existingFaults,
    actorName,
    actorRole,
    timestamp,
    forceFlagSingleIfUnlinked = false,
  } = params;

  const deviceMap = new Map(nextDevices.map((d) => [d.id, d]));
  const activeDegree = new Map<string, number>();
  const totalDegree = new Map<string, number>();

  for (const l of nextLinks) {
    const src = deviceMap.get(l.sourceId);
    const dst = deviceMap.get(l.targetId);
    if (!src || !dst) continue;
    totalDegree.set(l.sourceId, (totalDegree.get(l.sourceId) ?? 0) + 1);
    totalDegree.set(l.targetId, (totalDegree.get(l.targetId) ?? 0) + 1);
    if (l.status !== 'failed' && src.status !== 'offline' && dst.status !== 'offline') {
      activeDegree.set(l.sourceId, (activeDegree.get(l.sourceId) ?? 0) + 1);
      activeDegree.set(l.targetId, (activeDegree.get(l.targetId) ?? 0) + 1);
    }
  }

  const prevLinkedIds = new Set<string>();
  for (const l of prevLinks) {
    prevLinkedIds.add(l.sourceId);
    prevLinkedIds.add(l.targetId);
  }

  const newFaults: FaultRecord[] = [];
  const newAlerts: AlertNotification[] = [];
  const newActivities: ActivityLogEntry[] = [];
  const resolvedFaultIds = new Set<string>();
  const newlyIsolatedDevices: NetworkDevice[] = [];
  const reconnectedDevices: NetworkDevice[] = [];

  for (const f of existingFaults) {
    if (
      f.status !== 'resolved' &&
      f.affectedComponentKind === 'device' &&
      !deviceMap.has(f.affectedComponentId)
    ) {
      resolvedFaultIds.add(f.id);
    }
  }

  const updatedDevices = nextDevices.map((d) => {
    const activeCount = activeDegree.get(d.id) ?? 0;
    const totalCount = totalDegree.get(d.id) ?? 0;
    const portsUsed = Math.min(d.portsTotal, totalCount);

    if (d.status === 'offline') {
      return { ...d, portsUsed };
    }

    const openIsolationFaults = existingFaults.filter(
      (f) =>
        f.status !== 'resolved' &&
        f.affectedComponentId === d.id &&
        f.description.startsWith('Connectivity lost:')
    );

    const shouldIsolate =
      activeCount === 0 &&
      (prevLinkedIds.has(d.id) || nextDevices.length >= 2 || forceFlagSingleIfUnlinked);

    if (shouldIsolate) {
      const updated: NetworkDevice = {
        ...d,
        status: 'warning',
        trafficInMbps: 0,
        trafficOutMbps: 0,
        portsUsed,
      };

      if (openIsolationFaults.length === 0) {
        newlyIsolatedDevices.push(updated);
        const severity: FaultSeverity =
          d.type === 'router' || d.type === 'switch' || d.type === 'server' ? 'high' : 'medium';
        const faultId = makeId('FLT-2026');
        newFaults.push({
          id: faultId,
          type: 'link_failure',
          affectedComponentId: d.id,
          affectedComponentName: d.name,
          affectedComponentKind: 'device',
          department: d.department,
          severity,
          description: `Connectivity lost: ${d.name} (${d.id}) is isolated with no active network connections.`,
          status: 'active',
          createdAt: timestamp,
          isSeedData: false,
        });
        newAlerts.push({
          id: makeId('ALR'),
          severity,
          title: `Device Isolated: ${d.name}`,
          message: `${d.id} in ${d.department} has 0 active links and was flagged as Warning.`,
          relatedFaultId: faultId,
          relatedComponentId: d.id,
          read: false,
          createdAt: timestamp,
        });
        newActivities.push({
          id: makeId('ACT'),
          category: 'fault',
          title: `Connectivity warning on ${d.name}`,
          description: `${d.id} lost all active connections and entered Warning (isolated) state.`,
          relatedEntityId: d.id,
          relatedEntityName: d.name,
          actorName,
          actorRole,
          tone: 'amber',
          timestamp,
          isSeedData: false,
        });
      }
      return updated;
    }

    if (
      activeCount > 0 &&
      d.status === 'warning' &&
      (openIsolationFaults.length > 0 || (d.trafficInMbps === 0 && d.trafficOutMbps === 0))
    ) {
      for (const f of openIsolationFaults) {
        resolvedFaultIds.add(f.id);
      }
      const traffic = DEFAULT_DEVICE_TRAFFIC[d.type];
      const restored: NetworkDevice = {
        ...d,
        status: 'online',
        trafficInMbps: d.trafficInMbps > 0 ? d.trafficInMbps : traffic.inM,
        trafficOutMbps: d.trafficOutMbps > 0 ? d.trafficOutMbps : traffic.outM,
        portsUsed,
      };
      reconnectedDevices.push(restored);
      newActivities.push({
        id: makeId('ACT'),
        category: 'recovery',
        title: `Connectivity restored on ${d.name}`,
        description: `${d.id} reconnected with ${activeCount} active link(s) and returned to Online status.`,
        relatedEntityId: d.id,
        relatedEntityName: d.name,
        actorName,
        actorRole,
        tone: 'emerald',
        timestamp,
        isSeedData: false,
      });
      return restored;
    }

    return { ...d, portsUsed };
  });

  return {
    devices: updatedDevices,
    newFaults,
    newAlerts,
    newActivities,
    resolvedFaultIds,
    newlyIsolatedDevices,
    reconnectedDevices,
  };
}

function buildTrafficSeries(devices: NetworkDevice[], tickSeed: number): TrafficSample[] {
  if (devices.length === 0) return [];
  const activeIn = devices
    .filter((d) => d.status !== 'offline')
    .reduce((sum, d) => sum + d.trafficInMbps, 0);
  const activeOut = devices
    .filter((d) => d.status !== 'offline')
    .reduce((sum, d) => sum + d.trafficOutMbps, 0);

  const labels = ['08:00', '09:30', '11:00', '12:30', '14:00', '15:30', '17:00', 'Now'];
  const curveFactors = [0.62, 0.78, 0.94, 0.88, 1.02, 0.96, 0.84, 1.0];

  return labels.map((label, idx) => {
    const jitter = idx === labels.length - 1 ? 1 + Math.sin(tickSeed * 1.3) * 0.03 : 1 + Math.cos(idx + tickSeed * 0.4) * 0.02;
    const incomingMbps = Math.round(activeIn * curveFactors[idx] * jitter);
    const outgoingMbps = Math.round(activeOut * curveFactors[idx] * jitter);
    const capacity = Math.max(1, devices.length * 600);
    const utilizationPct = Math.min(98, Math.round(((incomingMbps + outgoingMbps) / capacity) * 100));
    return { label, incomingMbps, outgoingMbps, utilizationPct };
  });
}

export function NetworkProvider({ children }: { children: React.ReactNode }) {
  const initial = useMemo(() => loadInitialState(), []);

  const [devices, setDevices] = useState<NetworkDevice[]>(initial.devices);
  const [links, setLinks] = useState<NetworkLink[]>(initial.links);
  const [faults, setFaults] = useState<FaultRecord[]>(initial.faults);
  const [recoveries, setRecoveries] = useState<RecoveryAttempt[]>(initial.recoveries);
  const [activities, setActivities] = useState<ActivityLogEntry[]>(initial.activities);
  const [loginLogs, setLoginLogs] = useState<LoginLogEntry[]>(initial.loginLogs);
  const [alerts, setAlerts] = useState<AlertNotification[]>(initial.alerts);
  const [savedDesigns, setSavedDesigns] = useState<NetworkDesign[]>(initial.savedDesigns);
  const [activeDesignId, setActiveDesignId] = useState<string | null>(initial.activeDesignId);
  const [activeDesignName, setActiveDesignName] = useState<string>(initial.activeDesignName);
  const [role, setRoleState] = useState<UserRole>(initial.role);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(initial.isAuthenticated);
  const [passwordHashes, setPasswordHashes] = useState<Record<UserRole, string>>(
    initial.passwordHashes
  );
  const [passwordCustomized, setPasswordCustomized] = useState<Record<UserRole, boolean>>(
    initial.passwordCustomized
  );
  const [timeFormat] = useState<'12h' | '24h'>(initial.timeFormat);
  const [widgetVisibility, setWidgetVisibility] = useState<DashboardWidgetVisibility>(
    initial.widgetVisibility
  );

  const [activeModule, setActiveModuleState] = useState<ActiveModule>('dashboard');
  const [designerDirty, setDesignerDirty] = useState<boolean>(false);
  const [pendingModule, setPendingModule] = useState<ActiveModule | null>(null);
  const designerSaveHandlerRef = useRef<(() => boolean) | null>(null);

  const [focusedDeviceId, setFocusedDeviceId] = useState<string | null>(null);
  const [topologyStatusFilter, setTopologyStatusFilter] = useState<DeviceStatus | 'all'>('all');

  const [dateRange, setDateRange] = useState<DateRangePreset>('last_30_days');
  const [customStartDate, setCustomStartDate] = useState<string>(
    new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10)
  );
  const [customEndDate, setCustomEndDate] = useState<string>(new Date().toISOString().slice(0, 10));

  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [refreshTick, setRefreshTick] = useState<number>(0);

  const [alertDrawerOpen, setAlertDrawerOpen] = useState<boolean>(false);
  const [criticalBannerDismissed, setCriticalBannerDismissed] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const userProfile = ROLE_PROFILES[role];
  const permissions = ROLE_PERMISSIONS[role];

  // Guarded module switch so unsaved Network Designer changes prompt Save / Discard / Cancel
  const setActiveModule = useCallback(
    (next: ActiveModule) => {
      if (next === activeModule) return;
      if (activeModule === 'designer' && designerDirty) {
        setPendingModule(next);
        return;
      }
      setActiveModuleState(next);
    },
    [activeModule, designerDirty]
  );

  const cancelPendingModule = useCallback(() => {
    setPendingModule(null);
  }, []);

  const confirmDiscardAndNavigate = useCallback(() => {
    const target = pendingModule;
    setDesignerDirty(false);
    setPendingModule(null);
    if (target) setActiveModuleState(target);
  }, [pendingModule]);

  const registerDesignerSaveHandler = useCallback((handler: (() => boolean) | null) => {
    designerSaveHandlerRef.current = handler;
  }, []);

  const confirmSaveAndNavigate = useCallback(() => {
    const target = pendingModule;
    const saved = designerSaveHandlerRef.current ? designerSaveHandlerRef.current() : true;
    if (saved) {
      setDesignerDirty(false);
      setPendingModule(null);
      if (target) setActiveModuleState(target);
    }
  }, [pendingModule]);

  // Persist to localStorage whenever core simulation data changes
  useEffect(() => {
    try {
      const payload: PersistedState = {
        devices,
        links,
        faults,
        recoveries,
        activities,
        loginLogs,
        alerts,
        savedDesigns,
        activeDesignId,
        activeDesignName,
        role,
        isAuthenticated,
        passwordHashes,
        passwordCustomized,
        timeFormat,
        widgetVisibility,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota issues
    }
  }, [
    devices,
    links,
    faults,
    recoveries,
    activities,
    loginLogs,
    alerts,
    savedDesigns,
    activeDesignId,
    activeDesignName,
    role,
    isAuthenticated,
    passwordHashes,
    passwordCustomized,
    timeFormat,
    widgetVisibility,
  ]);

  // Reconcile any pre-existing isolated devices from persisted state on initial load
  const reconciledOnMountRef = useRef(false);
  useEffect(() => {
    if (reconciledOnMountRef.current) return;
    reconciledOnMountRef.current = true;
    if (devices.length === 0) return;

    const hadDeletionHistory = activities.some((a) => a.title.startsWith('Deleted device'));
    const timestamp = new Date().toISOString();
    const rec = reconcileConnectivity({
      nextDevices: devices,
      nextLinks: links,
      prevLinks: [],
      existingFaults: faults,
      actorName: userProfile.name,
      actorRole: role,
      timestamp,
      forceFlagSingleIfUnlinked: hadDeletionHistory,
    });

    if (
      rec.newlyIsolatedDevices.length > 0 ||
      rec.reconnectedDevices.length > 0 ||
      rec.resolvedFaultIds.size > 0
    ) {
      setDevices(rec.devices);
      if (rec.newFaults.length > 0 || rec.resolvedFaultIds.size > 0) {
        setFaults((prev) => [
          ...rec.newFaults,
          ...prev.map((f) =>
            rec.resolvedFaultIds.has(f.id) ? { ...f, status: 'resolved' as const, resolvedAt: timestamp } : f
          ),
        ]);
      }
      if (rec.newAlerts.length > 0) {
        setAlerts((prev) => [...rec.newAlerts, ...prev]);
      }
      if (rec.newActivities.length > 0) {
        setActivities((prev) => [...rec.newActivities, ...prev]);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 30-second live refresh ticker
  useEffect(() => {
    const timer = window.setInterval(() => {
      setRefreshTick((t) => t + 1);
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const pushToast = useCallback((tone: ToastItem['tone'], title: string, message: string) => {
    const id = makeId('TST');
    setToasts((prev) => [{ id, tone, title, message }, ...prev].slice(0, 4));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const triggerManualRefresh = useCallback(() => {
    setIsRefreshing(true);
    window.setTimeout(() => {
      setRefreshTick((t) => t + 1);
      setIsRefreshing(false);
    }, 320);
  }, []);

  const signIn = useCallback(
    (emailInput: string, passwordInput: string): { ok: boolean; error?: string } => {
      const normalized = emailInput.trim().toLowerCase();
      if (!normalized || !passwordInput) {
        return { ok: false, error: 'Enter both email and password.' };
      }

      let matchedRole: UserRole | null = null;
      if (normalized === ROLE_PROFILES.admin.email.toLowerCase()) {
        matchedRole = 'admin';
      } else if (
        normalized === ROLE_PROFILES.viewer.email.toLowerCase() ||
        normalized === 'viewer@campusnet.edu'
      ) {
        matchedRole = 'viewer';
      } else if (normalized === ROLE_PROFILES.network_manager.email.toLowerCase()) {
        matchedRole = 'network_manager';
      } else if (normalized === ROLE_PROFILES.technician.email.toLowerCase()) {
        matchedRole = 'technician';
      }

      if (!matchedRole) {
        return { ok: false, error: 'Account not found. Use an Admin or Viewer email.' };
      }

      if (hashPasswordLocal(passwordInput) !== passwordHashes[matchedRole]) {
        return { ok: false, error: 'Incorrect password. Please try again.' };
      }

      const profile = ROLE_PROFILES[matchedRole];
      setRoleState(matchedRole);
      setIsAuthenticated(true);
      setActiveModuleState('dashboard');
      setLoginLogs((prev) => [
        {
          id: makeId('LOG'),
          userName: profile.name,
          email: profile.email,
          role: matchedRole!,
          roleLabel: ROLE_PERMISSIONS[matchedRole!].label,
          timestamp: new Date().toISOString(),
        },
        ...prev,
      ]);
      pushToast(
        'emerald',
        `Signed in as ${ROLE_PERMISSIONS[matchedRole].label}`,
        `Welcome back, ${profile.name}.`
      );
      return { ok: true };
    },
    [passwordHashes, pushToast]
  );

  const signOut = useCallback(() => {
    setAlertDrawerOpen(false);
    setIsAuthenticated(false);
    pushToast('blue', 'Signed Out', 'You have been signed out of CampusNet.');
  }, [pushToast]);

  const changePassword = useCallback(
    (currentPassword: string, newPassword: string): { ok: boolean; error?: string } => {
      if (!currentPassword) {
        return { ok: false, error: 'Enter your current password.' };
      }
      if (hashPasswordLocal(currentPassword) !== passwordHashes[role]) {
        return { ok: false, error: 'Current password is incorrect.' };
      }
      if (newPassword.length < 6) {
        return { ok: false, error: 'New password must be at least 6 characters.' };
      }
      if (newPassword === currentPassword) {
        return { ok: false, error: 'New password must be different from the current password.' };
      }

      setPasswordHashes((prev) => ({
        ...prev,
        [role]: hashPasswordLocal(newPassword),
      }));
      setPasswordCustomized((prev) => ({
        ...prev,
        [role]: true,
      }));
      pushToast(
        'emerald',
        'Password Updated',
        `Password changed for ${ROLE_PROFILES[role].name} (${ROLE_PERMISSIONS[role].label}).`
      );
      return { ok: true };
    },
    [passwordHashes, pushToast, role]
  );

  const toggleWidget = useCallback((key: keyof DashboardWidgetVisibility) => {
    setWidgetVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const resetWidgets = useCallback(() => {
    setWidgetVisibility(DEFAULT_WIDGET_VISIBILITY);
  }, []);

  const setCustomDateRange = useCallback((start: string, end: string) => {
    setCustomStartDate(start);
    setCustomEndDate(end);
    setDateRange('custom');
  }, []);

  const openTopologyWithDevice = useCallback((deviceId: string) => {
    setFocusedDeviceId(deviceId);
    setTopologyStatusFilter('all');
    setActiveModule('topology');
  }, []);

  const openTopologyWithStatus = useCallback((status: DeviceStatus) => {
    setFocusedDeviceId(null);
    setTopologyStatusFilter(status);
    setActiveModule('topology');
  }, []);

  const triggerDeviceFault = useCallback(
    (deviceId: string, options?: { severity?: FaultSeverity; note?: string }) => {
      if (!permissions.canSimulateFault) {
        pushToast(
          'amber',
          'Permission Required',
          `${permissions.label} role cannot inject simulated faults. Switch to Admin or Network Manager.`
        );
        return;
      }

      const target = devices.find((d) => d.id === deviceId);
      if (!target) return;
      if (target.status === 'offline') {
        pushToast('amber', 'Already Offline', `${target.name} already has an active outage.`);
        return;
      }

      const faultTypeMap: Record<NetworkDevice['type'], FaultType> = {
        router: 'router_failure',
        switch: 'switch_failure',
        server: 'server_failure',
        access_point: 'ap_failure',
        computer: 'switch_failure',
      };

      const severityMap: Record<NetworkDevice['type'], FaultSeverity> = {
        router: 'critical',
        switch: 'critical',
        server: 'high',
        access_point: 'medium',
        computer: 'low',
      };

      const severity = options?.severity ?? severityMap[target.type];
      const faultId = makeId('FLT-2026');
      const timestamp = new Date().toISOString();

      // Determine real neighbor endpoints from the current topology for path analysis
      const incidentLinks = links.filter(
        (l) => l.sourceId === deviceId || l.targetId === deviceId
      );
      const neighborIds = Array.from(
        new Set(
          incidentLinks.map((l) => (l.sourceId === deviceId ? l.targetId : l.sourceId))
        )
      );
      const dynamicSourceId = neighborIds[0];
      const dynamicTargetId = neighborIds[1];

      const rawNextDevices = devices.map((d) =>
        d.id === deviceId
          ? { ...d, status: 'offline' as const, trafficInMbps: 0, trafficOutMbps: 0 }
          : d
      );

      const rawNextLinks = links.map((l) =>
        l.sourceId === deviceId || l.targetId === deviceId
          ? { ...l, status: 'failed' as const, utilizationPct: 0 }
          : l
      );

      const rec = reconcileConnectivity({
        nextDevices: rawNextDevices,
        nextLinks: rawNextLinks,
        prevLinks: links,
        existingFaults: faults,
        actorName: userProfile.name,
        actorRole: role,
        timestamp,
      });

      setDevices(rec.devices);
      setLinks(rawNextLinks);

      const isolatedSuffix =
        rec.newlyIsolatedDevices.length > 0
          ? ` ${rec.newlyIsolatedDevices.length} downstream device(s) isolated.`
          : '';
      const customNote = options?.note?.trim();

      const newFault: FaultRecord = {
        id: faultId,
        type: faultTypeMap[target.type],
        affectedComponentId: target.id,
        affectedComponentName: target.name,
        affectedComponentKind: 'device',
        department: target.department,
        severity,
        description:
          customNote ||
          `Simulated ${target.type.replace('_', ' ')} outage on ${target.name} (${target.ip}); ${incidentLinks.length} connected link(s) impacted.${isolatedSuffix}`,
        status: 'active',
        createdAt: timestamp,
        isSeedData: false,
        affectedSourceId: dynamicSourceId,
        affectedTargetId: dynamicTargetId,
      };

      setFaults((prev) => [newFault, ...rec.newFaults, ...prev]);

      const newAlert: AlertNotification = {
        id: makeId('ALR'),
        severity,
        title: `${severity === 'critical' ? 'Critical Outage' : 'Device Fault'}: ${target.name}`,
        message: `${target.id} in ${target.department} went offline. ${incidentLinks.length} link(s) disconnected.${isolatedSuffix}`,
        relatedFaultId: faultId,
        relatedComponentId: target.id,
        read: false,
        createdAt: timestamp,
      };
      setAlerts((prev) => [newAlert, ...rec.newAlerts, ...prev]);
      if (severity === 'critical') setCriticalBannerDismissed(false);

      const newActivity: ActivityLogEntry = {
        id: makeId('ACT'),
        category: 'fault',
        title: `Simulated failure on ${target.name}`,
        description: `${target.id} (${target.department}) marked offline; ${incidentLinks.length} adjacent link(s) failed.${isolatedSuffix}`,
        relatedEntityId: target.id,
        relatedEntityName: target.name,
        actorName: userProfile.name,
        actorRole: role,
        tone: severity === 'critical' ? 'red' : 'amber',
        timestamp,
        isSeedData: false,
      };
      setActivities((prev) => [newActivity, ...rec.newActivities, ...prev]);

      pushToast(
        severity === 'critical' ? 'red' : 'amber',
        `Fault Injected: ${target.id}`,
        `${target.name} is offline.${isolatedSuffix || ' Topology and dashboard health updated.'}`
      );
    },
    [devices, faults, links, permissions, pushToast, role, userProfile.name]
  );

  const triggerLinkFault = useCallback(
    (linkId: string, options?: { severity?: FaultSeverity; note?: string }) => {
      if (!permissions.canSimulateFault) {
        pushToast(
          'amber',
          'Permission Required',
          `${permissions.label} role cannot inject simulated faults.`
        );
        return;
      }

      const link = links.find((l) => l.id === linkId);
      if (!link) return;
      if (link.status === 'failed') {
        pushToast('amber', 'Link Already Failed', `${link.id} is already disconnected.`);
        return;
      }

      const src = devices.find((d) => d.id === link.sourceId);
      const dst = devices.find((d) => d.id === link.targetId);
      const isBackbone = link.linkType === 'uplink' || link.linkType === 'fiber';
      const severity: FaultSeverity = options?.severity ?? (isBackbone ? 'critical' : 'high');
      const faultId = makeId('FLT-2026');
      const timestamp = new Date().toISOString();
      const label = `${src?.name ?? link.sourceId} ↔ ${dst?.name ?? link.targetId}`;
      const department: DepartmentName = dst?.department ?? src?.department ?? 'Core Data Center';

      const rawNextLinks = links.map((l) =>
        l.id === linkId ? { ...l, status: 'failed' as const, utilizationPct: 0 } : l
      );

      const rec = reconcileConnectivity({
        nextDevices: devices,
        nextLinks: rawNextLinks,
        prevLinks: links,
        existingFaults: faults,
        actorName: userProfile.name,
        actorRole: role,
        timestamp,
      });

      setDevices(rec.devices);
      setLinks(rawNextLinks);

      const isolatedSuffix =
        rec.newlyIsolatedDevices.length > 0
          ? ` ${rec.newlyIsolatedDevices.length} device(s) isolated.`
          : '';
      const customNote = options?.note?.trim();

      const newFault: FaultRecord = {
        id: faultId,
        type: 'link_failure',
        affectedComponentId: link.id,
        affectedComponentName: label,
        affectedComponentKind: 'link',
        department,
        severity,
        description:
          customNote ||
          `Simulated ${link.linkType} disconnection on ${link.id} (${link.sourceId} ↔ ${link.targetId}).${isolatedSuffix}`,
        status: 'active',
        createdAt: timestamp,
        isSeedData: false,
        affectedSourceId: link.sourceId,
        affectedTargetId: link.targetId,
      };
      setFaults((prev) => [newFault, ...rec.newFaults, ...prev]);

      const newAlert: AlertNotification = {
        id: makeId('ALR'),
        severity,
        title: `Link Failure: ${link.id}`,
        message: `${label} disconnected.${isolatedSuffix || ' Click to inspect alternative path on Topology.'}`,
        relatedFaultId: faultId,
        relatedComponentId: link.sourceId,
        read: false,
        createdAt: timestamp,
      };
      setAlerts((prev) => [newAlert, ...rec.newAlerts, ...prev]);
      if (severity === 'critical') setCriticalBannerDismissed(false);

      setActivities((prev) => [
        {
          id: makeId('ACT'),
          category: 'fault',
          title: `Simulated link failure on ${link.id}`,
          description: `Disconnected ${link.sourceId} ↔ ${link.targetId} (cost ${link.cost}, ${link.bandwidthMbps} Mbps).${isolatedSuffix}`,
          relatedEntityId: link.sourceId,
          relatedEntityName: label,
          actorName: userProfile.name,
          actorRole: role,
          tone: 'red',
          timestamp,
          isSeedData: false,
        },
        ...rec.newActivities,
        ...prev,
      ]);

      pushToast(
        'red',
        `Link Disconnected: ${link.id}`,
        `${link.sourceId} ↔ ${link.targetId} failed.${isolatedSuffix || ' Alternative routes recalculated.'}`
      );
    },
    [devices, faults, links, permissions, pushToast, role, userProfile.name]
  );

  const simulateRandomFault = useCallback(() => {
    if (!permissions.canSimulateFault) {
      pushToast(
        'amber',
        'Permission Required',
        `${permissions.label} role cannot simulate network faults.`
      );
      return;
    }

    const eligibleDevices = devices.filter(
      (d) => d.status === 'online' && d.type !== 'computer'
    );
    const eligibleLinks = links.filter((l) => l.status === 'active');

    if (eligibleDevices.length === 0 && eligibleLinks.length === 0) {
      pushToast(
        'amber',
        'No Eligible Active Components',
        'All network devices and links are already affected. Reset the simulation to continue.'
      );
      return;
    }

    // 55% chance of link failure (showcases alternative Dijkstra/BFS paths cleanly!), 45% device failure
    const pickLink =
      eligibleLinks.length > 0 && (eligibleDevices.length === 0 || Math.random() < 0.55);

    if (pickLink) {
      // Prefer backbone/uplink links first so alternative paths are visible right away
      const backbone = eligibleLinks.filter(
        (l) => l.linkType === 'uplink' || l.linkType === 'fiber'
      );
      const pool = backbone.length > 0 ? backbone : eligibleLinks;
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      triggerLinkFault(chosen.id);
    } else {
      const chosen = eligibleDevices[Math.floor(Math.random() * eligibleDevices.length)];
      triggerDeviceFault(chosen.id);
    }
  }, [devices, links, permissions, pushToast, triggerDeviceFault, triggerLinkFault]);

  const restoreDevice = useCallback(
    (deviceId: string) => {
      if (!permissions.canRecoverFault) {
        pushToast('amber', 'Permission Required', `${permissions.label} role cannot restore devices.`);
        return;
      }

      const currentDevice = devices.find((d) => d.id === deviceId);
      if (!currentDevice) return;

      const timestamp = new Date().toISOString();

      const defaultTraffic = DEFAULT_DEVICE_TRAFFIC[currentDevice.type];
      const rawNextDevices = devices.map((d) =>
        d.id === deviceId
          ? {
              ...d,
              status: 'online' as const,
              trafficInMbps: defaultTraffic.inM,
              trafficOutMbps: defaultTraffic.outM,
            }
          : d
      );

      // Re-enable incident links whose opposite endpoint is not offline
      const onlineIds = new Set(
        rawNextDevices.filter((d) => d.status !== 'offline').map((d) => d.id)
      );
      const rawNextLinks = links.map((l) => {
        if (
          (l.sourceId === deviceId || l.targetId === deviceId) &&
          onlineIds.has(l.sourceId) &&
          onlineIds.has(l.targetId)
        ) {
          return {
            ...l,
            status: 'active' as const,
            utilizationPct: 35,
          };
        }
        return l;
      });

      const rec = reconcileConnectivity({
        nextDevices: rawNextDevices,
        nextLinks: rawNextLinks,
        prevLinks: links,
        existingFaults: faults,
        actorName: userProfile.name,
        actorRole: role,
        timestamp,
      });

      setDevices(rec.devices);
      setLinks(rawNextLinks);

      setFaults((prev) =>
        prev.map((f) =>
          (f.affectedComponentId === deviceId || rec.resolvedFaultIds.has(f.id)) &&
          f.status !== 'resolved'
            ? { ...f, status: 'resolved', resolvedAt: timestamp }
            : f
        )
      );

      setActivities((prev) => [
        {
          id: makeId('ACT'),
          category: 'recovery',
          title: `Restored ${currentDevice.name}`,
          description: `${currentDevice.id} returned to online status and adjacent links verified active.`,
          relatedEntityId: currentDevice.id,
          relatedEntityName: currentDevice.name,
          actorName: userProfile.name,
          actorRole: role,
          tone: 'emerald',
          timestamp,
          isSeedData: false,
        },
        ...rec.newActivities,
        ...prev,
      ]);

      pushToast('emerald', `Restored: ${currentDevice.id}`, `${currentDevice.name} is back online.`);
    },
    [devices, faults, links, permissions, pushToast, role, userProfile.name]
  );

  const restoreLink = useCallback(
    (linkId: string) => {
      if (!permissions.canRecoverFault) {
        pushToast('amber', 'Permission Required', `${permissions.label} role cannot restore links.`);
        return;
      }

      const link = links.find((l) => l.id === linkId);
      if (!link) return;

      const src = devices.find((d) => d.id === link.sourceId);
      const dst = devices.find((d) => d.id === link.targetId);
      if (src?.status === 'offline' || dst?.status === 'offline') {
        pushToast(
          'amber',
          'Endpoint Offline',
          'Restore the offline endpoint device first before reactivating this link.'
        );
        return;
      }

      const timestamp = new Date().toISOString();

      const rawNextLinks = links.map((l) =>
        l.id === linkId
          ? {
              ...l,
              status: 'active' as const,
              utilizationPct: 35,
            }
          : l
      );

      const rec = reconcileConnectivity({
        nextDevices: devices,
        nextLinks: rawNextLinks,
        prevLinks: links,
        existingFaults: faults,
        actorName: userProfile.name,
        actorRole: role,
        timestamp,
      });

      setDevices(rec.devices);
      setLinks(rawNextLinks);

      setFaults((prev) =>
        prev.map((f) =>
          (f.affectedComponentId === linkId || rec.resolvedFaultIds.has(f.id)) &&
          f.status !== 'resolved'
            ? { ...f, status: 'resolved', resolvedAt: timestamp }
            : f
        )
      );

      setActivities((prev) => [
        {
          id: makeId('ACT'),
          category: 'recovery',
          title: `Restored connection ${link.id}`,
          description: `Verified connectivity between ${link.sourceId} and ${link.targetId}.`,
          relatedEntityId: link.sourceId,
          relatedEntityName: `${link.sourceId} ↔ ${link.targetId}`,
          actorName: userProfile.name,
          actorRole: role,
          tone: 'emerald',
          timestamp,
          isSeedData: false,
        },
        ...rec.newActivities,
        ...prev,
      ]);

      pushToast('emerald', `Link Restored: ${link.id}`, `${link.sourceId} ↔ ${link.targetId} is active.`);
    },
    [devices, faults, links, permissions, pushToast, role, userProfile.name]
  );

  const runQuickRecovery = useCallback(
    (faultId: string, algorithm: 'dijkstra' | 'bfs' = 'dijkstra') => {
      if (!permissions.canRecoverFault) {
        pushToast(
          'amber',
          'Permission Required',
          `${permissions.label} role does not have recovery execution permissions.`
        );
        return;
      }

      const fault = faults.find((f) => f.id === faultId);
      if (!fault || fault.status === 'resolved') return;

      const sourceId = fault.affectedSourceId ?? fault.affectedComponentId;
      const targetId = fault.affectedTargetId ?? fault.affectedComponentId;
      const pathRes =
        algorithm === 'dijkstra'
          ? runDijkstra(devices, links, sourceId, targetId, false)
          : runBFS(devices, links, sourceId, targetId, false);

      const timestamp = new Date().toISOString();
      const attemptId = makeId('REC');

      if (fault.affectedComponentKind === 'link') {
        // Verify alternative path exists OR restore the link
        const verified = pathRes.found;
        const attempt: RecoveryAttempt = {
          id: attemptId,
          faultId: fault.id,
          algorithm,
          sourceId,
          destinationId: targetId,
          routeNodeIds: pathRes.nodeIds,
          routeLinkIds: pathRes.linkIds,
          pathCost: pathRes.totalCost,
          hops: pathRes.hops,
          executionTimeMs: pathRes.executionTimeMs,
          durationSec: Number((2.2 + pathRes.hops * 0.8).toFixed(1)),
          status: verified ? 'successful' : 'failed',
          verified,
          timestamp,
          isSeedData: false,
        };
        setRecoveries((prev) => [attempt, ...prev]);

        if (verified) {
          restoreLink(fault.affectedComponentId);
          pushToast(
            'emerald',
            `Recovery Verified (${algorithm.toUpperCase()})`,
            `Alternative path found (${pathRes.hops} hops, cost ${pathRes.totalCost}) and ${fault.affectedComponentId} restored.`
          );
        } else {
          setActivities((prev) => [
            {
              id: makeId('ACT'),
              category: 'recovery',
              title: `No alternative path for ${fault.affectedComponentId}`,
              description: `${algorithm.toUpperCase()} verified zero reachable paths between ${sourceId} and ${targetId}.`,
              relatedEntityId: fault.affectedComponentId,
              relatedEntityName: fault.affectedComponentName,
              actorName: userProfile.name,
              actorRole: role,
              tone: 'red',
              timestamp,
              isSeedData: false,
            },
            ...prev,
          ]);
          pushToast(
            'red',
            'No Alternative Path Found',
            `All routes between ${sourceId} and ${targetId} are blocked. Restore a failed node or reset simulation.`
          );
        }
      } else {
        // Device recovery: log recovery record and restore device
        const attempt: RecoveryAttempt = {
          id: attemptId,
          faultId: fault.id,
          algorithm,
          sourceId,
          destinationId: targetId,
          routeNodeIds: pathRes.nodeIds,
          routeLinkIds: pathRes.linkIds,
          pathCost: pathRes.totalCost,
          hops: pathRes.hops,
          executionTimeMs: pathRes.executionTimeMs,
          durationSec: Number((3.1 + Math.max(1, pathRes.hops) * 0.7).toFixed(1)),
          status: 'successful',
          verified: true,
          timestamp,
          isSeedData: false,
        };
        setRecoveries((prev) => [attempt, ...prev]);
        restoreDevice(fault.affectedComponentId);
      }
    },
    [devices, faults, links, permissions, pushToast, restoreDevice, restoreLink, role, userProfile.name]
  );

  const restoreAllFaults = useCallback(() => {
    if (!permissions.canRecoverFault) {
      pushToast(
        'amber',
        'Permission Required',
        `${permissions.label} role cannot restore network faults.`
      );
      return { restoredDevices: 0, restoredLinks: 0, resolvedFaults: 0, isolatedDevices: [] };
    }

    const timestamp = new Date().toISOString();

    // Identify which devices physically have at least one link in the topology
    const linkedIds = new Set<string>();
    for (const l of links) {
      linkedIds.add(l.sourceId);
      linkedIds.add(l.targetId);
    }

    const isolatedUnlinkedDevices = devices.filter((d) => !linkedIds.has(d.id));
    const isolatedIdSet = new Set(isolatedUnlinkedDevices.map((d) => d.id));

    const restorableDevicesCount = devices.filter(
      (d) => d.status !== 'online' && !isolatedIdSet.has(d.id)
    ).length;
    const restorableLinksCount = links.filter((l) => l.status !== 'active').length;
    const resolvableFaults = faults.filter(
      (f) =>
        f.status !== 'resolved' &&
        !(f.affectedComponentKind === 'device' && isolatedIdSet.has(f.affectedComponentId))
    );

    if (
      restorableDevicesCount === 0 &&
      restorableLinksCount === 0 &&
      resolvableFaults.length === 0 &&
      isolatedUnlinkedDevices.length === 0
    ) {
      pushToast('blue', 'Network Healthy', 'There are no active faults to restore.');
      return { restoredDevices: 0, restoredLinks: 0, resolvedFaults: 0, isolatedDevices: [] };
    }

    const nextLinks = links.map((l) =>
      l.status !== 'active'
        ? {
            ...l,
            status: 'active' as const,
            utilizationPct: l.utilizationPct > 0 ? l.utilizationPct : 35,
          }
        : l
    );

    const nextDevices = devices.map((d) => {
      if (isolatedIdSet.has(d.id)) {
        return {
          ...d,
          status: 'warning' as const,
          trafficInMbps: 0,
          trafficOutMbps: 0,
          portsUsed: 0,
        };
      }
      const traffic = DEFAULT_DEVICE_TRAFFIC[d.type];
      return {
        ...d,
        status: 'online' as const,
        trafficInMbps: d.trafficInMbps > 0 ? d.trafficInMbps : traffic.inM,
        trafficOutMbps: d.trafficOutMbps > 0 ? d.trafficOutMbps : traffic.outM,
      };
    });

    const resolvableFaultIds = new Set(resolvableFaults.map((f) => f.id));

    setDevices(nextDevices);
    setLinks(nextLinks);
    setFaults((prev) =>
      prev.map((f) =>
        resolvableFaultIds.has(f.id) ? { ...f, status: 'resolved', resolvedAt: timestamp } : f
      )
    );

    if (resolvableFaults.length > 0) {
      const bulkAttempts: RecoveryAttempt[] = resolvableFaults.map((f) => ({
        id: makeId('REC'),
        faultId: f.id,
        algorithm: 'dijkstra',
        sourceId: f.affectedSourceId ?? f.affectedComponentId,
        destinationId: f.affectedTargetId ?? f.affectedComponentId,
        routeNodeIds: [f.affectedComponentId],
        routeLinkIds: f.affectedComponentKind === 'link' ? [f.affectedComponentId] : [],
        pathCost: 0,
        hops: 0,
        executionTimeMs: 0.1,
        durationSec: 1.0,
        status: 'successful',
        verified: true,
        timestamp,
        isSeedData: false,
      }));
      setRecoveries((prev) => [...bulkAttempts, ...prev]);
    }

    if (isolatedUnlinkedDevices.length === 0) {
      setAlerts((prev) => prev.map((a) => ({ ...a, read: true })));
      setCriticalBannerDismissed(true);
    }

    if (restorableDevicesCount > 0 || restorableLinksCount > 0 || resolvableFaults.length > 0) {
      setActivities((prev) => [
        {
          id: makeId('ACT'),
          category: 'recovery',
          title: 'Restored network faults',
          description: `Resolved ${resolvableFaults.length} fault(s), restored ${restorableDevicesCount} device(s) and ${restorableLinksCount} link(s).${
            isolatedUnlinkedDevices.length > 0
              ? ` ${isolatedUnlinkedDevices.length} unconnected device(s) remain isolated.`
              : ''
          }`,
          actorName: userProfile.name,
          actorRole: role,
          tone: isolatedUnlinkedDevices.length > 0 ? 'amber' : 'emerald',
          timestamp,
          isSeedData: false,
        },
        ...prev,
      ]);
    }

    if (isolatedUnlinkedDevices.length > 0) {
      pushToast(
        'amber',
        `${isolatedUnlinkedDevices.length} Unconnected Device(s) Isolated`,
        `${isolatedUnlinkedDevices
          .map((d) => d.id)
          .join(', ')} has no links — connect to nearest department device or delete it.`
      );
    } else {
      pushToast(
        'emerald',
        'All Faults Restored',
        `Restored ${restorableDevicesCount} device(s), ${restorableLinksCount} link(s), and resolved ${resolvableFaults.length} fault(s).`
      );
    }

    return {
      restoredDevices: restorableDevicesCount,
      restoredLinks: restorableLinksCount,
      resolvedFaults: resolvableFaults.length,
      isolatedDevices: nextDevices.filter((d) => isolatedIdSet.has(d.id)),
    };
  }, [devices, faults, links, permissions, pushToast, role, userProfile.name]);

  const connectIsolatedDeviceToNearest = useCallback(
    (deviceId: string): { ok: boolean; targetName?: string; reason?: string } => {
      if (!permissions.canRecoverFault) {
        pushToast(
          'amber',
          'Permission Required',
          `${permissions.label} role cannot modify network connections.`
        );
        return { ok: false };
      }

      const isolated = devices.find((d) => d.id === deviceId);
      if (!isolated) return { ok: false };

      const match = findNearestConnectionTarget(isolated, devices);
      if (!match) {
        pushToast(
          'amber',
          'No Target Available',
          `No other device exists in the network to connect ${isolated.name}.`
        );
        return { ok: false };
      }

      const { target, reason } = match;
      const isBackbone =
        (isolated.type === 'router' || isolated.type === 'switch') &&
        (target.type === 'router' || target.type === 'switch');

      const newLink: NetworkLink = {
        id: makeId('LNK'),
        sourceId: target.id,
        targetId: isolated.id,
        status: 'active',
        cost: isBackbone ? 4 : 6,
        latencyMs: isBackbone ? 1.5 : 3.2,
        bandwidthMbps: isBackbone ? 10000 : 1000,
        utilizationPct: 24,
        availabilityPct: 99.9,
        linkType: isBackbone ? 'fiber' : 'ethernet',
      };

      const timestamp = new Date().toISOString();
      const nextLinks = [...links, newLink];

      // Ensure target isn't offline when connecting
      const rawNextDevices = devices.map((d) => {
        if (d.id === isolated.id) {
          const traffic = DEFAULT_DEVICE_TRAFFIC[d.type];
          return {
            ...d,
            status: 'online' as const,
            trafficInMbps: d.trafficInMbps > 0 ? d.trafficInMbps : traffic.inM,
            trafficOutMbps: d.trafficOutMbps > 0 ? d.trafficOutMbps : traffic.outM,
          };
        }
        return d;
      });

      const rec = reconcileConnectivity({
        nextDevices: rawNextDevices,
        nextLinks,
        prevLinks: links,
        existingFaults: faults,
        actorName: userProfile.name,
        actorRole: role,
        timestamp,
      });

      setDevices(rec.devices);
      setLinks(nextLinks);
      setFaults((prev) =>
        prev.map((f) =>
          (f.affectedComponentId === isolated.id || rec.resolvedFaultIds.has(f.id)) &&
          f.status !== 'resolved'
            ? { ...f, status: 'resolved', resolvedAt: timestamp }
            : f
        )
      );
      setAlerts((prev) =>
        prev.map((a) => (a.relatedComponentId === isolated.id ? { ...a, read: true } : a))
      );

      setActivities((prev) => [
        {
          id: makeId('ACT'),
          category: 'recovery',
          title: `Auto-connected ${isolated.name} to ${target.name}`,
          description: `Created ${newLink.id} (${reason}) and restored ${isolated.id} to Online status.`,
          relatedEntityId: isolated.id,
          relatedEntityName: isolated.name,
          actorName: userProfile.name,
          actorRole: role,
          tone: 'emerald',
          timestamp,
          isSeedData: false,
        },
        ...prev,
      ]);

      pushToast(
        'emerald',
        `Connected ${isolated.id} → ${target.id}`,
        `${isolated.name} connected to ${target.name} (${reason}) and restored online.`
      );
      return { ok: true, targetName: target.name, reason };
    },
    [devices, faults, links, permissions, pushToast, role, userProfile.name]
  );

  const recordComparisonRun = useCallback(
    (params: {
      sourceId: string;
      destinationId: string;
      dijkstra: PathResult;
      bfs: PathResult;
    }) => {
      const { sourceId, destinationId, dijkstra, bfs } = params;
      const timestamp = new Date().toISOString();
      const summary =
        dijkstra.found && bfs.found
          ? `Dijkstra: cost ${dijkstra.totalCost} (${dijkstra.hops} hops, ${dijkstra.executionTimeMs.toFixed(
              4
            )}ms) vs BFS: ${bfs.hops} hops (cost ${bfs.totalCost}, ${bfs.executionTimeMs.toFixed(
              4
            )}ms).`
          : `No active path found between ${sourceId} and ${destinationId} under current failure state.`;

      setActivities((prev) => [
        {
          id: makeId('ACT'),
          category: 'recovery',
          title: `Algorithm comparison: ${sourceId} → ${destinationId}`,
          description: summary,
          relatedEntityId: sourceId,
          relatedEntityName: `${sourceId} → ${destinationId}`,
          actorName: userProfile.name,
          actorRole: role,
          tone: 'blue',
          timestamp,
          isSeedData: false,
        },
        ...prev,
      ]);
      pushToast('emerald', 'Comparison Recorded', summary);
    },
    [pushToast, role, userProfile.name]
  );

  // Reset simulation: restore saved topology & normal statuses while PRESERVING fault records and activity logs (Spec Section 10)
  const resetSimulation = useCallback(() => {
    if (!permissions.canResetSimulation) {
      pushToast(
        'amber',
        'Permission Required',
        `${permissions.label} role cannot reset the campus simulation.`
      );
      return;
    }

    const timestamp = new Date().toISOString();
    setDevices((prev) =>
      prev.map((d) => {
        const traffic = DEFAULT_DEVICE_TRAFFIC[d.type];
        return {
          ...d,
          status: 'online',
          trafficInMbps: d.trafficInMbps > 0 ? d.trafficInMbps : traffic.inM,
          trafficOutMbps: d.trafficOutMbps > 0 ? d.trafficOutMbps : traffic.outM,
        };
      })
    );
    setLinks((prev) => prev.map((l) => ({ ...l, status: 'active' })));

    // Clear active simulation fault state while PRESERVING all fault history records
    setFaults((prev) =>
      prev.map((f) =>
        f.status !== 'resolved' ? { ...f, status: 'resolved', resolvedAt: timestamp } : f
      )
    );

    setAlerts((prev) => prev.map((a) => ({ ...a, read: true })));
    setCriticalBannerDismissed(true);

    setActivities((prev) => [
      {
        id: makeId('ACT'),
        category: 'system',
        title: 'Simulation reset',
        description: 'Restored devices and links to normal status.',
        actorName: userProfile.name,
        actorRole: role,
        tone: 'emerald',
        timestamp,
        isSeedData: false,
      },
      ...prev,
    ]);

    pushToast(
      'emerald',
      'Simulation Reset',
      'Network statuses restored. History preserved.'
    );
  }, [permissions, pushToast, role, userProfile.name]);

  const markAlertRead = useCallback((id: string) => {
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, read: true } : a)));
  }, []);

  const markAllAlertsRead = useCallback(() => {
    setAlerts((prev) => prev.map((a) => ({ ...a, read: true })));
  }, []);

  const dismissCriticalBanner = useCallback(() => {
    setCriticalBannerDismissed(true);
  }, []);

  const health = useMemo(() => classifyHealth(devices, links), [devices, links]);
  const trafficSeries = useMemo(
    () => buildTrafficSeries(devices, refreshTick),
    [devices, refreshTick]
  );

  // Real-time original vs alternative route analysis for the newest active fault
  const activeRouteAnalysis = useMemo(() => {
    const activeFault = faults.find(
      (f) => f.status === 'active' && f.affectedSourceId && f.affectedTargetId
    );
    if (!activeFault || !activeFault.affectedSourceId || !activeFault.affectedTargetId) {
      return null;
    }

    const sourceId = activeFault.affectedSourceId;
    const targetId = activeFault.affectedTargetId;
    const originalPath = runDijkstra(devices, links, sourceId, targetId, true);
    const alternativeDijkstra = runDijkstra(devices, links, sourceId, targetId, false);
    const alternativeBfs = runBFS(devices, links, sourceId, targetId, false);

    return {
      faultId: activeFault.id,
      sourceId,
      targetId,
      originalPath,
      alternativeDijkstra,
      alternativeBfs,
    };
  }, [devices, faults, links]);

  // Phase 2: Save / Load / Delete Network Design Snapshots
  const saveDesign = useCallback(
    (
      nextDevices: NetworkDevice[],
      nextLinks: NetworkLink[],
      designName: string,
      options?: { saveAsNew?: boolean; silent?: boolean }
    ): boolean => {
      if (!permissions.canEditTopology) {
        pushToast('amber', 'Permission Required', `${permissions.label} role cannot save designs.`);
        return false;
      }

      const trimmedName = designName.trim() || 'Campus Network Design';
      // Sync portsUsed to actual link degree
      const degreeMap = new Map<string, number>();
      for (const l of nextLinks) {
        degreeMap.set(l.sourceId, (degreeMap.get(l.sourceId) ?? 0) + 1);
        degreeMap.set(l.targetId, (degreeMap.get(l.targetId) ?? 0) + 1);
      }
      const syncedDevices = nextDevices.map((d) => ({
        ...d,
        portsUsed: Math.min(d.portsTotal, degreeMap.get(d.id) ?? 0),
      }));

      const timestamp = new Date().toISOString();
      const rec = reconcileConnectivity({
        nextDevices: syncedDevices,
        nextLinks,
        prevLinks: links,
        existingFaults: faults,
        actorName: userProfile.name,
        actorRole: role,
        timestamp,
      });

      const finalDevices = rec.devices;
      setDevices(finalDevices);
      setLinks(nextLinks);
      setActiveDesignName(trimmedName);

      if (rec.newFaults.length > 0 || rec.resolvedFaultIds.size > 0) {
        setFaults((prev) => [
          ...rec.newFaults,
          ...prev.map((f) =>
            rec.resolvedFaultIds.has(f.id)
              ? { ...f, status: 'resolved' as const, resolvedAt: timestamp }
              : f
          ),
        ]);
      }
      if (rec.newAlerts.length > 0) {
        setAlerts((prev) => [...rec.newAlerts, ...prev]);
      }

      const existing = !options?.saveAsNew
        ? savedDesigns.find((s) => s.id === activeDesignId)
        : undefined;

      if (existing) {
        const updated: NetworkDesign = {
          ...existing,
          name: trimmedName,
          version: existing.version + 1,
          devices: finalDevices,
          links: nextLinks,
          savedBy: userProfile.name,
          savedAt: timestamp,
        };
        setSavedDesigns((prev) => prev.map((s) => (s.id === existing.id ? updated : s)));
      } else {
        const newId = makeId('DSN');
        const created: NetworkDesign = {
          id: newId,
          name: trimmedName,
          version: 1,
          devices: finalDevices,
          links: nextLinks,
          savedBy: userProfile.name,
          savedAt: timestamp,
        };
        setSavedDesigns((prev) => [created, ...prev]);
        setActiveDesignId(newId);
      }

      if (!options?.silent) {
        setActivities((prev) => [
          {
            id: makeId('ACT'),
            category: 'topology',
            title: `Saved design "${trimmedName}"`,
            description: `Synced ${finalDevices.length} device(s) and ${nextLinks.length} link(s) across all modules.`,
            actorName: userProfile.name,
            actorRole: role,
            tone: 'emerald',
            timestamp,
            isSeedData: false,
          },
          ...rec.newActivities,
          ...prev,
        ]);
        if (rec.newlyIsolatedDevices.length > 0) {
          pushToast(
            'amber',
            `Design Saved · ${rec.newlyIsolatedDevices.length} Device(s) Isolated`,
            `${rec.newlyIsolatedDevices.map((d) => d.id).join(', ')} ha${
              rec.newlyIsolatedDevices.length === 1 ? 's' : 've'
            } no active links and flagged as Warning.`
          );
        } else {
          pushToast(
            'emerald',
            'Network Design Saved',
            `"${trimmedName}" (${finalDevices.length} devices, ${nextLinks.length} links) synced.`
          );
        }
      } else if (rec.newActivities.length > 0) {
        setActivities((prev) => [...rec.newActivities, ...prev]);
      }
      return true;
    },
    [activeDesignId, faults, links, permissions, pushToast, role, savedDesigns, userProfile.name]
  );

  const loadDesign = useCallback(
    (designId: string) => {
      const found = savedDesigns.find((s) => s.id === designId);
      if (!found) return;
      const timestamp = new Date().toISOString();
      setDevices(found.devices);
      setLinks(found.links);
      setActiveDesignId(found.id);
      setActiveDesignName(found.name);
      setDesignerDirty(false);

      setActivities((prev) => [
        {
          id: makeId('ACT'),
          category: 'topology',
          title: `Loaded design "${found.name}" (v${found.version})`,
          description: `Restored ${found.devices.length} device(s) and ${found.links.length} link(s).`,
          actorName: userProfile.name,
          actorRole: role,
          tone: 'blue',
          timestamp,
          isSeedData: false,
        },
        ...prev,
      ]);

      pushToast(
        'blue',
        'Design Loaded',
        `"${found.name}" v${found.version} synced across Topology, Device Manager, and Dashboard.`
      );
    },
    [pushToast, role, savedDesigns, userProfile.name]
  );

  const deleteDesign = useCallback(
    (designId: string) => {
      if (!permissions.canEditTopology) return;
      const target = savedDesigns.find((s) => s.id === designId);
      if (!target) return;
      setSavedDesigns((prev) => prev.filter((s) => s.id !== designId));
      if (activeDesignId === designId) setActiveDesignId(null);
      pushToast('amber', 'Design Deleted', `Removed saved snapshot "${target.name}".`);
    },
    [activeDesignId, permissions.canEditTopology, pushToast, savedDesigns]
  );

  // Phase 2: Device Manager CRUD with Validation & Referential Integrity
  const addDevice = useCallback(
    (
      input: Omit<
        NetworkDevice,
        'createdAt' | 'portsUsed' | 'uptimePct' | 'uptimeDuration' | 'trafficInMbps' | 'trafficOutMbps' | 'x' | 'y'
      > & { x?: number; y?: number }
    ): { ok: boolean; error?: string } => {
      if (!permissions.canEditTopology) {
        return { ok: false, error: `${permissions.label} role cannot add devices.` };
      }

      const id = input.id.trim().toUpperCase();
      const name = input.name.trim();
      const ip = input.ip.trim();

      if (!id || !name || !ip) {
        return { ok: false, error: 'Device ID, Name, and IP Address are required.' };
      }
      if (!isValidIPv4(ip)) {
        return { ok: false, error: 'Enter a valid IPv4 address (e.g. 10.10.0.1).' };
      }
      if (devices.some((d) => d.id.toLowerCase() === id.toLowerCase())) {
        return { ok: false, error: `Device ID "${id}" already exists.` };
      }
      if (devices.some((d) => d.ip === ip)) {
        return { ok: false, error: `IP address ${ip} is already assigned to another device.` };
      }

      const pos =
        input.x !== undefined && input.y !== undefined
          ? { x: input.x, y: input.y }
          : computeAutoPlacement(devices, input.department);

      const traffic =
        input.status === 'offline' ? { inM: 0, outM: 0 } : DEFAULT_DEVICE_TRAFFIC[input.type];
      const timestamp = new Date().toISOString();

      const created: NetworkDevice = {
        ...input,
        id,
        name,
        ip,
        portsUsed: 0,
        uptimePct: input.status === 'offline' ? 0 : 99.9,
        uptimeDuration: input.status === 'offline' ? 'Down' : '0d 0h 1m',
        trafficInMbps: traffic.inM,
        trafficOutMbps: traffic.outM,
        x: pos.x,
        y: pos.y,
        createdAt: timestamp,
      };

      setDevices((prev) => [...prev, created]);
      setActivities((prev) => [
        {
          id: makeId('ACT'),
          category: 'device',
          title: `Added device ${created.name}`,
          description: `${created.id} (${created.ip}) added to ${created.department}.`,
          relatedEntityId: created.id,
          relatedEntityName: created.name,
          actorName: userProfile.name,
          actorRole: role,
          tone: 'emerald',
          timestamp,
          isSeedData: false,
        },
        ...prev,
      ]);

      pushToast('emerald', `Device Added: ${created.id}`, `${created.name} synced to Topology & Dashboard.`);
      return { ok: true };
    },
    [devices, permissions, pushToast, role, userProfile.name]
  );

  const updateDevice = useCallback(
    (originalId: string, updates: Partial<NetworkDevice>): { ok: boolean; error?: string } => {
      if (!permissions.canEditTopology) {
        return { ok: false, error: `${permissions.label} role cannot edit devices.` };
      }

      const existing = devices.find((d) => d.id === originalId);
      if (!existing) return { ok: false, error: 'Device not found.' };

      const nextId = (updates.id ?? existing.id).trim().toUpperCase();
      const nextName = (updates.name ?? existing.name).trim();
      const nextIp = (updates.ip ?? existing.ip).trim();

      if (!nextId || !nextName || !nextIp) {
        return { ok: false, error: 'Device ID, Name, and IP Address are required.' };
      }
      if (!isValidIPv4(nextIp)) {
        return { ok: false, error: 'Enter a valid IPv4 address.' };
      }
      if (
        nextId !== originalId &&
        devices.some((d) => d.id.toLowerCase() === nextId.toLowerCase())
      ) {
        return { ok: false, error: `Device ID "${nextId}" is already in use.` };
      }
      if (devices.some((d) => d.id !== originalId && d.ip === nextIp)) {
        return { ok: false, error: `IP address ${nextIp} is already assigned.` };
      }

      const timestamp = new Date().toISOString();
      const nextStatus = updates.status ?? existing.status;

      const rawNextDevices = devices.map((d) =>
        d.id === originalId
          ? {
              ...d,
              ...updates,
              id: nextId,
              name: nextName,
              ip: nextIp,
              trafficInMbps:
                nextStatus === 'offline'
                  ? 0
                  : d.trafficInMbps || DEFAULT_DEVICE_TRAFFIC[updates.type ?? d.type].inM,
              trafficOutMbps:
                nextStatus === 'offline'
                  ? 0
                  : d.trafficOutMbps || DEFAULT_DEVICE_TRAFFIC[updates.type ?? d.type].outM,
            }
          : d
      );

      // Maintain referential integrity on links if device ID changed or device went offline
      const rawNextLinks = links.map((l) => {
        const sourceId = l.sourceId === originalId ? nextId : l.sourceId;
        const targetId = l.targetId === originalId ? nextId : l.targetId;
        const touches = sourceId === nextId || targetId === nextId;
        return {
          ...l,
          sourceId,
          targetId,
          status: touches && nextStatus === 'offline' ? ('failed' as const) : l.status,
        };
      });

      const rec = reconcileConnectivity({
        nextDevices: rawNextDevices,
        nextLinks: rawNextLinks,
        prevLinks: links,
        existingFaults: faults,
        actorName: userProfile.name,
        actorRole: role,
        timestamp,
      });

      setDevices(rec.devices);
      setLinks(rawNextLinks);
      if (rec.newFaults.length > 0 || rec.resolvedFaultIds.size > 0) {
        setFaults((prev) => [
          ...rec.newFaults,
          ...prev.map((f) =>
            rec.resolvedFaultIds.has(f.id)
              ? { ...f, status: 'resolved' as const, resolvedAt: timestamp }
              : f
          ),
        ]);
      }
      if (rec.newAlerts.length > 0) {
        setAlerts((prev) => [...rec.newAlerts, ...prev]);
      }

      setActivities((prev) => [
        {
          id: makeId('ACT'),
          category: 'device',
          title: `Updated device ${nextName}`,
          description: `Modified ${nextId} (${nextIp}, ${nextStatus}).`,
          relatedEntityId: nextId,
          relatedEntityName: nextName,
          actorName: userProfile.name,
          actorRole: role,
          tone: 'blue',
          timestamp,
          isSeedData: false,
        },
        ...rec.newActivities,
        ...prev,
      ]);

      pushToast('emerald', `Device Updated: ${nextId}`, `Saved changes to ${nextName}.`);
      return { ok: true };
    },
    [devices, faults, links, permissions, pushToast, role, userProfile.name]
  );

  const deleteDevice = useCallback(
    (deviceId: string) => {
      if (!permissions.canEditTopology) {
        pushToast('amber', 'Permission Required', `${permissions.label} role cannot delete devices.`);
        return;
      }

      const target = devices.find((d) => d.id === deviceId);
      if (!target) return;

      const removedLinksCount = links.filter(
        (l) => l.sourceId === deviceId || l.targetId === deviceId
      ).length;
      const timestamp = new Date().toISOString();

      const remainingDevices = devices.filter((d) => d.id !== deviceId);
      const remainingLinks = links.filter(
        (l) => l.sourceId !== deviceId && l.targetId !== deviceId
      );

      const rec = reconcileConnectivity({
        nextDevices: remainingDevices,
        nextLinks: remainingLinks,
        prevLinks: links,
        existingFaults: faults,
        actorName: userProfile.name,
        actorRole: role,
        timestamp,
      });

      setDevices(rec.devices);
      setLinks(remainingLinks);
      if (rec.newFaults.length > 0 || rec.resolvedFaultIds.size > 0) {
        setFaults((prev) => [
          ...rec.newFaults,
          ...prev.map((f) =>
            rec.resolvedFaultIds.has(f.id)
              ? { ...f, status: 'resolved' as const, resolvedAt: timestamp }
              : f
          ),
        ]);
      }
      if (rec.newAlerts.length > 0) {
        setAlerts((prev) => [...rec.newAlerts, ...prev]);
      }

      setActivities((prev) => [
        {
          id: makeId('ACT'),
          category: 'device',
          title: `Deleted device ${target.name}`,
          description: `Removed ${target.id} and ${removedLinksCount} attached link(s).`,
          relatedEntityId: target.id,
          relatedEntityName: target.name,
          actorName: userProfile.name,
          actorRole: role,
          tone: 'amber',
          timestamp,
          isSeedData: false,
        },
        ...rec.newActivities,
        ...prev,
      ]);

      pushToast(
        'amber',
        `Device Deleted: ${target.id}`,
        rec.newlyIsolatedDevices.length > 0
          ? `Removed ${target.name}; ${rec.newlyIsolatedDevices.length} device(s) lost connectivity and flagged as Warning.`
          : `Removed ${target.name} and ${removedLinksCount} connected link(s).`
      );
    },
    [devices, faults, links, permissions, pushToast, role, userProfile.name]
  );

  const arrangeByDepartment = useCallback(() => {
    if (!permissions.canEditTopology) {
      pushToast('amber', 'Permission Required', `${permissions.label} role cannot rearrange topology.`);
      return;
    }
    if (devices.length === 0) return;

    const arranged = arrangeDevicesByDepartment(devices);
    setDevices(arranged);
    if (activeDesignId) {
      setSavedDesigns((prev) =>
        prev.map((d) => (d.id === activeDesignId ? { ...d, devices: arranged } : d))
      );
    }
    pushToast(
      'emerald',
      'Arranged by Department',
      `Grouped ${arranged.length} device(s) into their assigned campus department zones.`
    );
  }, [activeDesignId, devices, permissions, pushToast]);

  // Memoize the context object so consumer components only re-render when data or callbacks change.
  const value: NetworkContextValue = useMemo(
    () => ({
      activeModule,
      setActiveModule,
      focusedDeviceId,
      setFocusedDeviceId,
      topologyStatusFilter,
      setTopologyStatusFilter,
      openTopologyWithDevice,
      openTopologyWithStatus,
      devices,
      links,
      faults,
      recoveries,
      activities,
      loginLogs,
      alerts,
      health,
      trafficSeries,
      dateRange,
      setDateRange,
      customStartDate,
      customEndDate,
      setCustomDateRange,
      isRefreshing,
      triggerManualRefresh,
      role,
      isAuthenticated,
      passwordCustomized,
      signIn,
      signOut,
      changePassword,
      userProfile,
      permissions,
      timeFormat,
      widgetVisibility,
      toggleWidget,
      resetWidgets,
      simulateRandomFault,
      triggerDeviceFault,
      triggerLinkFault,
      restoreDevice,
      restoreLink,
      runQuickRecovery,
      restoreAllFaults,
      connectIsolatedDeviceToNearest,
      recordComparisonRun,
      resetSimulation,
      activeRouteAnalysis,
      savedDesigns,
      activeDesignId,
      activeDesignName,
      saveDesign,
      loadDesign,
      deleteDesign,
      arrangeByDepartment,
      addDevice,
      updateDevice,
      deleteDevice,
      designerDirty,
      setDesignerDirty,
      pendingModule,
      cancelPendingModule,
      confirmDiscardAndNavigate,
      confirmSaveAndNavigate,
      registerDesignerSaveHandler,
      alertDrawerOpen,
      setAlertDrawerOpen,
      markAlertRead,
      markAllAlertsRead,
      dismissCriticalBanner,
      criticalBannerDismissed,
      toasts,
      dismissToast,
      pushToast,
    }),
    [
      activeModule,
      setActiveModule,
      focusedDeviceId,
      topologyStatusFilter,
      openTopologyWithDevice,
      openTopologyWithStatus,
      devices,
      links,
      faults,
      recoveries,
      activities,
      loginLogs,
      alerts,
      health,
      trafficSeries,
      dateRange,
      customStartDate,
      customEndDate,
      setCustomDateRange,
      isRefreshing,
      triggerManualRefresh,
      role,
      isAuthenticated,
      passwordCustomized,
      signIn,
      signOut,
      changePassword,
      userProfile,
      permissions,
      timeFormat,
      widgetVisibility,
      toggleWidget,
      resetWidgets,
      simulateRandomFault,
      triggerDeviceFault,
      triggerLinkFault,
      restoreDevice,
      restoreLink,
      runQuickRecovery,
      restoreAllFaults,
      connectIsolatedDeviceToNearest,
      recordComparisonRun,
      resetSimulation,
      activeRouteAnalysis,
      savedDesigns,
      activeDesignId,
      activeDesignName,
      saveDesign,
      loadDesign,
      deleteDesign,
      arrangeByDepartment,
      addDevice,
      updateDevice,
      deleteDevice,
      designerDirty,
      pendingModule,
      cancelPendingModule,
      confirmDiscardAndNavigate,
      confirmSaveAndNavigate,
      registerDesignerSaveHandler,
      alertDrawerOpen,
      markAlertRead,
      markAllAlertsRead,
      dismissCriticalBanner,
      criticalBannerDismissed,
      toasts,
      dismissToast,
      pushToast,
    ]
  );

  return <NetworkContext.Provider value={value}>{children}</NetworkContext.Provider>;
}

export function useNetwork() {
  const ctx = useContext(NetworkContext);
  if (!ctx) throw new Error('useNetwork must be used inside NetworkProvider');
  return ctx;
}
