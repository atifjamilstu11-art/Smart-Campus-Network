import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FolderOpen,
  Grid,
  LayoutGrid,
  Link2,
  Maximize2,
  MousePointer2,
  Plus,
  Redo2,
  Save,
  Trash2,
  Undo2,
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
  LinkStatus,
  NetworkDesign,
  NetworkDevice,
  NetworkLink,
} from '../../types/network';
import {
  arrangeDevicesByDepartment,
  isValidIPv4,
  validateTopology,
} from '../../utils/networkValidation';
import { DeviceSvgIcon } from '../topology/DeviceSvgIcon';
import { SavedDesignsModal } from './SavedDesignsModal';

const CANVAS_WIDTH = 1260;
const CANVAS_HEIGHT = 740;
const GRID_STEP = 24;

interface LibraryCategory {
  title: string;
  items: {
    type: DeviceType;
    label: string;
    prefix: string;
    defaultModel: string;
    defaultPorts: number;
    defaultTraffic: { inM: number; outM: number };
  }[];
}

const DEVICE_LIBRARY: LibraryCategory[] = [
  {
    title: 'Routing & Switching',
    items: [
      {
        type: 'router',
        label: 'Router',
        prefix: 'RTR',
        defaultModel: 'Cisco ASR Virtual',
        defaultPorts: 8,
        defaultTraffic: { inM: 420, outM: 390 },
      },
      {
        type: 'switch',
        label: 'Switch',
        prefix: 'SW',
        defaultModel: 'Catalyst 9300 Sim',
        defaultPorts: 24,
        defaultTraffic: { inM: 280, outM: 260 },
      },
    ],
  },
  {
    title: 'Infrastructure',
    items: [
      {
        type: 'server',
        label: 'Server',
        prefix: 'SRV',
        defaultModel: 'PowerEdge R750 Sim',
        defaultPorts: 4,
        defaultTraffic: { inM: 310, outM: 340 },
      },
      {
        type: 'access_point',
        label: 'Access Point',
        prefix: 'AP',
        defaultModel: 'Aruba AP-635 Sim',
        defaultPorts: 2,
        defaultTraffic: { inM: 145, outM: 120 },
      },
    ],
  },
  {
    title: 'Endpoints',
    items: [
      {
        type: 'computer',
        label: 'Computer',
        prefix: 'PC',
        defaultModel: 'Campus Workstation',
        defaultPorts: 1,
        defaultTraffic: { inM: 75, outM: 60 },
      },
    ],
  },
];

interface DraftSnapshot {
  devices: NetworkDevice[];
  links: NetworkLink[];
}

