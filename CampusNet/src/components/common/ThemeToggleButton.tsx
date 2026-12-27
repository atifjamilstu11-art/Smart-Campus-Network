import { AnimatePresence, motion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../store/themeStore';
import { SPRING_SNAPPY } from './MotionPrimitives';

interface ThemeToggleButtonProps {
  variant?: 'default' | 'navy-header';
  showLabel?: boolean;
  className?: string;
}

export function ThemeToggleButton({
  variant = 'default',
  showLabel = false,
  className = '',
}: ThemeToggleButtonProps) {
  const { isDark, toggleTheme } = useTheme();

  const baseStyles =
    variant === 'navy-header'
      ? 'border border-[#33517A] bg-[#1E3A5F]/60 text-white hover:border-[#2DD4BF] hover:bg-[#1E3A5F] focus-visible:ring-[#2DD4BF]'
      : 'border-2 border-[#E2E8F0] bg-white text-[#0F2A4A] hover:border-[#0F766E] hover:text-[#0F766E] dark:border-[#263449] dark:bg-[#131C2E] dark:text-[#E2E8F0] dark:hover:border-[#2DD4BF] dark:hover:text-[#2DD4BF] focus-visible:ring-[#0F766E] dark:focus-visible:ring-[#2DD4BF]';

  return (
    <motion.button
      type="button"
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.94 }}
      transition={SPRING_SNAPPY}
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to Day theme' : 'Switch to Night theme'}
      title={isDark ? 'Switch to Day theme' : 'Switch to Night theme'}
      className={`inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 ${
        showLabel ? 'px-3.5 text-sm' : 'w-10'
      } ${baseStyles} ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {isDark ? (
          <motion.span
            key="theme-sun"
            initial={{ rotate: -45, opacity: 0, scale: 0.7 }}
            animate={{ rotate: 0, opacity: 1, scale: 1 }}
            exit={{ rotate: 45, opacity: 0, scale: 0.7 }}
            transition={SPRING_SNAPPY}
            className="flex items-center justify-center text-[#2DD4BF]"
          >
            <Sun className="h-4.5 w-4.5" strokeWidth={2} />
          </motion.span>
        ) : (
          <motion.span
            key="theme-moon"
            initial={{ rotate: 45, opacity: 0, scale: 0.7 }}
            animate={{ rotate: 0, opacity: 1, scale: 1 }}
            exit={{ rotate: -45, opacity: 0, scale: 0.7 }}
            transition={SPRING_SNAPPY}
            className="flex items-center justify-center"
          >
            <Moon className="h-4.5 w-4.5" strokeWidth={2} />
          </motion.span>
        )}
      </AnimatePresence>
      {showLabel && (
        <span className="whitespace-nowrap">{isDark ? 'Day' : 'Night'}</span>
      )}
    </motion.button>
  );
}
