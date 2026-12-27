import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  GitCompare,
  History,
  LayoutDashboard,
  Network,
  PencilRuler,
  Server,
  Settings,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { useNetwork } from '../../store/networkStore';
import { ActiveModule } from '../../types/network';
import { SPRING_SMOOTH, SPRING_SNAPPY } from '../common/MotionPrimitives';
import { CampusLogo } from './CampusLogo';

interface NavItem {
  id: ActiveModule;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const PRIMARY_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'topology', label: 'Network Topology', icon: Network },
  { id: 'designer', label: 'Network Designer', icon: PencilRuler },
  { id: 'devices', label: 'Device Manager', icon: Server },
  { id: 'faults', label: 'Fault Management', icon: AlertTriangle },
  { id: 'recovery', label: 'Recovery Center', icon: ShieldCheck },
  { id: 'comparison', label: 'Algorithm Compare', icon: GitCompare },
  { id: 'analytics', label: 'Network Analytics', icon: BarChart3 },
  { id: 'history', label: 'History', icon: History },
  { id: 'activity_logs', label: 'Activity Logs', icon: UserCheck },
  { id: 'settings', label: 'Settings', icon: Settings },
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { activeModule, setActiveModule, faults } = useNetwork();
  const [hoveredItem, setHoveredItem] = useState<ActiveModule | null>(null);
  const activeFaultCount = faults.filter((f) => f.status === 'active').length;

  const handleSelect = (id: ActiveModule) => {
    setActiveModule(id);
    onCloseMobile();
  };

  const renderNavButton = (item: NavItem, isMobile: boolean) => {
    const Icon = item.icon;
    const isActive = activeModule === item.id;
    const isHovered = hoveredItem === item.id;
    const compact = collapsed && !isMobile;

    return (
      <motion.button
        key={item.id}
        type="button"
        whileHover={{ x: compact ? 0 : 4 }}
        whileTap={{ scale: 0.97 }}
        transition={SPRING_SNAPPY}
        onClick={() => handleSelect(item.id)}
        onMouseEnter={() => setHoveredItem(item.id)}
        onFocus={() => setHoveredItem(item.id)}
        title={compact ? item.label : undefined}
        className={`group relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2DD4BF] ${
          isActive
            ? 'sidebar-active-pill text-[#0F2A4A]'
            : 'text-[#CBD5E1] hover:text-white'
        } ${compact ? 'justify-center px-0' : ''}`}
      >
        {/* Sliding hover capsule behind inactive items */}
        {!isActive && isHovered && (
          <motion.span
            layoutId={isMobile ? 'sidebar-hover-mobile' : 'sidebar-hover-desktop'}
            transition={SPRING_SNAPPY}
            className="absolute inset-0 rounded-lg bg-[#1E3A5F]"
          />
        )}

        {/* Sliding active white highlight pill */}
        {isActive && (
          <motion.span
            layoutId={isMobile ? 'sidebar-active-mobile' : 'sidebar-active-desktop'}
            transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.85 }}
            className="sidebar-active-pill absolute inset-0 rounded-lg bg-white"
          />
        )}

        {/* Sliding teal active edge indicator */}
        {isActive && !compact && (
          <motion.span
            layoutId={isMobile ? 'sidebar-bar-mobile' : 'sidebar-bar-desktop'}
            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
            className="sidebar-active-pill absolute left-0 top-2 bottom-2 z-10 w-1 rounded-r-full bg-[#0F766E]"
          />
        )}

        <motion.span
          animate={{ x: isActive && !compact ? 2 : 0, scale: isHovered ? 1.08 : 1 }}
          transition={SPRING_SNAPPY}
          className="relative z-10 flex shrink-0 items-center justify-center"
        >
          <Icon
            strokeWidth={2}
            className={`h-5 w-5 transition-colors ${
              isActive
                ? 'text-[#0F2A4A]'
                : 'text-[#94A3B8] group-hover:text-[#5EEAD4]'
            }`}
          />
        </motion.span>
        {(isMobile || !collapsed) && (
          <>
            <span className="relative z-10 truncate whitespace-nowrap flex-1 text-left">
              {item.label}
            </span>
            {(item.id === 'topology' || item.id === 'faults') && activeFaultCount > 0 && (
              <span
                className={`relative z-10 font-mono text-sm font-bold tabular-nums ${
                  isActive ? 'text-[#0F766E]' : 'text-[#2DD4BF]'
                }`}
              >
                {activeFaultCount}
              </span>
            )}
          </>
        )}
      </motion.button>
    );
  };

  const sidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-[#0F2A4A] border-r-2 border-[#0B2038]">
      {/* Brand top area */}
      <div
        className={`flex h-16 items-center border-b border-[#1E3A5F] px-4 ${
          !isMobile && collapsed ? 'justify-center px-2' : 'justify-between'
        }`}
      >
        <CampusLogo collapsed={!isMobile && collapsed} variant="dark" />
        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-[#1E3A5F] hover:text-white transition-colors"
          >
            <X className="h-5 w-5" strokeWidth={2} />
          </button>
        ) : (
          !collapsed && (
            <motion.button
              type="button"
              whileHover={{ x: -2 }}
              whileTap={{ scale: 0.94 }}
              transition={SPRING_SNAPPY}
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-[#1E3A5F] hover:text-white transition-colors"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={2} />
            </motion.button>
          )
        )}
      </div>

      {/* Navigation list */}
      <nav
        className="flex-1 overflow-y-auto px-3 py-4"
        aria-label="Main navigation"
        onMouseLeave={() => setHoveredItem(null)}
        onBlur={() => setHoveredItem(null)}
      >
        <div className="space-y-1">
          {!(!isMobile && collapsed) && (
            <div className="px-3 pb-2 text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
              Workspace
            </div>
          )}
          {PRIMARY_ITEMS.map((item) => renderNavButton(item, isMobile))}
        </div>
      </nav>

      {/* Bottom expand trigger when collapsed */}
      {!isMobile && collapsed && (
        <div className="border-t border-[#1E3A5F] p-3">
          <motion.button
            type="button"
            whileHover={{ x: 2 }}
            whileTap={{ scale: 0.94 }}
            transition={SPRING_SNAPPY}
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            className="flex h-10 w-full items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-[#1E3A5F] hover:text-white transition-colors"
          >
            <ChevronRight className="h-5 w-5" strokeWidth={2} />
          </motion.button>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop collapsible sidebar with smooth spring width slide */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 76 : 268 }}
        transition={{ type: 'spring', stiffness: 360, damping: 34, mass: 0.85 }}
        className="hidden lg:block shrink-0"
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </motion.aside>

      {/* Mobile slide-out drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            key="mobile-sidebar-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 lg:hidden"
          >
            <div
              className="fixed inset-0 bg-[#0F2A4A]/50"
              onClick={onCloseMobile}
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={SPRING_SMOOTH}
              className="fixed inset-y-0 left-0 w-[280px] max-w-[85vw]"
            >
              {sidebarContent(true)}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