export function NetworkDesignerView() {
  const {
    devices: storeDevices,
    links: storeLinks,
    activeDesignName,
    saveDesign,
    loadDesign,
    permissions,
    designerDirty,
    setDesignerDirty,
    registerDesignerSaveHandler,
    pushToast,
  } = useNetwork();
  const { isDark } = useTheme();

  // Local editable draft synchronized from shared state
  const [draftDevices, setDraftDevices] = useState<NetworkDevice[]>(() => storeDevices);
  const [draftLinks, setDraftLinks] = useState<NetworkLink[]>(() => storeLinks);
  const [designName, setDesignName] = useState<string>(() => activeDesignName);

  // Undo / Redo stacks
  const [past, setPast] = useState<DraftSnapshot[]>([]);
  const [future, setFuture] = useState<DraftSnapshot[]>([]);

  // Workspace controls
  const [tool, setTool] = useState<'select' | 'connect'>('select');
  const [snapToGrid, setSnapToGrid] = useState<boolean>(true);
  const [autoSave, setAutoSave] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [designsModalOpen, setDesignsModalOpen] = useState<boolean>(false);

  // Selection & right panel tab
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<'properties' | 'validation'>('properties');

  // Interactive canvas dragging / linking states
  const svgRef = useRef<SVGSVGElement>(null);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const dragStartSnapshotRef = useRef<DraftSnapshot | null>(null);
  const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });

  const [isPanning, setIsPanning] = useState<boolean>(false);
  const panStartRef = useRef<{
    x: number;
    y: number;
    startPanX: number;
    startPanY: number;
    scale: number;
  }>({ x: 0, y: 0, startPanX: 0, startPanY: 0, scale: 1 });

  // Port-to-port drag wire OR Connect-tool source
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [pointerCanvasPos, setPointerCanvasPos] = useState<{ x: number; y: number } | null>(null);
  const [isPortDragging, setIsPortDragging] = useState<boolean>(false);

  // Sync draft when store updates externally (e.g., after loading a saved design or arranging on Topology)
  const storeSyncKey = useMemo(
    () =>
      `${activeDesignName}::${storeDevices.map((d) => `${d.id}:${d.x},${d.y}:${d.status}`).join('|')}::${storeLinks.length}`,
    [activeDesignName, storeDevices, storeLinks.length]
  );
  const lastSyncRef = useRef<string>(storeSyncKey);
  useEffect(() => {
    if (!designerDirty && lastSyncRef.current !== storeSyncKey) {
      setDraftDevices(storeDevices);
      setDraftLinks(storeLinks);
      setDesignName(activeDesignName);
      setPast([]);
      setFuture([]);
      lastSyncRef.current = storeSyncKey;
    }
  }, [activeDesignName, designerDirty, storeDevices, storeLinks, storeSyncKey]);

  const snap = useCallback(
    (val: number) => (snapToGrid ? Math.round(val / GRID_STEP) * GRID_STEP : Math.round(val)),
    [snapToGrid]
  );

  // Convert screen mouse coordinates to logical SVG canvas coordinates accounting for zoom & pan
  const clientToCanvas = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } => {
      const svg = svgRef.current;
      if (!svg) return { x: 630, y: 370 };
      const rect = svg.getBoundingClientRect();
      // Account for preserveAspectRatio="xMidYMid meet"
      const scale = Math.min(rect.width / CANVAS_WIDTH, rect.height / CANVAS_HEIGHT);
      const renderedW = CANVAS_WIDTH * scale;
      const renderedH = CANVAS_HEIGHT * scale;
      const offsetX = (rect.width - renderedW) / 2;
      const offsetY = (rect.height - renderedH) / 2;

      const viewX = (clientX - rect.left - offsetX) / scale;
      const viewY = (clientY - rect.top - offsetY) / scale;

      const tx = pan.x + (CANVAS_WIDTH * (1 - zoom)) / 2;
      const ty = pan.y + (CANVAS_HEIGHT * (1 - zoom)) / 2;

      return {
        x: Math.max(48, Math.min(CANVAS_WIDTH - 48, (viewX - tx) / zoom)),
        y: Math.max(48, Math.min(CANVAS_HEIGHT - 48, (viewY - ty) / zoom)),
      };
    },
    [pan.x, pan.y, zoom]
  );

  const pushHistory = useCallback(
    (snapshot: DraftSnapshot) => {
      setPast((prev) => [...prev.slice(-39), snapshot]);
      setFuture([]);
      setDesignerDirty(true);
    },
    [setDesignerDirty]
  );

  const commitChange = useCallback(
    (nextDevices: NetworkDevice[], nextLinks: NetworkLink[]) => {
      pushHistory({ devices: draftDevices, links: draftLinks });
      setDraftDevices(nextDevices);
      setDraftLinks(nextLinks);
    },
    [draftDevices, draftLinks, pushHistory]
  );

  const handleUndo = useCallback(() => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setPast((prev) => prev.slice(0, -1));
    setFuture((prev) => [{ devices: draftDevices, links: draftLinks }, ...prev]);
    setDraftDevices(previous.devices);
    setDraftLinks(previous.links);
    setDesignerDirty(true);
  }, [draftDevices, draftLinks, past, setDesignerDirty]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((prev) => prev.slice(1));
    setPast((prev) => [...prev, { devices: draftDevices, links: draftLinks }]);
    setDraftDevices(next.devices);
    setDraftLinks(next.links);
    setDesignerDirty(true);
  }, [draftDevices, draftLinks, future, setDesignerDirty]);

  const validationIssues = useMemo(
    () => validateTopology(draftDevices, draftLinks),
    [draftDevices, draftLinks]
  );
  const errorIssues = useMemo(
    () => validationIssues.filter((i) => i.severity === 'error'),
    [validationIssues]
  );
  const warningIssues = useMemo(
    () => validationIssues.filter((i) => i.severity === 'warning'),
    [validationIssues]
  );

  const errorTargetIds = useMemo(
    () => new Set(errorIssues.map((i) => i.targetId)),
    [errorIssues]
  );
  const warningTargetIds = useMemo(
    () => new Set(warningIssues.map((i) => i.targetId)),
    [warningIssues]
  );

  // Manual Save handler (also invoked by Unsaved Changes modal)
  const handleSave = useCallback(
    (options?: { saveAsNew?: boolean; customName?: string; silent?: boolean }): boolean => {
      if (errorIssues.length > 0) {
        setRightTab('validation');
        if (!options?.silent) {
          pushToast(
            'red',
            'Validation Failed',
            `Fix ${errorIssues.length} error(s) before saving the network design.`
          );
        }
        return false;
      }

      const nameToUse = options?.customName ?? designName;
      const ok = saveDesign(draftDevices, draftLinks, nameToUse, {
        saveAsNew: options?.saveAsNew,
        silent: options?.silent,
      });
      if (ok) {
        setDesignerDirty(false);
        lastSyncRef.current = `${nameToUse}::${draftDevices.length}::${draftLinks.length}`;
      }
      return ok;
    },
    [
      designName,
      draftDevices,
      draftLinks,
      errorIssues.length,
      pushToast,
      saveDesign,
      setDesignerDirty,
    ]
  );

  // Register save handler with global navigation guard
  useEffect(() => {
    registerDesignerSaveHandler(() => handleSave());
    return () => registerDesignerSaveHandler(null);
  }, [handleSave, registerDesignerSaveHandler]);

  // Optional automatic saving when draft is dirty and has zero errors
  useEffect(() => {
    if (!autoSave || !designerDirty || errorIssues.length > 0) return;
    const timer = window.setTimeout(() => {
      handleSave({ silent: true });
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [autoSave, designerDirty, errorIssues.length, handleSave]);

  // Create a new device at given canvas coordinates
  const createDeviceAt = useCallback(
    (type: DeviceType, rawX: number, rawY: number) => {
      if (!permissions.canEditTopology) {
        pushToast('amber', 'Read-Only Access', `${permissions.label} role cannot edit designs.`);
        return;
      }

      const meta = DEVICE_LIBRARY.flatMap((c) => c.items).find((i) => i.type === type)!;
      // Generate next unique ID & IP
      let num = draftDevices.filter((d) => d.type === type).length + 1;
      let candidateId = `${meta.prefix}-${String(num).padStart(2, '0')}`;
      while (draftDevices.some((d) => d.id.toLowerCase() === candidateId.toLowerCase())) {
        num += 1;
        candidateId = `${meta.prefix}-${String(num).padStart(2, '0')}`;
      }

      const typeSubnet: Record<DeviceType, number> = {
        router: 0,
        switch: 10,
        server: 20,
        access_point: 30,
        computer: 40,
      };
      let hostOctet = num;
      let candidateIp = `10.${typeSubnet[type]}.0.${hostOctet}`;
      while (draftDevices.some((d) => d.ip === candidateIp)) {
        hostOctet += 1;
        candidateIp = `10.${typeSubnet[type]}.0.${hostOctet}`;
      }

      const x = snap(Math.max(60, Math.min(CANVAS_WIDTH - 60, rawX)));
      const y = snap(Math.max(60, Math.min(CANVAS_HEIGHT - 60, rawY)));

      // Determine nearest department zone or default Core Data Center
      const matchedZone = DEPARTMENT_ZONES.find(
        (z) => x >= z.x && x <= z.x + z.width && y >= z.y && y <= z.y + z.height
      );

      const created: NetworkDevice = {
        id: candidateId,
        name: `${meta.label} ${String(num).padStart(2, '0')}`,
        type,
        ip: candidateIp,
        department: matchedZone?.name ?? 'Core Data Center',
        status: 'online',
        uptimePct: 99.9,
        uptimeDuration: '0d 0h 1m',
        portsUsed: 0,
        portsTotal: meta.defaultPorts,
        trafficInMbps: meta.defaultTraffic.inM,
        trafficOutMbps: meta.defaultTraffic.outM,
        x,
        y,
        model: meta.defaultModel,
        description: '',
        createdAt: new Date().toISOString(),
      };

      commitChange([...draftDevices, created], draftLinks);
      setSelectedDeviceId(created.id);
      setSelectedLinkId(null);
      setRightTab('properties');
    },
    [commitChange, draftDevices, draftLinks, permissions, pushToast, snap]
  );

  // Create a link between two devices
  const createLinkBetween = useCallback(
    (sourceId: string, targetId: string) => {
      if (sourceId === targetId) return;
      const alreadyExists = draftLinks.some(
        (l) =>
          (l.sourceId === sourceId && l.targetId === targetId) ||
          (l.sourceId === targetId && l.targetId === sourceId)
      );
      if (alreadyExists) {
        pushToast('amber', 'Duplicate Link', `A link already connects ${sourceId} and ${targetId}.`);
        return;
      }

      let num = draftLinks.length + 1;
      let linkId = `LNK-${String(num).padStart(2, '0')}`;
      while (draftLinks.some((l) => l.id === linkId)) {
        num += 1;
        linkId = `LNK-${String(num).padStart(2, '0')}`;
      }

      const src = draftDevices.find((d) => d.id === sourceId);
      const dst = draftDevices.find((d) => d.id === targetId);
      const isBackbone =
        src?.type === 'router' || dst?.type === 'router' || (src?.type === 'switch' && dst?.type === 'switch');

      const newLink: NetworkLink = {
        id: linkId,
        sourceId,
        targetId,
        status: 'active',
        cost: isBackbone ? 4 : 3,
        latencyMs: isBackbone ? 2.2 : 1.5,
        bandwidthMbps: isBackbone ? 10000 : 1000,
        utilizationPct: 24,
        availabilityPct: 99.9,
        linkType: isBackbone ? 'fiber' : 'ethernet',
      };

      commitChange(draftDevices, [...draftLinks, newLink]);
      setSelectedLinkId(newLink.id);
      setSelectedDeviceId(null);
      setRightTab('properties');
    },
    [commitChange, draftDevices, draftLinks, pushToast]
  );

  const deleteSelected = useCallback(() => {
    if (selectedDeviceId) {
      const nextDevices = draftDevices.filter((d) => d.id !== selectedDeviceId);
      const nextLinks = draftLinks.filter(
        (l) => l.sourceId !== selectedDeviceId && l.targetId !== selectedDeviceId
      );
      commitChange(nextDevices, nextLinks);
      setSelectedDeviceId(null);
    } else if (selectedLinkId) {
      const nextLinks = draftLinks.filter((l) => l.id !== selectedLinkId);
      commitChange(draftDevices, nextLinks);
      setSelectedLinkId(null);
    }
  }, [commitChange, draftDevices, draftLinks, selectedDeviceId, selectedLinkId]);

  // Keyboard shortcuts: Undo, Redo, Delete, Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedDeviceId || selectedLinkId) {
          e.preventDefault();
          deleteSelected();
        }
      } else if (e.key === 'Escape') {
        setConnectSourceId(null);
        setIsPortDragging(false);
        setPointerCanvasPos(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteSelected, handleRedo, handleUndo, selectedDeviceId, selectedLinkId]);

  // Update selected device property
  const updateSelectedDevice = (patch: Partial<NetworkDevice>) => {
    if (!selectedDeviceId) return;
    const oldId = selectedDeviceId;
    const nextId = patch.id !== undefined ? patch.id.toUpperCase() : oldId;

    const nextDevices = draftDevices.map((d) =>
      d.id === oldId ? { ...d, ...patch, id: nextId } : d
    );
    const nextLinks =
      nextId !== oldId
        ? draftLinks.map((l) => ({
            ...l,
            sourceId: l.sourceId === oldId ? nextId : l.sourceId,
            targetId: l.targetId === oldId ? nextId : l.targetId,
          }))
        : draftLinks;

    commitChange(nextDevices, nextLinks);
    if (nextId !== oldId) setSelectedDeviceId(nextId);
  };

  // Update selected link property
  const updateSelectedLink = (patch: Partial<NetworkLink>) => {
    if (!selectedLinkId) return;
    const nextLinks = draftLinks.map((l) => (l.id === selectedLinkId ? { ...l, ...patch } : l));
    commitChange(draftDevices, nextLinks);
  };

  // Canvas pointer handlers
  const handleCanvasMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if ((e.target as HTMLElement).closest('[data-canvas-item="true"]')) return;
    setSelectedDeviceId(null);
    setSelectedLinkId(null);
    if (connectSourceId) {
      setConnectSourceId(null);
      setPointerCanvasPos(null);
      return;
    }
    if (e.button === 0) {
      const rect = svgRef.current?.getBoundingClientRect();
      const scale = rect
        ? Math.min(rect.width / CANVAS_WIDTH, rect.height / CANVAS_HEIGHT) || 1
        : 1;
      setIsPanning(true);
      panStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
        scale,
      };
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (isPanning) {
      const { x, y, startPanX, startPanY, scale } = panStartRef.current;
      setPan({
        x: startPanX + (e.clientX - x) / scale,
        y: startPanY + (e.clientY - y) / scale,
      });
      return;
    }

    const pt = clientToCanvas(e.clientX, e.clientY);

    if (draggingNodeId) {
      const nextX = snap(Math.max(56, Math.min(CANVAS_WIDTH - 56, pt.x + dragOffsetRef.current.dx)));
      const nextY = snap(Math.max(56, Math.min(CANVAS_HEIGHT - 56, pt.y + dragOffsetRef.current.dy)));
      setDraftDevices((prev) =>
        prev.map((d) => (d.id === draggingNodeId ? { ...d, x: nextX, y: nextY } : d))
      );
      return;
    }

    if (connectSourceId) {
      setPointerCanvasPos(pt);
    }
  };

  const handleCanvasMouseUp = () => {
    if (isPanning) setIsPanning(false);

    if (draggingNodeId && dragStartSnapshotRef.current) {
      const before = dragStartSnapshotRef.current;
      const moved = draftDevices.some((d, i) => before.devices[i]?.x !== d.x || before.devices[i]?.y !== d.y);
      if (moved) {
        pushHistory(before);
      }
      setDraggingNodeId(null);
      dragStartSnapshotRef.current = null;
    }

    if (isPortDragging) {
      setIsPortDragging(false);
      setConnectSourceId(null);
      setPointerCanvasPos(null);
    }
  };

  const handleDropFromLibrary = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const deviceType = e.dataTransfer.getData('application/campusnet-device') as DeviceType;
    if (!deviceType) return;
    const pt = clientToCanvas(e.clientX, e.clientY);
    createDeviceAt(deviceType, pt.x, pt.y);
  };

  // Lookup map so links and handlers can find any draft device by ID in O(1) time.
  const deviceMap = useMemo(() => {
    const map = new Map<string, NetworkDevice>();
    for (const d of draftDevices) map.set(d.id, d);
    return map;
  }, [draftDevices]);

  // Only show department guide boxes that currently contain at least one device.
  const activeDepartmentZones = useMemo(() => {
    const populated = new Set(draftDevices.map((d) => d.department));
    return DEPARTMENT_ZONES.filter((zone) => populated.has(zone.name));
  }, [draftDevices]);

  const selectedDevice = selectedDeviceId ? deviceMap.get(selectedDeviceId) ?? null : null;
  const selectedLink = selectedLinkId ? draftLinks.find((l) => l.id === selectedLinkId) ?? null : null;
  const connectSourceDevice = connectSourceId ? deviceMap.get(connectSourceId) ?? null : null;

  const handleLoadFromModal = (design: NetworkDesign) => {
    loadDesign(design.id);
    setDraftDevices(design.devices);
    setDraftLinks(design.links);
    setDesignName(design.name);
    setPast([]);
    setFuture([]);
    setSelectedDeviceId(null);
    setSelectedLinkId(null);
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Top Designer Toolbar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#E2E8F0] bg-white px-4 py-3">
        {/* Left: Design Name & Tools */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={designName}
              onChange={(e) => {
                setDesignName(e.target.value);
                setDesignerDirty(true);
              }}
              aria-label="Network design name"
              className="h-9 w-48 rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0F2A4A] focus:border-[#0F2A4A] focus:outline-none sm:w-56"
            />
            {designerDirty && (
              <span className="text-xs font-medium text-[#0F766E] whitespace-nowrap">
                Unsaved
              </span>
            )}
          </div>

          {/* Select / Connect Mode Toggle */}
          <div className="flex items-center rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
            <button
              type="button"
              onClick={() => {
                setTool('select');
                setConnectSourceId(null);
                setPointerCanvasPos(null);
              }}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${
                tool === 'select'
                  ? 'bg-[#0F2A4A] text-white'
                  : 'text-[#64748B] hover:text-[#0F2A4A]'
              }`}
            >
              <MousePointer2 className="h-3.5 w-3.5" />
              <span>Select</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTool('connect');
                setSelectedDeviceId(null);
                setSelectedLinkId(null);
              }}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${
                tool === 'connect'
                  ? 'bg-[#0F2A4A] text-white'
                  : 'text-[#64748B] hover:text-[#0F2A4A]'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>Connect</span>
            </button>
          </div>

          {/* Snap-to-Grid */}
          <button
            type="button"
            onClick={() => setSnapToGrid((v) => !v)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
              snapToGrid
                ? 'border-[#0F2A4A] bg-[#0F2A4A] text-white'
                : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] hover:text-[#0F2A4A]'
            }`}
          >
            <Grid className="h-3.5 w-3.5" />
            <span>Snap</span>
          </button>

          {/* Arrange by Department */}
          <button
            type="button"
            disabled={draftDevices.length === 0 || !permissions.canEditTopology}
            onClick={() => {
              const arranged = arrangeDevicesByDepartment(draftDevices);
              commitChange(arranged, draftLinks);
              setZoom(1);
              setPan({ x: 0, y: 0 });
              pushToast(
                'emerald',
                'Arranged by Department',
                'Devices grouped cleanly into their department zones. Click Save to apply.'
              );
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs font-medium text-[#1E293B] hover:border-[#0F2A4A] hover:text-[#0F2A4A] disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Arrange by Dept</span>
          </button>

          {/* Undo / Redo */}
          <div className="flex items-center rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={past.length === 0}
              aria-label="Undo"
              title="Undo (Ctrl+Z)"
              className="flex h-8 w-8 items-center justify-center rounded-md text-[#1E293B] hover:bg-[#E2E8F0] hover:text-[#0F2A4A] disabled:opacity-35 disabled:pointer-events-none"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={future.length === 0}
              aria-label="Redo"
              title="Redo (Ctrl+Shift+Z)"
              className="flex h-8 w-8 items-center justify-center rounded-md text-[#1E293B] hover:bg-[#E2E8F0] hover:text-[#0F2A4A] disabled:opacity-35 disabled:pointer-events-none"
            >
              <Redo2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Right: Zoom, Validation, Auto-Save, Load, Save */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out"
              className="flex h-8 w-8 items-center justify-center rounded-md text-[#1E293B] hover:bg-[#E2E8F0] hover:text-[#0F2A4A]"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="w-11 text-center font-mono text-xs tabular-nums text-[#1E293B]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.75, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in"
              className="flex h-8 w-8 items-center justify-center rounded-md text-[#1E293B] hover:bg-[#E2E8F0] hover:text-[#0F2A4A]"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              aria-label="Fit canvas"
              className="flex h-8 w-8 items-center justify-center rounded-md border-l border-[#E2E8F0] text-[#1E293B] hover:bg-[#E2E8F0] hover:text-[#0F2A4A]"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setRightTab('validation')}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
              errorIssues.length > 0
                ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                : warningIssues.length > 0
                ? 'border-[#5EEAD4] bg-[#F0FDFA] text-[#134E4A]'
                : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#047857]'
            }`}
          >
            {errorIssues.length > 0 ? (
              <AlertCircle className="h-3.5 w-3.5" />
            ) : warningIssues.length > 0 ? (
              <AlertTriangle className="h-3.5 w-3.5" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
            <span className="tabular-nums">
              {errorIssues.length > 0
                ? `${errorIssues.length} Error${errorIssues.length > 1 ? 's' : ''}`
                : warningIssues.length > 0
                ? `${warningIssues.length} Warn`
                : 'Valid'}
            </span>
          </button>

          <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs font-medium text-[#1E293B]">
            <input
              type="checkbox"
              checked={autoSave}
              onChange={(e) => setAutoSave(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#0F2A4A] rounded"
            />
            <span className="whitespace-nowrap">Auto-Save</span>
          </label>

          <button
            type="button"
            onClick={() => setDesignsModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-medium text-[#1E293B] hover:bg-[#E2E8F0] hover:text-[#0F2A4A] transition-colors whitespace-nowrap"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span>Designs</span>
          </button>

          <button
            type="button"
            onClick={() => handleSave()}
            disabled={!permissions.canEditTopology}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0F2A4A] px-3.5 text-sm font-bold text-white hover:bg-[#1E3A5F] disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save</span>
          </button>
        </div>
      </section>

      {/* Three-Column Professional Workspace: Library Left | Canvas Center | Properties Right */}
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[224px_1fr_300px]">
        {/* LEFT PANEL: Categorized Device Library */}
        <aside className="flex flex-col rounded-xl border-2 border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
            <h2 className="font-display text-xs font-semibold text-[#0F2A4A]">Device Library</h2>
            <span className="text-[11px] text-[#64748B]">Drag or Click</span>
          </div>

          <div className="mt-3.5 space-y-4">
            {DEVICE_LIBRARY.map((cat) => (
              <div key={cat.title}>
                <div className="mb-2 text-[11px] font-medium text-[#64748B]">{cat.title}</div>
                <div className="grid grid-cols-2 gap-2 xl:grid-cols-1">
                  {cat.items.map((item) => (
                    <div
                      key={item.type}
                      draggable={permissions.canEditTopology}
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/campusnet-device', item.type);
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      onClick={() => {
                        // Place with clean stagger near canvas center
                        const idx = draftDevices.length;
                        const col = idx % 5;
                        const row = Math.floor(idx / 5);
                        createDeviceAt(item.type, 340 + col * 144, 216 + row * 120);
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          createDeviceAt(item.type, 624, 360);
                        }
                      }}
                      className="group flex cursor-grab items-center justify-between gap-2.5 rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 hover:border-[#0F2A4A] hover:bg-white active:cursor-grabbing transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <svg width="26" height="26" viewBox="-18 -16 36 32" className="shrink-0">
                          <DeviceSvgIcon type={item.type} accentColor="#0F2A4A" />
                        </svg>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#0F2A4A] truncate">
                            {item.label}
                          </div>
                          <div className="font-mono text-[10px] text-[#64748B]">
                            {item.defaultPorts} ports
                          </div>
                        </div>
                      </div>
                      <Plus className="h-3.5 w-3.5 text-[#64748B] group-hover:text-[#047857] shrink-0" />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-auto pt-4 border-t border-[#E2E8F0] text-[11px] leading-relaxed text-[#64748B]">
            Drag any device onto the grid, or drag from a node&apos;s teal port dot to link devices.
          </div>
        </aside>

        {/* CENTER PANEL: Interactive Drag-and-Drop Dark Grid Canvas */}
        <section
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
          }}
          onDrop={handleDropFromLibrary}
          className="relative flex flex-col overflow-hidden rounded-xl border-2 border-[#E2E8F0] bg-[#F8FAFC]"
        >
          {/* Active Mode Helper Banner */}
          {tool === 'connect' && (
            <div className="absolute left-4 top-3 z-10 rounded-lg border border-[#0F2A4A] bg-white px-3 py-1.5 text-xs font-bold text-[#0F2A4A]">
              {connectSourceId
                ? `Click a destination device to connect from ${connectSourceId} (Esc to cancel)`
                : 'Connect Tool: Click a source device, then click a destination device.'}
            </div>
          )}

          <div className="relative h-[620px] w-full overflow-hidden select-none">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
              preserveAspectRatio="xMidYMid meet"
              onMouseDown={handleCanvasMouseDown}
              onMouseMove={handleCanvasMouseMove}
              onMouseUp={handleCanvasMouseUp}
              onMouseLeave={handleCanvasMouseUp}
              className={`h-full w-full ${
                isPanning ? 'cursor-grabbing' : tool === 'connect' ? 'cursor-crosshair' : 'cursor-grab'
              }`}
            >
              <defs>
                <pattern
                  id="designer-world-grid"
                  width={GRID_STEP}
                  height={GRID_STEP}
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d={`M ${GRID_STEP} 0 L 0 0 0 ${GRID_STEP}`}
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

              {/* Pan + Zoom transform group (grid moves locked with the design) */}
              <g
                transform={`translate(${pan.x + (CANVAS_WIDTH * (1 - zoom)) / 2}, ${
                  pan.y + (CANVAS_HEIGHT * (1 - zoom)) / 2
                }) scale(${zoom})`}
              >
                {/* Moving grid plane aligned to snap-to-grid coordinates */}
                <rect
                  x={-6000}
                  y={-6000}
                  width={14000}
                  height={14000}
                  fill="url(#designer-world-grid)"
                  className="pointer-events-none"
                />
                {/* Department Zone Guides for populated departments */}
                {activeDepartmentZones.map((zone) => (
                  <g key={zone.name} className="pointer-events-none">
                    <rect
                      x={zone.x}
                      y={zone.y}
                      width={zone.width}
                      height={zone.height}
                      rx={14}
                      fill={
                        zone.name === 'Core Data Center'
                          ? isDark
                            ? 'rgba(96, 165, 250, 0.08)'
                            : 'rgba(15, 42, 74, 0.05)'
                          : isDark
                          ? 'rgba(19, 28, 46, 0.72)'
                          : 'rgba(255, 255, 255, 0.78)'
                      }
                      stroke={
                        zone.name === 'Core Data Center'
                          ? isDark
                            ? '#60A5FA'
                            : '#0F2A4A'
                          : isDark
                          ? '#334155'
                          : '#CBD5E1'
                      }
                      strokeDasharray="5 4"
                      strokeWidth={1}
                    />
                    <text
                      x={zone.x + 14}
                      y={zone.y + 22}
                      fill={
                        zone.name === 'Core Data Center'
                          ? isDark
                            ? '#93C5FD'
                            : '#0F2A4A'
                          : isDark
                          ? '#94A3B8'
                          : '#64748B'
                      }
                      fontSize="11.5"
                      fontWeight="600"
                      fontFamily="Plus Jakarta Sans, Inter, sans-serif"
                    >
                      {zone.shortLabel}
                    </text>
                  </g>
                ))}

                {/* Existing Straight Solid Links */}
                {draftLinks.map((link) => {
                  const src = deviceMap.get(link.sourceId);
                  const dst = deviceMap.get(link.targetId);
                  if (!src || !dst) return null;

                  const isSelected = selectedLinkId === link.id;
                  const hasErr = errorTargetIds.has(link.id);
                  const stroke = hasErr
                    ? isDark
                      ? '#F87171'
                      : '#B91C1C'
                    : isSelected
                    ? isDark
                      ? '#60A5FA'
                      : '#0F2A4A'
                    : link.status === 'failed'
                    ? isDark
                      ? '#F87171'
                      : '#B91C1C'
                    : link.status === 'degraded'
                    ? isDark
                      ? '#2DD4BF'
                      : '#0F766E'
                    : isDark
                    ? '#64748B'
                    : '#64748B';

                  const midX = (src.x + dst.x) / 2;
                  const midY = (src.y + dst.y) / 2;

                  return (
                    <g
                      key={link.id}
                      data-canvas-item="true"
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedLinkId(link.id);
                        setSelectedDeviceId(null);
                        setRightTab('properties');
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
                      <line
                        x1={src.x}
                        y1={src.y}
                        x2={dst.x}
                        y2={dst.y}
                        stroke={stroke}
                        strokeWidth={isSelected ? 3.5 : 2.2}
                        strokeLinecap="round"
                      />
                      <g transform={`translate(${midX}, ${midY})`}>
                        <rect
                          x="-22"
                          y="-9"
                          width="44"
                          height="18"
                          rx="4"
                          fill={isDark ? '#131C2E' : '#FFFFFF'}
                          stroke={
                            isSelected
                              ? isDark
                                ? '#2DD4BF'
                                : '#0F766E'
                              : isDark
                              ? '#334155'
                              : '#CBD5E1'
                          }
                          strokeWidth="1"
                        />
                        <text
                          x="0"
                          y="3.5"
                          textAnchor="middle"
                          fill={
                            isSelected
                              ? isDark
                                ? '#5EEAD4'
                                : '#115E59'
                              : isDark
                              ? '#E2E8F0'
                              : '#0F2A4A'
                          }
                          fontSize="9.5"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          C:{link.cost}
                        </text>
                      </g>
                    </g>
                  );
                })}

                {/* Live Connecting Preview Wire (Port-to-Port or Connect Tool) */}
                {connectSourceDevice && pointerCanvasPos && (
                  <line
                    x1={connectSourceDevice.x}
                    y1={connectSourceDevice.y}
                    x2={pointerCanvasPos.x}
                    y2={pointerCanvasPos.y}
                    stroke={isDark ? '#2DD4BF' : '#0F766E'}
                    strokeWidth={2.5}
                    strokeDasharray="6 4"
                    className="pointer-events-none"
                  />
                )}

                {/* Draggable Device Nodes */}
                {draftDevices.map((device) => {
                  const isSelected = selectedDeviceId === device.id;
                  const isConnectSource = connectSourceId === device.id;
                  const hasErr = errorTargetIds.has(device.id);
                  const hasWarn = warningTargetIds.has(device.id);

                  const ringColor = hasErr
                    ? isDark
                      ? '#F87171'
                      : '#B91C1C'
                    : device.status === 'offline'
                    ? isDark
                      ? '#F87171'
                      : '#B91C1C'
                    : device.status === 'warning' || hasWarn
                    ? isDark
                      ? '#2DD4BF'
                      : '#0F766E'
                    : isDark
                    ? '#93C5FD'
                    : '#0F2A4A';

                  return (
                    <g
                      key={device.id}
                      data-canvas-item="true"
                      transform={`translate(${device.x}, ${device.y})`}
                      className={tool === 'connect' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        if (tool === 'connect') return;
                        if (e.button !== 0 || !permissions.canEditTopology) return;
                        const pt = clientToCanvas(e.clientX, e.clientY);
                        dragOffsetRef.current = { dx: device.x - pt.x, dy: device.y - pt.y };
                        dragStartSnapshotRef.current = {
                          devices: draftDevices,
                          links: draftLinks,
                        };
                        setDraggingNodeId(device.id);
                        setSelectedDeviceId(device.id);
                        setSelectedLinkId(null);
                        setRightTab('properties');
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (tool === 'connect') {
                          if (!connectSourceId) {
                            setConnectSourceId(device.id);
                            setPointerCanvasPos({ x: device.x, y: device.y });
                          } else if (connectSourceId === device.id) {
                            setConnectSourceId(null);
                            setPointerCanvasPos(null);
                          } else {
                            createLinkBetween(connectSourceId, device.id);
                            setConnectSourceId(null);
                            setPointerCanvasPos(null);
                          }
                          return;
                        }
                        setSelectedDeviceId(device.id);
                        setSelectedLinkId(null);
                        setRightTab('properties');
                      }}
                      onMouseUp={(e) => {
                        if (isPortDragging && connectSourceId && connectSourceId !== device.id) {
                          e.stopPropagation();
                          createLinkBetween(connectSourceId, device.id);
                          setIsPortDragging(false);
                          setConnectSourceId(null);
                          setPointerCanvasPos(null);
                        }
                      }}
                    >
                      {/* Selection halo */}
                      {(isSelected || isConnectSource) && (
                        <circle
                          r="29"
                          fill="none"
                          stroke={
                            isConnectSource
                              ? isDark
                                ? '#34D399'
                                : '#047857'
                              : isDark
                              ? '#2DD4BF'
                              : '#0F766E'
                          }
                          strokeWidth="1.8"
                          strokeDasharray={isConnectSource ? '4 3' : undefined}
                        />
                      )}

                      {/* Device Body */}
                      <circle
                        r="22"
                        fill={isDark ? '#131C2E' : '#FFFFFF'}
                        stroke={ringColor}
                        strokeWidth={isSelected || hasErr ? 2.4 : 1.8}
                      />
                      <DeviceSvgIcon type={device.type} accentColor={ringColor} />

                      {/* Interactive Port Handle for Port-to-Port Dragging */}
                      {tool === 'select' && permissions.canEditTopology && (
                        <g
                          transform="translate(22, 0)"
                          className="cursor-crosshair"
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            setIsPortDragging(true);
                            setConnectSourceId(device.id);
                            setPointerCanvasPos({ x: device.x + 22, y: device.y });
                          }}
                        >
                          <title>Drag to another device to connect</title>
                          <circle
                            r="6"
                            fill={isDark ? '#14B8A6' : '#0F766E'}
                            stroke={isDark ? '#0B1120' : '#FFFFFF'}
                            strokeWidth="1.5"
                          />
                          <circle r="2" fill={isDark ? '#0B1120' : '#FFFFFF'} />
                        </g>
                      )}

                      {/* Label & IP */}
                      <text
                        y="35"
                        textAnchor="middle"
                        fill={isDark ? '#F1F5F9' : '#0F2A4A'}
                        fontSize="10.5"
                        fontWeight="600"
                        fontFamily="Inter, sans-serif"
                      >
                        {device.id}
                      </text>
                      <text
                        y="47"
                        textAnchor="middle"
                        fill={isDark ? '#94A3B8' : '#64748B'}
                        fontSize="9"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {device.ip}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>

            {/* Empty Canvas Drop Prompt */}
            {draftDevices.length === 0 && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                <p className="font-display text-base font-semibold text-[#1E293B]">
                  Drop devices here to design your campus network
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  Drag from the Device Library on the left or click any item to place it on the grid.
                </p>
              </div>
            )}
          </div>

          {/* Canvas Footer Status */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[#E2E8F0] bg-white px-4 py-2 text-xs text-[#64748B]">
            <span className="font-mono tabular-nums">
              {draftDevices.length} devices · {draftLinks.length} links
            </span>
            <span>
              Drag port dot or use Connect tool to wire links · Press Delete to remove selected
            </span>
          </div>
        </section>

        {/* RIGHT PANEL: Properties & Validation */}
        <aside className="flex flex-col rounded-xl border-2 border-[#E2E8F0] bg-white overflow-hidden">
          <div className="grid grid-cols-2 border-b-2 border-[#E2E8F0] bg-[#F8FAFC]">
            <button
              type="button"
              onClick={() => setRightTab('properties')}
              className={`py-3 text-xs font-semibold transition-colors ${
                rightTab === 'properties'
                  ? 'border-b-2 border-[#0F766E] text-[#0F2A4A] bg-white'
                  : 'text-[#64748B] hover:text-[#0F2A4A]'
              }`}
            >
              Properties
            </button>
            <button
              type="button"
              onClick={() => setRightTab('validation')}
              className={`py-3 text-xs font-semibold transition-colors ${
                rightTab === 'validation'
                  ? 'border-b-2 border-[#0F766E] text-[#0F2A4A] bg-white'
                  : 'text-[#64748B] hover:text-[#0F2A4A]'
              }`}
            >
              Validation ({validationIssues.length})
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {rightTab === 'validation' ? (
              <div className="space-y-2.5">
                {validationIssues.length === 0 ? (
                  <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-center">
                    <CheckCircle2 className="mx-auto h-6 w-6 text-[#047857]" />
                    <div className="mt-2 text-xs font-semibold text-[#0F2A4A]">
                      Topology Validated
                    </div>
                    <p className="mt-1 text-[11px] text-[#64748B]">
                      No missing fields, invalid IPs, duplicate IDs, or disconnected nodes found.
                    </p>
                  </div>
                ) : (
                  validationIssues.map((issue) => (
                    <button
                      key={issue.id}
                      type="button"
                      onClick={() => {
                        if (issue.targetKind === 'device') {
                          setSelectedDeviceId(issue.targetId);
                          setSelectedLinkId(null);
                        } else {
                          setSelectedLinkId(issue.targetId);
                          setSelectedDeviceId(null);
                        }
                        setRightTab('properties');
                      }}
                      className={`flex w-full items-start gap-2.5 rounded-lg border p-3 text-left text-xs transition-colors ${
                        issue.severity === 'error'
                          ? 'border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2]'
                          : 'border-[#5EEAD4] bg-[#F0FDFA] hover:bg-[#CCFBF1]'
                      }`}
                    >
                      {issue.severity === 'error' ? (
                        <AlertCircle className="mt-0.5 h-4 w-4 text-[#B91C1C] shrink-0" />
                      ) : (
                        <AlertTriangle className="mt-0.5 h-4 w-4 text-[#0F766E] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="font-medium text-[#0F2A4A]">{issue.message}</div>
                        <div className="mt-0.5 font-mono text-[10px] text-[#64748B]">
                          Click to inspect {issue.targetId}
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            ) : selectedDevice ? (
              <div className="space-y-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-semibold text-[#0F2A4A]">
                    Device Settings
                  </span>
                  <button
                    type="button"
                    onClick={deleteSelected}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>

                <div className="space-y-1">
                  <label className="text-[#64748B]">Device ID *</label>
                  <input
                    type="text"
                    value={selectedDevice.id}
                    onChange={(e) => updateSelectedDevice({ id: e.target.value })}
                    className="h-9 w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-2.5 font-mono text-xs text-[#0F2A4A] focus:border-[#0F2A4A] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[#64748B]">Device Name *</label>
                  <input
                    type="text"
                    value={selectedDevice.name}
                    onChange={(e) => updateSelectedDevice({ name: e.target.value })}
                    className="h-9 w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#0F2A4A] focus:border-[#0F2A4A] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[#64748B]">Type</label>
                    <select
                      value={selectedDevice.type}
                      onChange={(e) =>
                        updateSelectedDevice({ type: e.target.value as DeviceType })
                      }
                      className="h-9 w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-2 text-xs text-[#0F2A4A] focus:border-[#0F2A4A] focus:outline-none"
                    >
                      <option value="router">Router</option>
                      <option value="switch">Switch</option>
                      <option value="server">Server</option>
                      <option value="access_point">Access Point</option>
                      <option value="computer">Computer</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[#64748B]">Status</label>
                    <select
                      value={selectedDevice.status}
                      onChange={(e) =>
                        updateSelectedDevice({ status: e.target.value as DeviceStatus })
                      }
                      className="h-9 w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-2 text-xs text-[#0F2A4A] focus:border-[#0F2A4A] focus:outline-none"
                    >
                      <option value="online">Online</option>
                      <option value="warning">Warning</option>
                      <option value="offline">Offline</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[#64748B]">IPv4 Address *</label>
                  <input
                    type="text"
                    value={selectedDevice.ip}
                    onChange={(e) => updateSelectedDevice({ ip: e.target.value })}
                    className={`h-9 w-full rounded-lg border-2 bg-[#F8FAFC] px-2.5 font-mono text-xs text-[#0F2A4A] focus:outline-none ${
                      selectedDevice.ip && !isValidIPv4(selectedDevice.ip)
                        ? 'border-[#B91C1C]'
                        : 'border-[#E2E8F0] focus:border-[#0F2A4A]'
                    }`}
                  />
                  {selectedDevice.ip && !isValidIPv4(selectedDevice.ip) && (
                    <p className="text-[11px] text-[#B91C1C]">Invalid IPv4 format</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[#64748B]">Department</label>
                  <select
                    value={selectedDevice.department}
                    onChange={(e) =>
                      updateSelectedDevice({ department: e.target.value as DepartmentName })
                    }
                    className="h-9 w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-2 text-xs text-[#0F2A4A] focus:border-[#0F2A4A] focus:outline-none"
                  >
                    {DEPARTMENT_ZONES.map((z) => (
                      <option key={z.name} value={z.name}>
                        {z.shortLabel}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[#64748B]">Total Ports</label>
                    <input
                      type="number"
                      min={1}
                      max={64}
                      value={selectedDevice.portsTotal}
                      onChange={(e) =>
                        updateSelectedDevice({ portsTotal: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className="h-9 w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-2.5 font-mono text-xs text-[#0F2A4A] focus:border-[#0F2A4A] focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[#64748B]">Coordinates</label>
                    <div className="flex h-9 items-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 font-mono text-[11px] text-[#64748B] tabular-nums">
                      {selectedDevice.x}, {selectedDevice.y}
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[#64748B]">Description</label>
                  <textarea
                    rows={2}
                    value={selectedDevice.description}
                    onChange={(e) => updateSelectedDevice({ description: e.target.value })}
                    placeholder="Optional notes..."
                    className="w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-xs text-[#0F2A4A] placeholder:text-[#64748B] focus:border-[#0F2A4A] focus:outline-none resize-none"
                  />
                </div>
              </div>
            ) : selectedLink ? (
              <div className="space-y-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-semibold text-[#0F2A4A]">
                    Link Settings
                  </span>
                  <button
                    type="button"
                    onClick={deleteSelected}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>

                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 font-mono text-xs text-[#1E293B]">
                  {selectedLink.sourceId} ↔ {selectedLink.targetId}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[#64748B]">Link Cost (Weight)</label>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={selectedLink.cost}
                      onChange={(e) =>
                        updateSelectedLink({ cost: Math.max(0, Number(e.target.value)) })
                      }
                      className="h-9 w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-2.5 font-mono text-xs text-[#0F2A4A] focus:border-[#0F2A4A] focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[#64748B]">Latency (ms)</label>
                    <input
                      type="number"
                      min={0.1}
                      step={0.1}
                      value={selectedLink.latencyMs}
                      onChange={(e) =>
                        updateSelectedLink({ latencyMs: Math.max(0, Number(e.target.value)) })
                      }
                      className="h-9 w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-2.5 font-mono text-xs text-[#0F2A4A] focus:border-[#0F2A4A] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[#64748B]">Bandwidth (Mbps)</label>
                    <input
                      type="number"
                      min={10}
                      step={100}
                      value={selectedLink.bandwidthMbps}
                      onChange={(e) =>
                        updateSelectedLink({
                          bandwidthMbps: Math.max(10, Number(e.target.value) || 100),
                        })
                      }
                      className="h-9 w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-2.5 font-mono text-xs text-[#0F2A4A] focus:border-[#0F2A4A] focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[#64748B]">Status</label>
                    <select
                      value={selectedLink.status}
                      onChange={(e) =>
                        updateSelectedLink({ status: e.target.value as LinkStatus })
                      }
                      className="h-9 w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-2 text-xs text-[#0F2A4A] focus:border-[#0F2A4A] focus:outline-none"
                    >
                      <option value="active">Active</option>
                      <option value="degraded">Degraded</option>
                      <option value="failed">Failed</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[#64748B]">Link Type</label>
                  <select
                    value={selectedLink.linkType}
                    onChange={(e) =>
                      updateSelectedLink({
                        linkType: e.target.value as NetworkLink['linkType'],
                      })
                    }
                    className="h-9 w-full rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] px-2 text-xs text-[#0F2A4A] focus:border-[#0F2A4A] focus:outline-none"
                  >
                    <option value="fiber">Fiber Optic</option>
                    <option value="uplink">Core Uplink</option>
                    <option value="ethernet">Ethernet</option>
                  </select>
                </div>
              </div>
            ) : (
              <div className="space-y-4 text-xs text-[#64748B]">
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <div className="font-semibold text-[#1E293B]">No Element Selected</div>
                  <p className="mt-1 leading-relaxed text-[#64748B]">
                    Click any device or link on the canvas to edit its properties, IP address, or link cost.
                  </p>
                </div>
                <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
                  <div className="flex justify-between">
                    <span>Devices</span>
                    <span className="font-mono text-[#1E293B] tabular-nums">{draftDevices.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Links</span>
                    <span className="font-mono text-[#1E293B] tabular-nums">{draftLinks.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Validation Errors</span>
                    <span
                      className={`font-mono tabular-nums ${
                        errorIssues.length > 0 ? 'text-[#B91C1C]' : 'text-[#047857]'
                      }`}
                    >
                      {errorIssues.length}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Saved Designs Snapshot Modal */}
      <SavedDesignsModal
        open={designsModalOpen}
        currentName={designName}
        onClose={() => setDesignsModalOpen(false)}
        onSaveAsNew={(name) => {
          setDesignName(name);
          handleSave({ saveAsNew: true, customName: name });
        }}
        onLoad={handleLoadFromModal}
      />
    </div>
  );
}
