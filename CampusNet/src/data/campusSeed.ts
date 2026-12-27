import {
  DepartmentZone,
  UserProfile,
  UserRole,
} from '../types/network';

/**
 * Static campus configuration used across the app:
 * - DEPARTMENT_ZONES: positions and sizes of the 5 building boxes on the map
 * - ROLE_PROFILES: display details for each user role
 * - ROLE_PERMISSIONS: which actions each role is allowed to perform
 */
export const DEPARTMENT_ZONES: DepartmentZone[] = [
  {
    name: 'Core Data Center',
    shortLabel: 'Core Data Center',
    buildingCode: 'BLDG-00',
    x: 450,
    y: 235,
    width: 360,
    height: 265,
  },
  {
    name: 'Computer Science',
    shortLabel: 'Computer Science Block',
    buildingCode: 'BLDG-01',
    x: 36,
    y: 32,
    width: 364,
    height: 275,
  },
  {
    name: 'Engineering Wing',
    shortLabel: 'Engineering Wing',
    buildingCode: 'BLDG-02',
    x: 860,
    y: 32,
    width: 364,
    height: 275,
  },
  {
    name: 'Central Library',
    shortLabel: 'Central Library',
    buildingCode: 'BLDG-03',
    x: 36,
    y: 432,
    width: 364,
    height: 275,
  },
  {
    name: 'Admin & Hostels',
    shortLabel: 'Administration & Hostels',
    buildingCode: 'BLDG-04',
    x: 860,
    y: 432,
    width: 364,
    height: 275,
  },
];

export const ROLE_PROFILES: Record<UserRole, UserProfile> = {
  admin: {
    name: 'Atif Jamil',
    email: 'admin@campusnet.edu',
    role: 'admin',
    title: 'System Administrator',
    initials: 'AJ',
  },
  network_manager: {
    name: 'Dr. Nadia Rahman',
    email: 'n.rahman@campusnet.edu',
    role: 'network_manager',
    title: 'Network Manager',
    initials: 'NR',
  },
  technician: {
    name: 'Tariq Hassan',
    email: 't.hassan@campusnet.edu',
    role: 'technician',
    title: 'Field Technician',
    initials: 'TH',
  },
  viewer: {
    name: 'Sana Malik',
    email: 's.malik@campusnet.edu',
    role: 'viewer',
    title: 'Campus Observer',
    initials: 'SM',
  },
};

export const ROLE_PERMISSIONS: Record<
  UserRole,
  {
    canSimulateFault: boolean;
    canRecoverFault: boolean;
    canResetSimulation: boolean;
    canEditTopology: boolean;
    canExportReport: boolean;
    label: string;
  }
> = {
  admin: {
    canSimulateFault: true,
    canRecoverFault: true,
    canResetSimulation: true,
    canEditTopology: true,
    canExportReport: true,
    label: 'Admin',
  },
  network_manager: {
    canSimulateFault: true,
    canRecoverFault: true,
    canResetSimulation: true,
    canEditTopology: true,
    canExportReport: true,
    label: 'Network Manager',
  },
  technician: {
    canSimulateFault: false,
    canRecoverFault: true,
    canResetSimulation: false,
    canEditTopology: false,
    canExportReport: false,
    label: 'Technician',
  },
  viewer: {
    canSimulateFault: false,
    canRecoverFault: false,
    canResetSimulation: false,
    canEditTopology: false,
    canExportReport: true,
    label: 'Viewer',
  },
};
