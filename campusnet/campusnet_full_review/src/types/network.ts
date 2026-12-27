export type DeviceType = 'router' | 'switch' | 'server' | 'computer' | 'access_point';
export type DeviceStatus = 'online' | 'warning' | 'offline';
export type LinkStatus = 'active' | 'degraded' | 'failed';
export type FaultSeverity = 'critical' | 'high' | 'medium' | 'low';
export type FaultStatus = 'active' | 'recovering' | 'resolved';
export type FaultType =
  | 'router_failure'
  | 'switch_failure'
  | 'server_failure'
  | 'ap_failure'
  | 'link_failure';

export type DepartmentName =
  | 'Core Data Center'
  | 'Computer Science'
  | 'Engineering Wing'
  | 'Central Library'
  | 'Admin & Hostels';

export type UserRole = 'admin' | 'network_manager' | 'technician' | 'viewer';

export type DateRangePreset =
  | 'today'
  | 'yesterday'
  | 'last_7_days'
  | 'last_30_days'
  | 'last_90_days'
  | 'this_year'
  | 'custom';

export type ActiveModule =
  | 'dashboard'
  | 'topology'
  | 'designer'
  | 'devices'
  | 'faults'
  | 'recovery'
  | 'comparison'
  | 'analytics'
  | 'history'
  | 'activity_logs'
  | 'settings';

export interface NetworkDevice {
  id: string;
  name: string;
  type: DeviceType;
  ip: string;
  department: DepartmentName;
  status: DeviceStatus;
  uptimePct: number;
  uptimeDuration: string;
  portsUsed: number;
  portsTotal: number;
  trafficInMbps: number;
  trafficOutMbps: number;
  x: number;
  y: number;
  model: string;
  description: string;
  createdAt: string;
}

export interface NetworkLink {
  id: string;
  sourceId: string;
  targetId: string;
  status: LinkStatus;
  cost: number;
  latencyMs: number;
  bandwidthMbps: number;
  utilizationPct: number;
  availabilityPct: number;
  linkType: 'fiber' | 'ethernet' | 'uplink';
}

export interface DepartmentZone {
  name: DepartmentName;
  shortLabel: string;
  buildingCode: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FaultRecord {
  id: string;
  type: FaultType;
  affectedComponentId: string;
  affectedComponentName: string;
  affectedComponentKind: 'device' | 'link';
  department: DepartmentName;
  severity: FaultSeverity;
  description: string;
  status: FaultStatus;
  createdAt: string;
  resolvedAt?: string;
  isSeedData: boolean;
  affectedSourceId?: string;
  affectedTargetId?: string;
}

export interface RecoveryAttempt {
  id: string;
  faultId: string;
  algorithm: 'dijkstra' | 'bfs';
  sourceId: string;
  destinationId: string;
  routeNodeIds: string[];
  routeLinkIds: string[];
  pathCost: number;
  hops: number;
  executionTimeMs: number;
  durationSec: number;
  status: 'pending' | 'processing' | 'successful' | 'failed';
  verified: boolean;
  timestamp: string;
  isSeedData: boolean;
}

export interface ActivityLogEntry {
  id: string;
  category: 'fault' | 'recovery' | 'device' | 'topology' | 'system';
  title: string;
  description: string;
  relatedEntityId?: string;
  relatedEntityName?: string;
  actorName: string;
  actorRole: UserRole;
  tone: 'emerald' | 'amber' | 'red' | 'blue' | 'zinc';
  timestamp: string;
  isSeedData: boolean;
}

export interface LoginLogEntry {
  id: string;
  userName: string;
  email: string;
  role: UserRole;
  roleLabel: string;
  timestamp: string;
}

export interface AlertNotification {
  id: string;
  severity: FaultSeverity;
  title: string;
  message: string;
  relatedFaultId?: string;
  relatedComponentId?: string;
  read: boolean;
  createdAt: string;
}

export interface PathResult {
  found: boolean;
  algorithm: 'dijkstra' | 'bfs';
  nodeIds: string[];
  linkIds: string[];
  totalCost: number;
  hops: number;
  executionTimeMs: number;
}

export interface DashboardWidgetVisibility {
  kpiCards: boolean;
  healthGauge: boolean;
  deviceAvailability: boolean;
  networkTraffic: boolean;
  recoverySummary: boolean;
  recentFaults: boolean;
  activityFeed: boolean;
}

export interface HealthClassification {
  score: number;
  deviceAvailabilityPct: number;
  connectionAvailabilityPct: number;
  level: 'Excellent' | 'Good' | 'Fair' | 'Poor' | 'Critical' | 'No Data';
  color: string;
  textColorClass: string;
  bgTintClass: string;
  isEmpty: boolean;
}

export interface UserProfile {
  name: string;
  email: string;
  role: UserRole;
  title: string;
  initials: string;
}

export interface NetworkDesign {
  id: string;
  name: string;
  version: number;
  devices: NetworkDevice[];
  links: NetworkLink[];
  savedBy: string;
  savedAt: string;
}

export interface ValidationIssue {
  id: string;
  severity: 'error' | 'warning';
  code:
    | 'missing_field'
    | 'duplicate_id'
    | 'duplicate_ip'
    | 'invalid_ip'
    | 'disconnected_device'
    | 'invalid_link';
  message: string;
  targetKind: 'device' | 'link';
  targetId: string;
}
