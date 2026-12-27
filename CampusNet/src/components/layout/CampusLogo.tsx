interface CampusLogoProps {
  collapsed?: boolean;
  variant?: 'light' | 'dark';
}

interface CampusLogoMarkProps {
  size?: number;
  className?: string;
}

/**
 * Geometric CampusNet emblem: hexagonal redundant mesh frame with an active
 * teal routing path connecting the core hub to campus perimeter nodes.
 */
export function CampusLogoMark({ size = 24, className = '' }: CampusLogoMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Outer hexagonal resilience frame */}
      <path
        d="M16 3.5L26.8 9.75V22.25L16 28.5L5.2 22.25V9.75L16 3.5Z"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinejoin="round"
        strokeOpacity="0.92"
      />
      {/* Active teal routing path linking top-left, core hub, and bottom-right */}
      <path
        d="M10.2 12.6L16 16L21.8 19.4"
        stroke="#2DD4BF"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Cross-link redundancy paths */}
      <path
        d="M16 9.2V16L10.2 20.4M21.8 12.6L16 16"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.8"
      />
      {/* Outer campus nodes */}
      <circle cx="16" cy="9.2" r="2.1" fill="currentColor" />
      <circle cx="10.2" cy="12.6" r="2.2" fill="#2DD4BF" />
      <circle cx="21.8" cy="12.6" r="1.9" fill="currentColor" />
      <circle cx="10.2" cy="20.4" r="1.9" fill="currentColor" />
      <circle cx="21.8" cy="19.4" r="2.2" fill="#2DD4BF" />
      {/* Active core hub node */}
      <circle cx="16" cy="16" r="3.4" fill="#0F2A4A" stroke="#2DD4BF" strokeWidth="2.2" />
    </svg>
  );
}

export function CampusLogo({ collapsed = false, variant = 'dark' }: CampusLogoProps) {
  const isLight = variant === 'light';

  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 ${
          isLight
            ? 'border-[#0F766E] bg-[#0F2A4A]'
            : 'border-[#2DD4BF]/80 bg-[#143055]'
        }`}
      >
        <CampusLogoMark size={26} className="text-white" />
      </div>
      {!collapsed && (
        <div className="min-w-0 leading-tight">
          <div
            className={`font-display text-lg font-extrabold tracking-tight whitespace-nowrap ${
              isLight ? 'text-[#0F2A4A]' : 'text-white'
            }`}
          >
            <span>Campus</span>
            <span className={isLight ? 'text-[#0F766E]' : 'text-[#2DD4BF]'}>Net</span>
          </div>
          <div
            className={`text-xs font-medium truncate ${
              isLight ? 'text-[#64748B]' : 'text-[#CBD5E1]'
            }`}
          >
            University IT Network
          </div>
        </div>
      )}
    </div>
  );
}
