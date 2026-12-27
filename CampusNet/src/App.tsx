import { useLayoutEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AlertTriangle, X } from 'lucide-react';
import { NetworkAnalyticsView } from './components/analytics/NetworkAnalyticsView';
import { LoginView } from './components/auth/LoginView';
import { ConfirmModal } from './components/common/ConfirmModal';
import { LandingView } from './components/landing/LandingView';
import { DashboardView } from './components/dashboard/DashboardView';
import { NetworkDesignerView } from './components/designer/NetworkDesignerView';
import { DeviceManagerView } from './components/devices/DeviceManagerView';
import { FaultManagementView } from './components/faults/FaultManagementView';
import { ActivityLogsView } from './components/history/ActivityLogsView';
import { HistoryView } from './components/history/HistoryView';
import { AlertCenterDrawer } from './components/layout/AlertCenterDrawer';
import { Sidebar } from './components/layout/Sidebar';
import { TopHeader } from './components/layout/TopHeader';
import { AlgorithmComparisonView } from './components/recovery/AlgorithmComparisonView';
import { RecoveryCenterView } from './components/recovery/RecoveryCenterView';
import { SettingsView } from './components/settings/SettingsView';
import { NetworkTopologyView } from './components/topology/NetworkTopologyView';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from './components/common/MotionPrimitives';
import { NetworkProvider, useNetwork } from './store/networkStore';
import { ThemeProvider } from './store/themeStore';

function AppShell() {
  const {
    activeModule,
    isAuthenticated,
    signOut,
    resetSimulation,
    userProfile,
    pendingModule,
    cancelPendingModule,
    confirmDiscardAndNavigate,
    confirmSaveAndNavigate,
  } = useNetwork();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [authView, setAuthView] = useState<'landing' | 'login'>('landing');
  const [preferredLoginRole, setPreferredLoginRole] = useState<'admin' | 'viewer' | undefined>(
    undefined
  );

  const resetScrollTop = () => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  };

  useLayoutEffect(() => {
    resetScrollTop();
  }, [authView, isAuthenticated]);

  if (!isAuthenticated) {
    if (authView === 'login') {
      return (
        <LoginView
          initialRole={preferredLoginRole}
          onBackToHome={() => {
            resetScrollTop();
            setAuthView('landing');
          }}
        />
      );
    }

    return (
      <LandingView
        onNavigateLogin={(role) => {
          resetScrollTop();
          setPreferredLoginRole(role);
          setAuthView('login');
        }}
      />
    );
  }

  // Decide which main page view to show based on the selected sidebar module.
  const renderActiveModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return <DashboardView onRequestReset={() => setResetModalOpen(true)} />;
      case 'topology':
        return <NetworkTopologyView onRequestReset={() => setResetModalOpen(true)} />;
      case 'designer':
        return <NetworkDesignerView />;
      case 'devices':
        return <DeviceManagerView />;
      case 'faults':
        return <FaultManagementView onRequestReset={() => setResetModalOpen(true)} />;
      case 'recovery':
        return <RecoveryCenterView />;
      case 'comparison':
        return <AlgorithmComparisonView />;
      case 'analytics':
        return <NetworkAnalyticsView />;
      case 'history':
        return <HistoryView />;
      case 'activity_logs':
        return <ActivityLogsView />;
      default:
        return <SettingsView onRequestLogout={() => setLogoutModalOpen(true)} />;
    }
  };

  return (
    <motion.div
      key="app-console"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
      className="flex min-h-screen bg-[#F8FAFC] text-[#1E293B]"
    >
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopHeader
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onRequestLogout={() => setLogoutModalOpen(true)}
        />

        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-5 sm:px-6 lg:px-7">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeModule}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
            >
              {renderActiveModule()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Persistent Right-Side Alert Center Drawer + Toasts */}
      <AlertCenterDrawer />

      {/* Centered Confirmation Modal: Unsaved Designer Changes (Save / Discard / Cancel) */}
      <AnimatePresence>
        {pendingModule && (
          <motion.div
            key="unsaved-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="unsaved-modal-title"
          >
            <div
              className="fixed inset-0 bg-[#0F2A4A]/50 dark:bg-black/65"
              onClick={cancelPendingModule}
              aria-hidden="true"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={SPRING_SNAPPY}
              className="relative z-10 w-full max-w-md rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-6"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#5EEAD4] bg-[#CCFBF1] text-[#0F766E]">
                    <AlertTriangle className="h-5 w-5" strokeWidth={2} />
                  </div>
                  <div>
                    <h2
                      id="unsaved-modal-title"
                      className="font-display text-lg font-bold text-[#0F2A4A]"
                    >
                      Unsaved Network Changes
                    </h2>
                    <p className="mt-1.5 text-base leading-relaxed text-[#1E293B]">
                      You have unsaved edits in Network Designer. Save them before leaving?
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={cancelPendingModule}
                  aria-label="Cancel navigation"
                  className="rounded-lg p-1 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F2A4A] transition-colors"
                >
                  <X className="h-5 w-5" strokeWidth={2} />
                </button>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={cancelPendingModule}
                  className="rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-sm font-semibold text-[#1E293B] hover:bg-[#F1F5F9] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmDiscardAndNavigate}
                  className="rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm font-semibold text-[#B91C1C] hover:bg-red-100 transition-colors"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={confirmSaveAndNavigate}
                  className="rounded-lg bg-[#0F2A4A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E3A5F] transition-colors"
                >
                  Save & Continue
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Centered Confirmation Modal: Reset Simulation */}
      <ConfirmModal
        open={resetModalOpen}
        title="Reset Campus Network Simulation?"
        description="Restores all configured devices and links to normal status and clears active simulation faults while preserving fault records and activity logs."
        confirmLabel="Reset Simulation"
        confirmTone="emerald"
        onCancel={() => setResetModalOpen(false)}
        onConfirm={() => {
          resetSimulation();
          setResetModalOpen(false);
        }}
      />

      {/* Centered Confirmation Modal: Logout */}
      <ConfirmModal
        open={logoutModalOpen}
        title="Confirm Logout"
        description={`Sign out of ${userProfile.name} (${userProfile.email}) and return to the sign-in screen?`}
        confirmLabel="Sign Out"
        confirmTone="red"
        onCancel={() => setLogoutModalOpen(false)}
        onConfirm={() => {
          setLogoutModalOpen(false);
          setAuthView('login');
          signOut();
        }}
      />
    </motion.div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <NetworkProvider>
          <AppShell />
        </NetworkProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
