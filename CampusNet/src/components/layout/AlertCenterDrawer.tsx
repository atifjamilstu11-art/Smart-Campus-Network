import { AnimatePresence, motion } from 'motion/react';
import { Bell, CheckCheck, MapPin, X } from 'lucide-react';
import { useNetwork } from '../../store/networkStore';
import { FAULT_SEVERITY_META } from '../../utils/faultMeta';
import { SPRING_SMOOTH, SPRING_SNAPPY } from '../common/MotionPrimitives';

export function AlertCenterDrawer() {
  const {
    alerts,
    alertDrawerOpen,
    setAlertDrawerOpen,
    markAlertRead,
    markAllAlertsRead,
    openTopologyWithDevice,
    toasts,
    dismissToast,
  } = useNetwork();

  const unreadCount = alerts.filter((a) => !a.read).length;

  return (
    <>
      {/* Right-Side Persistent Alert Center Drawer */}
      <AnimatePresence>
        {alertDrawerOpen && (
          <motion.div
            key="alert-drawer-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex justify-end"
          >
            <div
              className="fixed inset-0 bg-[#0F2A4A]/45"
              onClick={() => setAlertDrawerOpen(false)}
              aria-hidden="true"
            />
            <motion.aside
              aria-label="Alert Center"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={SPRING_SMOOTH}
              className="relative z-10 flex h-full w-full max-w-md flex-col border-l-2 border-[#E2E8F0] bg-white"
            >
              <div className="flex items-center justify-between border-b-2 border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <Bell className="h-5 w-5 text-[#0F766E]" strokeWidth={2} />
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0F2A4A]">
                      Alert Center
                    </h2>
                    <p className="text-sm text-[#64748B] tabular-nums">
                      {unreadCount} unread · {alerts.length} total alerts
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllAlertsRead}
                      className="flex items-center gap-1.5 rounded-lg border-2 border-[#E2E8F0] bg-white px-3 py-1.5 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] transition-colors"
                    >
                      <CheckCheck className="h-4 w-4 text-[#0F766E]" strokeWidth={2} />
                      <span>Mark read</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setAlertDrawerOpen(false)}
                    aria-label="Close Alert Center"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F2A4A] transition-colors"
                  >
                    <X className="h-5 w-5" strokeWidth={2} />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-[#E2E8F0]">
                {alerts.length === 0 ? (
                  <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                    <Bell className="h-10 w-10 text-[#94A3B8]" strokeWidth={2} />
                    <h3 className="mt-3 text-base font-bold text-[#0F2A4A]">No active alerts</h3>
                    <p className="mt-1 text-base text-[#64748B]">
                      Simulated device failures, link drops, and recovery notifications appear here.
                    </p>
                  </div>
                ) : (
                  alerts.map((alert, idx) => {
                    const cfg = FAULT_SEVERITY_META[alert.severity];
                    const Icon = cfg.icon;
                    return (
                      <motion.div
                        key={alert.id}
                        initial={{ opacity: 0, x: 14 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ ...SPRING_SNAPPY, delay: Math.min(idx * 0.03, 0.24) }}
                        className={`px-5 py-4 transition-colors ${
                          alert.read ? 'bg-white opacity-75' : 'bg-[#F0FDFA]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <Icon strokeWidth={2} className={`mt-0.5 h-5 w-5 shrink-0 ${cfg.textClass}`} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 text-sm text-[#64748B]">
                                <span className={`font-bold ${cfg.textClass}`}>
                                  {cfg.label}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums font-mono">
                                  {new Date(alert.createdAt).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                              <h3 className="mt-1 text-base font-bold text-[#0F2A4A]">
                                {alert.title}
                              </h3>
                              <p className="mt-1 text-sm leading-relaxed text-[#1E293B]">
                                {alert.message}
                              </p>
                            </div>
                          </div>
                          {!alert.read && (
                            <button
                              type="button"
                              onClick={() => markAlertRead(alert.id)}
                              className="shrink-0 text-sm font-bold text-[#0F2A4A] hover:text-[#0F766E] hover:underline"
                            >
                              Read
                            </button>
                          )}
                        </div>

                        {alert.relatedComponentId && (
                          <div className="mt-3 flex items-center gap-2 pl-7">
                            <button
                              type="button"
                              onClick={() => {
                                markAlertRead(alert.id);
                                openTopologyWithDevice(alert.relatedComponentId!);
                                setAlertDrawerOpen(false);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#E2E8F0] bg-white px-3 py-1.5 text-sm font-semibold text-[#0F2A4A] hover:border-[#0F2A4A] hover:bg-[#F8FAFC] transition-colors"
                            >
                              <MapPin className="h-4 w-4 text-[#0F766E]" strokeWidth={2} />
                              <span>Inspect on Campus Map</span>
                            </button>
                          </div>
                        )}
                      </motion.div>
                    );
                  })
                )}
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Immediate Toast Notification Stack */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-96 max-w-[calc(100vw-2.5rem)] flex-col gap-2.5"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const accent =
              toast.tone === 'red'
                ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                : toast.tone === 'amber'
                ? 'border-[#5EEAD4] bg-[#F0FDFA] text-[#134E4A]'
                : toast.tone === 'blue'
                ? 'border-[#CBD5E1] bg-white text-[#0F2A4A]'
                : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]';
            return (
              <motion.div
                key={toast.id}
                layout
                initial={{ opacity: 0, x: 28, scale: 0.96 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 24, scale: 0.96 }}
                transition={SPRING_SNAPPY}
                className={`pointer-events-auto flex items-start justify-between gap-3 rounded-xl border-2 px-4 py-3.5 ${accent}`}
              >
                <div className="min-w-0">
                  <div className="text-base font-bold">{toast.title}</div>
                  <div className="mt-0.5 text-sm leading-relaxed text-[#1E293B]">
                    {toast.message}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="text-[#64748B] hover:text-[#0F2A4A] shrink-0 transition-colors"
                >
                  <X className="h-4 w-4" strokeWidth={2} />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </>
  );
}
