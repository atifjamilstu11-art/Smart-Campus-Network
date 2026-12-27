import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, ChevronDown, LogOut, Menu } from 'lucide-react';
import { ROLE_PERMISSIONS } from '../../data/campusSeed';
import { useNetwork } from '../../store/networkStore';
import { ActiveModule } from '../../types/network';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from '../common/MotionPrimitives';
import { ThemeToggleButton } from '../common/ThemeToggleButton';

const PAGE_TITLES: Record<ActiveModule, string> = {
  dashboard: 'Network Dashboard',
  topology: 'Campus Network Topology',
  designer: 'Network Designer',
  devices: 'Device Manager',
  faults: 'Fault Management',
  recovery: 'Recovery Center',
  comparison: 'Algorithm Comparison',
  analytics: 'Network Analytics',
  history: 'History',
  activity_logs: 'Activity Logs',
  settings: 'Settings',
};

interface TopHeaderProps {
  onOpenMobileMenu: () => void;
  onRequestLogout: () => void;
}

export function TopHeader({ onOpenMobileMenu, onRequestLogout }: TopHeaderProps) {
  const { activeModule, alerts, role, userProfile, setAlertDrawerOpen } = useNetwork();

  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  const unreadAlerts = alerts.filter((a) => !a.read).length;

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b-2 border-[#E2E8F0] bg-white px-4 sm:px-6">
      {/* Left: Mobile drawer trigger + Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-[#E2E8F0] bg-white text-[#0F2A4A] hover:bg-[#F1F5F9] lg:hidden shrink-0"
        >
          <Menu className="h-5 w-5" strokeWidth={2} />
        </button>
        <div className="min-w-0 overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.h1
              key={activeModule}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
              className="font-display text-xl font-bold tracking-tight text-[#0F2A4A] truncate"
            >
              {PAGE_TITLES[activeModule]}
            </motion.h1>
          </AnimatePresence>
        </div>
      </div>

      {/* Right: Day/Night Toggle + Notification Bell + Profile Avatar */}
      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        <ThemeToggleButton showLabel className="hidden sm:inline-flex" />
        <ThemeToggleButton className="sm:hidden" />

        <motion.button
          type="button"
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.94 }}
          transition={SPRING_SNAPPY}
          onClick={() => setAlertDrawerOpen(true)}
          aria-label={`Open Alert Center (${unreadAlerts} unread)`}
          className="relative flex h-10 w-10 items-center justify-center rounded-lg border-2 border-[#E2E8F0] bg-white text-[#0F2A4A] hover:border-[#0F2A4A] hover:bg-[#F8FAFC] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
        >
          <Bell className="h-5 w-5" strokeWidth={2} />
          <AnimatePresence>
            {unreadAlerts > 0 && (
              <motion.span
                key={`badge-${unreadAlerts}`}
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.5, opacity: 0 }}
                transition={SPRING_SNAPPY}
                className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#0F766E] px-1 font-mono text-xs font-bold tabular-nums text-white dark:bg-[#14B8A6] dark:text-[#0B1120]"
              >
                {unreadAlerts > 9 ? '9+' : unreadAlerts}
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>

        <div ref={profileRef} className="relative">
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            transition={SPRING_SNAPPY}
            onClick={() => setProfileOpen((v) => !v)}
            className="flex items-center gap-2.5 rounded-lg border-2 border-[#E2E8F0] bg-white py-1.5 pl-2 pr-3 text-left hover:border-[#0F2A4A] hover:bg-[#F8FAFC] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#0F2A4A] text-sm font-bold text-white shrink-0">
              {userProfile.initials}
            </div>
            <div className="hidden sm:block leading-tight">
              <div className="text-sm font-bold text-[#0F2A4A] whitespace-nowrap">
                {userProfile.name}
              </div>
              <div className="text-xs font-medium text-[#64748B] whitespace-nowrap">
                {ROLE_PERMISSIONS[role].label}
              </div>
            </div>
            <motion.span
              animate={{ rotate: profileOpen ? 180 : 0 }}
              transition={SPRING_SNAPPY}
              className="hidden sm:flex"
            >
              <ChevronDown className="h-4 w-4 text-[#64748B]" strokeWidth={2} />
            </motion.span>
          </motion.button>

          <AnimatePresence>
            {profileOpen && (
              <motion.div
                key="profile-menu"
                initial={{ opacity: 0, y: -6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.97 }}
                transition={SPRING_SNAPPY}
                style={{ transformOrigin: 'top right' }}
                className="absolute right-0 mt-2 w-64 rounded-xl border-2 border-[#E2E8F0] bg-white p-2"
              >
                <div className="border-b border-[#E2E8F0] px-3 py-2.5">
                  <div className="text-base font-bold text-[#0F2A4A]">{userProfile.name}</div>
                  <div className="mt-0.5 text-sm text-[#64748B] truncate">{userProfile.email}</div>
                </div>

                <div className="pt-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onRequestLogout();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-base font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors"
                  >
                    <LogOut className="h-4 w-4" strokeWidth={2} />
                    <span>Logout</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
