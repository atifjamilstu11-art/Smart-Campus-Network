import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, X } from 'lucide-react';
import { SPRING_SNAPPY } from './MotionPrimitives';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  confirmTone?: 'emerald' | 'navy' | 'amber' | 'red';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  confirmTone = 'navy',
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const iconToneClass =
    confirmTone === 'red'
      ? 'bg-red-50 text-[#DC2626] border-red-200'
      : 'bg-[#CCFBF1] text-[#0F766E] border-[#5EEAD4]';

  const confirmBtnClass =
    confirmTone === 'red'
      ? 'bg-[#B91C1C] hover:bg-[#991B1B] text-white'
      : confirmTone === 'amber'
        ? 'bg-[#0F766E] hover:bg-[#115E59] text-white'
        : 'bg-[#0F2A4A] hover:bg-[#1E3A5F] text-white';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="confirm-modal-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-modal-title"
        >
          <div
            className="fixed inset-0 bg-[#0F2A4A]/50"
            onClick={onCancel}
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
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border ${iconToneClass}`}
                >
                  <AlertTriangle className="h-5 w-5" strokeWidth={2} />
                </div>
                <div>
                  <h2
                    id="confirm-modal-title"
                    className="font-display text-lg font-bold text-[#0F2A4A]"
                  >
                    {title}
                  </h2>
                  <p className="mt-1.5 text-base leading-relaxed text-[#1E293B]">{description}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCancel}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F2A4A] transition-colors"
              >
                <X className="h-5 w-5" strokeWidth={2} />
              </button>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                transition={SPRING_SNAPPY}
                onClick={onCancel}
                className="rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2.5 text-sm font-semibold text-[#1E293B] hover:bg-[#F1F5F9] transition-colors"
              >
                Cancel
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                transition={SPRING_SNAPPY}
                onClick={onConfirm}
                className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${confirmBtnClass}`}
              >
                {confirmLabel}
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
