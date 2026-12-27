import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Lock, LogIn, Mail } from 'lucide-react';
import { ROLE_PROFILES } from '../../data/campusSeed';
import { useNetwork } from '../../store/networkStore';
import { SPRING_SMOOTH, SPRING_SNAPPY } from '../common/MotionPrimitives';
import { ThemeToggleButton } from '../common/ThemeToggleButton';
import { CampusLogo } from '../layout/CampusLogo';

type LoginRoleOption = 'admin' | 'viewer';

const ACCOUNT_OPTIONS: {
  role: LoginRoleOption;
  label: string;
  email: string;
}[] = [
  {
    role: 'admin',
    label: 'Admin',
    email: ROLE_PROFILES.admin.email,
  },
  {
    role: 'viewer',
    label: 'Viewer',
    email: ROLE_PROFILES.viewer.email,
  },
];

interface LoginViewProps {
  initialRole?: LoginRoleOption;
  onBackToHome?: () => void;
}

export function LoginView({ initialRole, onBackToHome }: LoginViewProps) {
  const { signIn } = useNetwork();

  const startRole: LoginRoleOption = initialRole ?? 'admin';
  const [selectedRole, setSelectedRole] = useState<LoginRoleOption>(startRole);
  const [email, setEmail] = useState(
    startRole === 'viewer' ? ROLE_PROFILES.viewer.email : ROLE_PROFILES.admin.email
  );
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!initialRole) return;
    const account = ACCOUNT_OPTIONS.find((a) => a.role === initialRole);
    setSelectedRole(initialRole);
    if (account) setEmail(account.email);
    setPassword('');
    setError(null);
  }, [initialRole]);

  const activeAccount = ACCOUNT_OPTIONS.find((a) => a.role === selectedRole) ?? ACCOUNT_OPTIONS[0];

  const handleSelectRole = (nextRole: LoginRoleOption) => {
    const account = ACCOUNT_OPTIONS.find((a) => a.role === nextRole);
    setSelectedRole(nextRole);
    if (account) setEmail(account.email);
    setPassword('');
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const result = signIn(email, password);
    if (!result.ok) {
      setError(result.error ?? 'Sign in failed.');
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-12 text-[#1E293B]">
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={SPRING_SMOOTH}
        className="w-full max-w-md"
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          {onBackToHome ? (
            <motion.button
              type="button"
              whileHover={{ x: -2 }}
              whileTap={{ scale: 0.97 }}
              transition={SPRING_SNAPPY}
              onClick={onBackToHome}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F2A4A] transition-colors hover:text-[#0F766E]"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={2} />
              <span>Back to CampusNet Overview</span>
            </motion.button>
          ) : (
            <span />
          )}
          <ThemeToggleButton showLabel />
        </div>

        <div className="rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-8">
          <div className="flex flex-col items-center text-center">
            {onBackToHome ? (
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                transition={SPRING_SNAPPY}
                onClick={onBackToHome}
                className="rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2A4A]"
                aria-label="Return to CampusNet public page"
              >
                <CampusLogo collapsed={false} variant="light" />
              </motion.button>
            ) : (
              <CampusLogo collapsed={false} variant="light" />
            )}
            <h1 className="mt-6 font-display text-2xl font-bold tracking-tight text-[#0F2A4A]">
              Sign in to CampusNet
            </h1>
            <p className="mt-2 text-base leading-snug text-[#64748B]">
              Select Admin or Viewer to open the university IT console.
            </p>
          </div>

          {/* Role Selector with shared-element Deep Navy pill */}
          <div className="mt-6 grid grid-cols-2 gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] p-1">
            {ACCOUNT_OPTIONS.map((opt) => {
              const active = selectedRole === opt.role;
              return (
                <button
                  key={opt.role}
                  type="button"
                  onClick={() => handleSelectRole(opt.role)}
                  className={`relative rounded-md py-2.5 text-sm font-semibold transition-colors ${
                    active ? 'text-white' : 'text-[#475569] hover:text-[#0F2A4A]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="login-role-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-md bg-[#0F2A4A]"
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label htmlFor="login-email" className="block text-sm font-semibold text-[#1E293B]">
                Email Address
              </label>
              <div className="relative mt-2">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  strokeWidth={2}
                />
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(null);
                  }}
                  autoComplete="username"
                  required
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] py-3 pl-10 pr-3.5 text-base text-[#1E293B] placeholder-[#64748B] focus:border-[#0F2A4A] focus:outline-none focus:ring-2 focus:ring-[#0F2A4A]/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-semibold text-[#1E293B]">
                Password
              </label>
              <div className="relative mt-2">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  strokeWidth={2}
                />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError(null);
                  }}
                  placeholder="Enter password"
                  autoComplete="current-password"
                  required
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] py-3 pl-10 pr-11 text-base text-[#1E293B] placeholder-[#64748B] focus:border-[#0F2A4A] focus:outline-none focus:ring-2 focus:ring-[#0F2A4A]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F2A4A]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" strokeWidth={2} />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={2} />
                  )}
                </button>
              </div>
            </div>

            <AnimatePresence initial={false}>
              {error && (
                <motion.div
                  key="login-error"
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.98 }}
                  transition={SPRING_SNAPPY}
                  role="alert"
                  className="flex items-center gap-2.5 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-[#991B1B]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" strokeWidth={2} />
                  <span>{error}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <motion.button
              type="submit"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              transition={SPRING_SNAPPY}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F2A4A] px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-[#1E3A5F]"
            >
              <LogIn className="h-4 w-4 text-[#2DD4BF]" strokeWidth={2} />
              <span>Sign In as {activeAccount.label}</span>
            </motion.button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
