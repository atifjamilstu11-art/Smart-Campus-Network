import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useScroll, useTransform } from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  Check,
  FileDown,
  GitBranch,
  KeyRound,
  Menu,
  Network,
  ShieldCheck,
  X,
} from 'lucide-react';
import campusIsometricImg from '../../assets/images/campus_it_isometric_1798360503671.jpg';
import { ROLE_PROFILES } from '../../data/campusSeed';
import {
  EASE_OUT_EXPO,
  InteractiveCard,
  MotionButton,
  MotionReveal,
  SPRING_SMOOTH,
  SPRING_SNAPPY,
  ScrollProgressBar,
  StaggerGroup,
  StaggerItem,
} from '../common/MotionPrimitives';
import { ThemeToggleButton } from '../common/ThemeToggleButton';
import { CampusLogoMark } from '../layout/CampusLogo';
import { useTheme } from '../../store/themeStore';

type PlatformTabId = 'dashboard' | 'designer' | 'recovery' | 'analytics';
type AlgorithmMode = 'both' | 'dijkstra' | 'bfs';
type LegalModalId = 'privacy' | 'terms' | 'contact' | null;

interface LandingViewProps {
  onNavigateLogin: (preferredRole?: 'admin' | 'viewer') => void;
}

const NAV_LINKS: { label: string; target: string }[] = [
  { label: 'Platform', target: 'platform' },
  { label: 'Capabilities', target: 'capabilities' },
  { label: 'Recovery', target: 'recovery' },
  { label: 'Architecture', target: 'architecture' },
  { label: 'About', target: 'about' },
];

const PLATFORM_TABS: {
  id: PlatformTabId;
  label: string;
  heading: string;
  summary: string;
  points: string[];
}[] = [
  {
    id: 'dashboard',
    label: 'Dashboard & Topology',
    heading: 'Live campus visibility',
    summary: 'Track health, faults, devices, and activity on one map.',
    points: [
      'Health scoring across five campus zones',
      'Customizable widgets and clock format',
    ],
  },
  {
    id: 'designer',
    label: 'Network Designer',
    heading: 'Design custom topologies',
    summary: 'Place devices, set link weights, and save layouts locally.',
    points: [
      'Routers, switches, servers, PCs, and APs',
      'Unsaved-change protection before leaving',
    ],
  },
  {
    id: 'recovery',
    label: 'Fault & Recovery',
    heading: 'Isolate and restore outages',
    summary: 'View only faulty links and restore everything in one click.',
    points: [
      'Isolated-device detection and reconnection',
      'Side-by-side Dijkstra and BFS routing',
    ],
  },
  {
    id: 'analytics',
    label: 'Analytics & PDF',
    heading: 'Reports from real history',
    summary: 'Filter past faults, recoveries, and logins—export to PDF.',
    points: [
      'Severity and department breakdowns',
      'One-click A4 PDF history export',
    ],
  },
];

type GraphNodeId = 'cs' | 'north' | 'core' | 'transit' | 'south' | 'lib' | 'eng';

interface GraphNodeMeta {
  id: GraphNodeId;
  label: string;
}

const GRAPH_NODE_META: GraphNodeMeta[] = [
  { id: 'cs', label: 'CS Block' },
  { id: 'north', label: 'North Dist.' },
  { id: 'core', label: 'Core Router' },
  { id: 'transit', label: 'Fiber Transit' },
  { id: 'south', label: 'South Dist.' },
  { id: 'lib', label: 'Library Sw.' },
  { id: 'eng', label: 'Eng. Wing' },
];

type NodeCoord = { x: number; y: number; labelOffsetY: number };

const GRAPH_LAYOUTS: Record<AlgorithmMode, Record<GraphNodeId, NodeCoord>> = {
  // Symmetrical dual-path split: failed direct uplink in center, Dijkstra arched above, BFS routed below
  both: {
    north: { x: 108, y: 156, labelOffsetY: -22 },
    transit: { x: 264, y: 74, labelOffsetY: -20 },
    south: { x: 416, y: 74, labelOffsetY: -20 },
    lib: { x: 572, y: 156, labelOffsetY: -22 },
    core: { x: 340, y: 244, labelOffsetY: 26 },
    cs: { x: 108, y: 258, labelOffsetY: 26 },
    eng: { x: 572, y: 258, labelOffsetY: 26 },
  },
  // Express arch bridge emphasizing Dijkstra's lowest-cost 3-hop spine
  dijkstra: {
    north: { x: 92, y: 120, labelOffsetY: -19 },
    transit: { x: 260, y: 68, labelOffsetY: -19 },
    south: { x: 432, y: 68, labelOffsetY: -19 },
    lib: { x: 592, y: 120, labelOffsetY: -19 },
    cs: { x: 124, y: 244, labelOffsetY: 26 },
    core: { x: 344, y: 232, labelOffsetY: 26 },
    eng: { x: 572, y: 244, labelOffsetY: 26 },
  },
  // Breadth-first hop-layer wave (Hop 0 -> Hop 1 -> Hop 2)
  bfs: {
    north: { x: 100, y: 158, labelOffsetY: -19 },
    cs: { x: 278, y: 60, labelOffsetY: -18 },
    transit: { x: 338, y: 128, labelOffsetY: -18 },
    core: { x: 278, y: 240, labelOffsetY: 26 },
    eng: { x: 538, y: 66, labelOffsetY: -18 },
    south: { x: 576, y: 156, labelOffsetY: -18 },
    lib: { x: 518, y: 248, labelOffsetY: 26 },
  },
};

const LAYOUT_META: Record<AlgorithmMode, { label: string; hint: string }> = {
  both: {
    label: 'Dual-Path Split',
    hint: 'Top arch: Dijkstra (Cost 13, 3 hops) · Bottom path: BFS (2 hops, Cost 68)',
  },
  dijkstra: { label: 'Cost-Spine Arch', hint: 'Cheapest route stretched across top' },
  bfs: { label: 'Hop-Layer Wave', hint: 'Nodes grouped by hop count (0 → 1 → 2)' },
};

const GRAPH_EDGES: {
  from: GraphNodeId;
  to: GraphNodeId;
  cost: number;
  dijkstra?: boolean;
  bfs?: boolean;
  failed?: boolean;
}[] = [
  { from: 'cs', to: 'north', cost: 4 },
  { from: 'cs', to: 'core', cost: 8 },
  { from: 'north', to: 'core', cost: 32, bfs: true },
  { from: 'north', to: 'transit', cost: 3, dijkstra: true },
  { from: 'north', to: 'lib', cost: 10, failed: true },
  { from: 'transit', to: 'south', cost: 4, dijkstra: true },
  { from: 'transit', to: 'eng', cost: 9 },
  { from: 'core', to: 'south', cost: 14 },
  { from: 'core', to: 'lib', cost: 36, bfs: true },
  { from: 'south', to: 'lib', cost: 6, dijkstra: true },
  { from: 'south', to: 'eng', cost: 7 },
];

const GRAPH_MORPH_SPRING = { type: 'spring' as const, stiffness: 170, damping: 22, mass: 0.9 };

const LEGAL_COPY: Record<
  Exclude<LegalModalId, null>,
  { title: string; subtitle: string; body: string[] }
> = {
  privacy: {
    title: 'Privacy & Local Storage',
    subtitle: 'How CampusNet handles your data',
    body: [
      'CampusNet runs completely inside your web browser. Topologies, simulated faults, recovery records, login logs, and custom password settings are stored locally using browser storage on your device.',
      'No personal account credentials, network designs, or PDF exports are transmitted to external servers.',
      'Clearing your browser site data or selecting Reset Simulation inside the console will clear or restore local simulation records.',
    ],
  },
  terms: {
    title: 'Terms of Use',
    subtitle: 'Simulation & educational environment notice',
    body: [
      'CampusNet is designed for campus network modeling, fault-response rehearsal, routing algorithm education, and operational reporting.',
      'Built-in role accounts (Admin and Viewer) enforce permission boundaries within the console interface and should be treated as local workspace profiles rather than enterprise identity federation.',
      'All link metrics, node states, and recovery runs represent the topology you construct and simulate inside the application.',
    ],
  },
  contact: {
    title: 'CampusNet Documentation & Support',
    subtitle: 'Getting started with the console',
    body: [
      'Use the Log In button to enter the console as an Admin (full design, fault simulation, recovery, and settings access) or as a Viewer (read-only monitoring, comparisons, and report viewing).',
      'Default local credentials are shown directly on the sign-in screen until customized in Settings.',
      'For academic demonstrations or offline laptop use, build and serve the application locally so all assets and PDF generation continue working without external services.',
    ],
  },
};

function BrandMark() {
  return (
    <span className="flex items-center gap-2.5 select-none">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#2DD4BF]/80 bg-[#143055]">
        <CampusLogoMark size={24} className="text-white" />
      </span>
      <span className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap">
        <span>Campus</span>
        <span className="text-[#2DD4BF]">Net</span>
      </span>
    </span>
  );
}

export function LandingView({ onNavigateLogin }: LandingViewProps) {
  const { isDark } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeNav, setActiveNav] = useState<string>('platform');
  const [hoveredNav, setHoveredNav] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<PlatformTabId>('dashboard');
  const [algoMode, setAlgoMode] = useState<AlgorithmMode>('both');
  const [legalModal, setLegalModal] = useState<LegalModalId>(null);
  const [imgError, setImgError] = useState(false);
  const [revealedSections, setRevealedSections] = useState<Set<string>>(() => new Set());

  const heroSectionRef = useRef<HTMLElement>(null);
  const manualScrollLockRef = useRef<number>(0);
  const { scrollYProgress: heroScroll } = useScroll({
    target: heroSectionRef,
    offset: ['start start', 'end start'],
  });
  const heroImageY = useTransform(heroScroll, [0, 1], ['0%', '6%']);

  const currentTab = PLATFORM_TABS.find((t) => t.id === activeTab) ?? PLATFORM_TABS[0];
  const currentCoords = GRAPH_LAYOUTS[algoMode];
  const currentLayoutMeta = LAYOUT_META[algoMode];

  useEffect(() => {
    let rafId = 0;
    const updateActiveNavFromScroll = () => {
      if (Date.now() < manualScrollLockRef.current) return;
      const probeY = window.scrollY + 180;
      let nextActive = NAV_LINKS[0].target;
      for (const link of NAV_LINKS) {
        const el = document.getElementById(link.target);
        if (el && el.offsetTop <= probeY) {
          nextActive = link.target;
        }
      }
      setActiveNav(nextActive);
    };

    const handleScroll = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateActiveNavFromScroll);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    updateActiveNavFromScroll();
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const scrollToSection = (id: string, tab?: PlatformTabId) => {
    setMobileMenuOpen(false);
    setActiveNav(id);
    setRevealedSections((prev) => {
      if (prev.has(id) && (id !== 'architecture' || prev.has('about'))) return prev;
      const next = new Set(prev);
      next.add(id);
      if (id === 'architecture' || id === 'about') {
        next.add('architecture');
        next.add('about');
      }
      return next;
    });
    manualScrollLockRef.current = Date.now() + 750;
    if (tab) setActiveTab(tab);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B]">
      <ScrollProgressBar />

      {/* Deep Academic Navy Single-Row 3-Zone Header with Sliding Indicator */}
      <header className="sticky top-0 z-40 border-b border-[#1E3A5F] bg-[#0F2A4A]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={SPRING_SNAPPY}
            onClick={() => {
              setActiveNav(NAV_LINKS[0].target);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="shrink-0 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14B8A6] rounded-lg"
            aria-label="CampusNet home"
          >
            <BrandMark />
          </motion.button>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 md:flex"
            onMouseLeave={() => setHoveredNav(null)}
            onBlur={() => setHoveredNav(null)}
          >
            {NAV_LINKS.map((link) => {
              const isActive = activeNav === link.target;
              const isHovered = hoveredNav === link.target;
              return (
                <button
                  key={link.target}
                  type="button"
                  onClick={() => scrollToSection(link.target)}
                  onMouseEnter={() => setHoveredNav(link.target)}
                  onFocus={() => setHoveredNav(link.target)}
                  aria-current={isActive ? 'location' : undefined}
                  className={`relative shrink-0 whitespace-nowrap rounded-lg px-4 py-2 text-[15px] font-semibold transition-colors ${
                    isActive ? 'text-white' : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  {/* Sliding pill background on hover */}
                  {isHovered && (
                    <motion.span
                      layoutId="landing-nav-hover"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-[#1E3A5F]"
                    />
                  )}
                  <span className="relative z-10">{link.label}</span>
                  {/* Sliding active underline bar */}
                  {isActive && (
                    <motion.span
                      layoutId="landing-nav-underline"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-x-3 bottom-0.5 z-10 h-0.5 rounded-full bg-[#2DD4BF]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            <ThemeToggleButton variant="navy-header" showLabel className="hidden sm:inline-flex" />
            <ThemeToggleButton variant="navy-header" className="sm:hidden" />
            <MotionButton
              type="button"
              onClick={() => onNavigateLogin()}
              className="whitespace-nowrap rounded-lg bg-[#0F766E] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#115E59]"
            >
              Log In
            </MotionButton>
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              transition={SPRING_SNAPPY}
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#33517A] text-white hover:bg-[#1E3A5F] md:hidden transition-colors"
            >
              <AnimatePresence mode="wait" initial={false}>
                {mobileMenuOpen ? (
                  <motion.span
                    key="close"
                    initial={{ rotate: -90, opacity: 0 }}
                    animate={{ rotate: 0, opacity: 1 }}
                    exit={{ rotate: 90, opacity: 0 }}
                    transition={{ duration: 0.14 }}
                  >
                    <X className="h-5 w-5" strokeWidth={2} />
                  </motion.span>
                ) : (
                  <motion.span
                    key="menu"
                    initial={{ rotate: 90, opacity: 0 }}
                    animate={{ rotate: 0, opacity: 1 }}
                    exit={{ rotate: -90, opacity: 0 }}
                    transition={{ duration: 0.14 }}
                  >
                    <Menu className="h-5 w-5" strokeWidth={2} />
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
        </div>

        {/* Mobile Drawer with Smooth Height & Staggered Slide */}
        <AnimatePresence initial={false}>
          {mobileMenuOpen && (
            <motion.div
              key="landing-mobile-menu"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={SPRING_SMOOTH}
              className="overflow-hidden border-t border-[#1E3A5F] bg-[#0F2A4A] md:hidden"
            >
              <nav aria-label="Mobile navigation" className="flex flex-col gap-1 px-4 py-3">
                {NAV_LINKS.map((link, idx) => {
                  const isActive = activeNav === link.target;
                  return (
                    <motion.button
                      key={link.target}
                      type="button"
                      initial={{ x: -16, opacity: 0 }}
                      animate={{ x: 0, opacity: 1 }}
                      transition={{ ...SPRING_SNAPPY, delay: idx * 0.035 }}
                      onClick={() => scrollToSection(link.target)}
                      className={`relative rounded-lg px-3.5 py-2.5 text-left text-base font-semibold transition-colors ${
                        isActive
                          ? 'bg-[#1E3A5F] text-white'
                          : 'text-[#E2E8F0] hover:bg-[#1E3A5F] hover:text-white'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="landing-mobile-active-bar"
                          transition={SPRING_SNAPPY}
                          className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#2DD4BF]"
                        />
                      )}
                      {link.label}
                    </motion.button>
                  );
                })}
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main>
        {/* Hero Section — Flat Off-White with Deep Navy Typography & Isometric Illustration */}
        <section ref={heroSectionRef} className="overflow-hidden border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
            <div className="grid items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
              <StaggerGroup immediate stagger={0.07} className="flex flex-col justify-center lg:col-span-5">
                <StaggerItem y={14}>
                  <p className="text-sm font-bold tracking-[0.08em] text-[#0F766E] uppercase">
                    University IT Network Console
                  </p>
                </StaggerItem>
                <StaggerItem y={18}>
                  <h1 className="mt-4 font-display text-[clamp(2.25rem,3.8vw,3.35rem)] font-bold leading-[1.1] tracking-tight text-[#0F2A4A]">
                    Monitor, simulate, and restore campus networks.
                  </h1>
                </StaggerItem>
                <StaggerItem y={14}>
                  <p className="mt-5 max-w-lg text-base leading-relaxed text-[#1E293B]">
                    Design topologies, compare Dijkstra and BFS recovery paths, and export PDF
                    reports.
                  </p>
                </StaggerItem>

                <StaggerItem y={14}>
                  <div className="mt-8 flex flex-wrap items-center gap-5">
                    <MotionButton
                      type="button"
                      onClick={() => onNavigateLogin()}
                      className="group inline-flex items-center gap-2 rounded-lg bg-[#0F2A4A] px-6 py-3.5 text-base font-semibold text-white transition-colors hover:bg-[#1E3A5F]"
                    >
                      <span>Log In to Console</span>
                      <ArrowRight
                        className="h-4 w-4 text-[#14B8A6] transition-transform duration-150 group-hover:translate-x-0.5"
                        strokeWidth={2}
                      />
                    </MotionButton>
                    <button
                      type="button"
                      onClick={() => scrollToSection('platform')}
                      className="text-base font-semibold text-[#0F2A4A] underline decoration-[#0F766E] decoration-2 underline-offset-4 transition-colors hover:text-[#1E3A5F]"
                    >
                      Explore Platform
                    </button>
                  </div>
                </StaggerItem>
              </StaggerGroup>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...SPRING_SMOOTH, delay: 0.1 }}
                className="relative overflow-hidden rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-2 lg:col-span-7"
              >
                <div className="overflow-hidden rounded-lg bg-[#F8FAFC]">
                  {imgError ? (
                    <div className="topology-grid-bg flex aspect-[16/9] w-full items-center justify-center p-8">
                      <div className="text-center">
                        <Network className="mx-auto h-12 w-12 text-[#0F2A4A]" strokeWidth={2} />
                        <p className="mt-3 text-base font-semibold text-[#0F2A4A]">
                          University Campus IT Network Architecture
                        </p>
                      </div>
                    </div>
                  ) : (
                    <motion.img
                      style={{ y: heroImageY }}
                      src={campusIsometricImg}
                      alt="Minimalist isometric illustration of a university campus IT network connecting server racks, routers, library, science center, admin, and dormitories"
                      referrerPolicy="no-referrer"
                      onError={() => setImgError(true)}
                      className="aspect-[16/9] h-full w-full object-cover"
                    />
                  )}
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm text-[#64748B]">
                  <span className="font-semibold text-[#0F2A4A]">
                    5 Connected Campus Zones
                  </span>
                  <span className="font-mono font-medium text-[#1E293B]">
                    Core · Library · Science · Admin · Dorms
                  </span>
                </div>
              </motion.div>
            </div>

            {/* 4-Column Unboxed High-Contrast Summary Strip */}
            <StaggerGroup
              immediate
              delayChildren={0.2}
              stagger={0.055}
              className="mt-14 grid grid-cols-2 gap-6 border-t-2 border-[#E2E8F0] pt-8 md:grid-cols-4 md:gap-8"
            >
              <StaggerItem>
                <p className="font-display text-3xl font-bold text-[#0F2A4A] tabular-nums">11</p>
                <p className="mt-1 text-base font-medium text-[#64748B]">Modules</p>
              </StaggerItem>
              <StaggerItem>
                <p className="font-display text-3xl font-bold text-[#0F2A4A] tabular-nums">2</p>
                <p className="mt-1 text-base font-medium text-[#64748B]">Routing Engines</p>
              </StaggerItem>
              <StaggerItem>
                <p className="font-display text-3xl font-bold text-[#0F2A4A] tabular-nums">5</p>
                <p className="mt-1 text-base font-medium text-[#64748B]">Campus Zones</p>
              </StaggerItem>
              <StaggerItem>
                <p className="font-display text-3xl font-bold text-[#0F766E]">PDF</p>
                <p className="mt-1 text-base font-medium text-[#64748B]">History Reports</p>
              </StaggerItem>
            </StaggerGroup>
          </div>
        </section>

        {/* Platform Overview (Pure White Band with Flat High-Contrast Diagram) */}
        <section id="platform" className="scroll-mt-20 border-b border-[#E2E8F0] bg-[#FFFFFF]">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
            <MotionReveal immediate={revealedSections.has('platform')} className="max-w-2xl">
              <p className="text-sm font-bold tracking-[0.08em] text-[#0F766E] uppercase">
                Platform
              </p>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#0F2A4A] sm:text-4xl">
                Core console modules.
              </h2>
            </MotionReveal>

            {/* Interactive Module Switcher with Deep Navy layoutId indicator */}
            <MotionReveal immediate={revealedSections.has('platform')} delay={0.05}>
              <div
                role="tablist"
                aria-label="CampusNet modules"
                className="mt-8 flex flex-wrap gap-2 border-b-2 border-[#E2E8F0] pb-4"
              >
                {PLATFORM_TABS.map((tab) => {
                  const active = tab.id === activeTab;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative rounded-lg px-4 py-2.5 text-base font-semibold transition-colors ${
                        active
                          ? 'text-white'
                          : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F2A4A]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="platform-active-tab"
                          transition={SPRING_SNAPPY}
                          className="absolute inset-0 rounded-lg bg-[#0F2A4A]"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </MotionReveal>

            <div className="mt-10 grid items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentTab.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                  >
                    <h3 className="font-display text-2xl font-bold text-[#0F2A4A]">
                      {currentTab.heading}
                    </h3>
                    <p className="mt-3 text-base leading-relaxed text-[#1E293B]">
                      {currentTab.summary}
                    </p>
                    <ul className="mt-6 space-y-3.5">
                      {currentTab.points.map((pt) => (
                        <li key={pt} className="flex items-start gap-3 text-base text-[#1E293B]">
                          <Check
                            className="mt-1 h-5 w-5 shrink-0 text-[#0F766E]"
                            strokeWidth={2}
                          />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={() => onNavigateLogin()}
                      className="group mt-8 inline-flex items-center gap-2 text-base font-bold text-[#0F2A4A] transition-colors hover:text-[#0F766E]"
                    >
                      <span>Open {currentTab.label} in Console</span>
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                        strokeWidth={2}
                      />
                    </button>
                  </motion.div>
                </AnimatePresence>
              </div>

              <MotionReveal
                immediate={revealedSections.has('platform')}
                delay={0.08}
                className="overflow-hidden rounded-xl border-2 border-[#E2E8F0] bg-[#F8FAFC] p-5 sm:p-6 lg:col-span-7"
              >
                <div className="mb-3 flex items-center justify-between text-sm">
                  <span className="font-bold text-[#0F2A4A]">
                    Campus Zone Architecture · {currentTab.label}
                  </span>
                  <span className="font-mono font-semibold text-[#64748B]">5 Zones</span>
                </div>
                <svg
                  viewBox="0 0 680 310"
                  className="h-auto w-full"
                  role="img"
                  aria-label="Campus network architectural diagram connecting five department zones"
                >
                  {[
                    {
                      x: 24,
                      y: 24,
                      w: 175,
                      h: 105,
                      code: 'BLDG-01',
                      name: 'Computer Science',
                      active: activeTab === 'designer' || activeTab === 'dashboard',
                    },
                    {
                      x: 481,
                      y: 24,
                      w: 175,
                      h: 105,
                      code: 'BLDG-02',
                      name: 'Engineering Wing',
                      active: activeTab === 'analytics' || activeTab === 'dashboard',
                    },
                    {
                      x: 242,
                      y: 96,
                      w: 196,
                      h: 118,
                      code: 'BLDG-00',
                      name: 'Core Data Center',
                      active: true,
                    },
                    {
                      x: 24,
                      y: 181,
                      w: 175,
                      h: 105,
                      code: 'BLDG-03',
                      name: 'Central Library',
                      active: activeTab === 'recovery' || activeTab === 'dashboard',
                    },
                    {
                      x: 481,
                      y: 181,
                      w: 175,
                      h: 105,
                      code: 'BLDG-04',
                      name: 'Admin & Hostels',
                      active: activeTab === 'analytics' || activeTab === 'dashboard',
                    },
                  ].map((z) => (
                    <g key={z.code}>
                      <rect
                        x={z.x}
                        y={z.y}
                        width={z.w}
                        height={z.h}
                        rx="10"
                        fill={isDark ? '#131C2E' : '#FFFFFF'}
                        stroke={
                          z.active
                            ? isDark
                              ? '#60A5FA'
                              : '#0F2A4A'
                            : isDark
                              ? '#334155'
                              : '#CBD5E1'
                        }
                        strokeWidth={z.active ? '2' : '1.5'}
                        strokeDasharray={z.code === 'BLDG-00' ? undefined : '5 4'}
                      />
                      <text
                        x={z.x + 12}
                        y={z.y + 24}
                        fill={
                          z.active
                            ? isDark
                              ? '#2DD4BF'
                              : '#0F766E'
                            : isDark
                              ? '#94A3B8'
                              : '#64748B'
                        }
                        fontSize="11"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {z.code}
                      </text>
                      <text
                        x={z.x + 12}
                        y={z.y + 42}
                        fill={isDark ? '#F1F5F9' : '#0F2A4A'}
                        fontSize="13"
                        fontWeight="700"
                        fontFamily="Inter, sans-serif"
                      >
                        {z.name}
                      </text>
                    </g>
                  ))}

                  {/* Backbone Links */}
                  <line
                    x1="145"
                    y1="95"
                    x2="292"
                    y2="152"
                    stroke={
                      activeTab === 'designer'
                        ? isDark
                          ? '#2DD4BF'
                          : '#0F766E'
                        : isDark
                          ? '#60A5FA'
                          : '#0F2A4A'
                    }
                    strokeWidth="2.5"
                  />
                  <line
                    x1="535"
                    y1="95"
                    x2="388"
                    y2="152"
                    stroke={isDark ? '#60A5FA' : '#0F2A4A'}
                    strokeWidth="2.5"
                  />
                  <line
                    x1="145"
                    y1="230"
                    x2="292"
                    y2="165"
                    stroke={
                      activeTab === 'recovery'
                        ? isDark
                          ? '#F87171'
                          : '#DC2626'
                        : isDark
                          ? '#60A5FA'
                          : '#0F2A4A'
                    }
                    strokeWidth="2.5"
                    strokeDasharray={activeTab === 'recovery' ? '6 5' : undefined}
                  />
                  <line
                    x1="535"
                    y1="230"
                    x2="388"
                    y2="165"
                    stroke={
                      activeTab === 'analytics'
                        ? isDark
                          ? '#2DD4BF'
                          : '#0F766E'
                        : isDark
                          ? '#60A5FA'
                          : '#0F2A4A'
                    }
                    strokeWidth="2.5"
                  />
                  <line
                    x1="145"
                    y1="95"
                    x2="145"
                    y2="230"
                    stroke={
                      activeTab === 'recovery'
                        ? isDark
                          ? '#2DD4BF'
                          : '#0F766E'
                        : isDark
                          ? '#475569'
                          : '#94A3B8'
                    }
                    strokeWidth={activeTab === 'recovery' ? '3' : '1.5'}
                    strokeDasharray={activeTab === 'recovery' ? undefined : '4 4'}
                  />
                  <line
                    x1="535"
                    y1="95"
                    x2="535"
                    y2="230"
                    stroke={isDark ? '#475569' : '#94A3B8'}
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                  />

                  {/* Device Nodes */}
                  {[
                    {
                      cx: 145,
                      cy: 95,
                      label: 'CS-RTR-01',
                      fill: isDark ? '#60A5FA' : '#0F2A4A',
                      dot: isDark ? '#0B1120' : '#FFFFFF',
                    },
                    {
                      cx: 535,
                      cy: 95,
                      label: 'ENG-RTR-02',
                      fill: isDark ? '#60A5FA' : '#0F2A4A',
                      dot: isDark ? '#0B1120' : '#FFFFFF',
                    },
                    {
                      cx: 340,
                      cy: 158,
                      label: 'CORE-00',
                      fill: isDark ? '#60A5FA' : '#0F2A4A',
                      dot: '#2DD4BF',
                      core: true,
                    },
                    {
                      cx: 145,
                      cy: 230,
                      label: 'LIB-SW-04',
                      fill:
                        activeTab === 'recovery'
                          ? isDark
                            ? '#2DD4BF'
                            : '#0F766E'
                          : isDark
                            ? '#60A5FA'
                            : '#0F2A4A',
                      dot: isDark ? '#0B1120' : '#FFFFFF',
                    },
                    {
                      cx: 535,
                      cy: 230,
                      label: 'ADM-SW-05',
                      fill: isDark ? '#60A5FA' : '#0F2A4A',
                      dot: isDark ? '#0B1120' : '#FFFFFF',
                    },
                  ].map((node) => (
                    <g key={node.label}>
                      <circle
                        cx={node.cx}
                        cy={node.cy}
                        r={node.core ? 15 : 10}
                        fill={isDark ? '#0F172A' : '#FFFFFF'}
                        stroke={node.fill}
                        strokeWidth={node.core ? 3 : 2.5}
                      />
                      <circle cx={node.cx} cy={node.cy} r={node.core ? 5 : 3.5} fill={node.fill} />
                      <circle
                        cx={node.cx}
                        cy={node.cy}
                        r={node.core ? 2.5 : 0}
                        fill={node.dot}
                      />
                      <text
                        x={node.cx}
                        y={node.cy + (node.core ? 31 : 25)}
                        textAnchor="middle"
                        fill={isDark ? '#E2E8F0' : '#1E293B'}
                        fontSize="11"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {node.label}
                      </text>
                    </g>
                  ))}

                  {activeTab === 'recovery' && (
                    <text
                      x="216"
                      y="214"
                      textAnchor="middle"
                      fill={isDark ? '#F87171' : '#DC2626'}
                      fontSize="11"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      Simulated Fault
                    </text>
                  )}
                </svg>
              </MotionReveal>
            </div>
          </div>
        </section>

        {/* Core Capabilities — Flat High-Contrast Asymmetric Bento Grid */}
        <section id="capabilities" className="scroll-mt-20 border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
            <MotionReveal immediate={revealedSections.has('capabilities')} className="max-w-2xl">
              <p className="text-sm font-bold tracking-[0.08em] text-[#0F766E] uppercase">
                Capabilities
              </p>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#0F2A4A] sm:text-4xl">
                Built for clarity and fast recovery.
              </h2>
            </MotionReveal>

            <StaggerGroup
              immediate={revealedSections.has('capabilities')}
              stagger={0.07}
              className="mt-12 grid gap-6 lg:grid-cols-3"
            >
              {/* Featured Wide Card 01 */}
              <StaggerItem className="lg:col-span-2">
                <InteractiveCard className="h-full rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-7 sm:p-8 hover:border-[#0F2A4A] transition-colors">
                  <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
                    <div className="max-w-md">
                      <span className="font-mono text-sm font-bold text-[#0F766E]">01</span>
                      <h3 className="mt-2 font-display text-2xl font-bold text-[#0F2A4A]">
                        Topology Designer
                      </h3>
                      <p className="mt-2 text-base leading-relaxed text-[#1E293B]">
                        Build campus networks, wire weighted links, and save layouts locally.
                      </p>
                    </div>
                    <div className="flex h-32 w-full shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] md:w-44">
                      <Network className="h-12 w-12 text-[#0F2A4A]" strokeWidth={2} />
                    </div>
                  </div>
                </InteractiveCard>
              </StaggerItem>

              <StaggerItem>
                <InteractiveCard className="flex h-full flex-col justify-between rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-7 sm:p-8 hover:border-[#0F2A4A] transition-colors">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-bold text-[#0F766E]">02</span>
                      <ShieldCheck className="h-6 w-6 text-[#0F766E]" strokeWidth={2} />
                    </div>
                    <h3 className="mt-3 font-display text-xl font-bold text-[#0F2A4A]">
                      Fault Recovery
                    </h3>
                    <p className="mt-2 text-base leading-relaxed text-[#1E293B]">
                      Simulate outages, restore all faults, and reconnect isolated devices.
                    </p>
                  </div>
                </InteractiveCard>
              </StaggerItem>

              <StaggerItem>
                <InteractiveCard className="flex h-full flex-col justify-between rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-7 sm:p-8 hover:border-[#0F2A4A] transition-colors">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-bold text-[#0F766E]">03</span>
                      <GitBranch className="h-6 w-6 text-[#0F2A4A]" strokeWidth={2} />
                    </div>
                    <h3 className="mt-3 font-display text-xl font-bold text-[#0F2A4A]">
                      Algorithm Compare
                    </h3>
                    <p className="mt-2 text-base leading-relaxed text-[#1E293B]">
                      Compare Dijkstra cost against BFS hops side by side.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => scrollToSection('recovery')}
                    className="group mt-5 inline-flex items-center gap-1.5 text-base font-bold text-[#0F2A4A] hover:text-[#0F766E]"
                  >
                    <span>Compare routes</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                      strokeWidth={2}
                    />
                  </button>
                </InteractiveCard>
              </StaggerItem>

              {/* Second Wide Card 04 */}
              <StaggerItem className="lg:col-span-2">
                <InteractiveCard className="h-full rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-7 sm:p-8 hover:border-[#0F2A4A] transition-colors">
                  <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
                    <div className="max-w-md">
                      <span className="font-mono text-sm font-bold text-[#0F766E]">04</span>
                      <h3 className="mt-2 font-display text-2xl font-bold text-[#0F2A4A]">
                        Analytics &amp; PDF Reports
                      </h3>
                      <p className="mt-2 text-base leading-relaxed text-[#1E293B]">
                        Review fault trends and login history, then export clean A4 PDFs.
                      </p>
                      <div className="mt-4 flex items-center gap-2 text-sm font-semibold text-[#64748B]">
                        <FileDown className="h-5 w-5 text-[#0F766E]" strokeWidth={2} />
                        <span>Direct browser export</span>
                      </div>
                    </div>
                    <div className="flex h-32 w-full shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] md:w-44">
                      <BarChart3 className="h-12 w-12 text-[#0F2A4A]" strokeWidth={2} />
                    </div>
                  </div>
                </InteractiveCard>
              </StaggerItem>
            </StaggerGroup>
          </div>
        </section>

        {/* Recovery Engine Spotlight — Pure White Band with Deep Navy vs Modern Teal Graph */}
        <section id="recovery" className="scroll-mt-20 border-b border-[#E2E8F0] bg-[#FFFFFF]">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
            <MotionReveal
              immediate={revealedSections.has('recovery')}
              className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end"
            >
              <div className="max-w-2xl">
                <p className="text-sm font-bold tracking-[0.08em] text-[#0F766E] uppercase">
                  Recovery Engine
                </p>
                <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#0F2A4A] sm:text-4xl">
                  Dijkstra vs. BFS.
                </h2>
                <p className="mt-2 text-base leading-relaxed text-[#1E293B]">
                  Lowest total link cost or fewest hops around a failed uplink.
                </p>
              </div>

              <div
                role="group"
                aria-label="Algorithm route highlight"
                className="inline-flex shrink-0 rounded-lg border-2 border-[#E2E8F0] bg-[#F1F5F9] p-1"
              >
                {(
                  [
                    { id: 'both', label: 'Compare Both' },
                    { id: 'dijkstra', label: 'Dijkstra Route' },
                    { id: 'bfs', label: 'BFS Route' },
                  ] as const
                ).map((opt) => {
                  const active = algoMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAlgoMode(opt.id)}
                      className={`relative rounded-md px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                        active ? 'text-white' : 'text-[#475569] hover:text-[#0F2A4A]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="algo-active-mode"
                          transition={SPRING_SNAPPY}
                          className="absolute inset-0 rounded-md bg-[#0F2A4A]"
                        />
                      )}
                      <span className="relative z-10">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </MotionReveal>

            <MotionReveal
              immediate={revealedSections.has('recovery')}
              delay={0.08}
              className="mt-10 grid gap-6 lg:grid-cols-12"
            >
              <div className="overflow-hidden rounded-xl border-2 border-[#E2E8F0] bg-[#F8FAFC] p-5 sm:p-6 lg:col-span-7">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-bold text-[#0F2A4A]">
                      North Dist. → Library Sw.
                    </span>
                    <AnimatePresence mode="wait">
                      <motion.span
                        key={algoMode}
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 4 }}
                        transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                        className="font-mono text-xs font-bold text-[#0F766E]"
                      >
                        · {currentLayoutMeta.label}
                      </motion.span>
                    </AnimatePresence>
                  </div>
                  <span className="font-mono font-semibold text-[#DC2626]">
                    Failed: RTR-02 ↔ SW-04
                  </span>
                </div>
                <svg
                  viewBox="0 0 680 310"
                  className="h-auto w-full"
                  role="img"
                  aria-label={`Graph in ${currentLayoutMeta.label} layout comparing Dijkstra weighted shortest path and BFS minimum-hop path around a failed link`}
                >
                  {/* Structural Guides that morph in/out depending on selected algorithm */}
                  <AnimatePresence>
                    {algoMode === 'both' && (
                      <motion.g
                        key="both-guide"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.35 }}
                      >
                        {/* Upper track band for Dijkstra */}
                        <rect
                          x="198"
                          y="20"
                          width="284"
                          height="84"
                          rx="14"
                          fill={isDark ? 'rgba(96, 165, 250, 0.07)' : 'rgba(15, 42, 74, 0.04)'}
                          stroke={isDark ? 'rgba(96, 165, 250, 0.28)' : 'rgba(15, 42, 74, 0.18)'}
                          strokeDasharray="5 4"
                          strokeWidth="1.2"
                        />
                        <text
                          x="340"
                          y="35"
                          textAnchor="middle"
                          fill={isDark ? '#93C5FD' : '#0F2A4A'}
                          fontSize="9.5"
                          fontWeight="700"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          DIJKSTRA · COST 13 (3 HOPS)
                        </text>
                        {/* Lower track band for BFS */}
                        <rect
                          x="236"
                          y="214"
                          width="208"
                          height="78"
                          rx="14"
                          fill={isDark ? 'rgba(45, 212, 191, 0.06)' : 'rgba(15, 118, 110, 0.045)'}
                          stroke={isDark ? 'rgba(45, 212, 191, 0.28)' : 'rgba(15, 118, 110, 0.2)'}
                          strokeDasharray="5 4"
                          strokeWidth="1.2"
                        />
                        <text
                          x="340"
                          y="286"
                          textAnchor="middle"
                          fill={isDark ? '#5EEAD4' : '#0F766E'}
                          fontSize="9.5"
                          fontWeight="700"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          BFS · 2 HOPS (COST 68)
                        </text>
                        {/* Source / Destination corner markers */}
                        <rect
                          x="44"
                          y="147"
                          width="42"
                          height="18"
                          rx="4"
                          fill={isDark ? '#1E3A5F' : '#0F2A4A'}
                        />
                        <text
                          x="65"
                          y="159.5"
                          textAnchor="middle"
                          fill="#FFFFFF"
                          fontSize="9.5"
                          fontWeight="700"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          SRC
                        </text>
                        <rect
                          x="594"
                          y="147"
                          width="42"
                          height="18"
                          rx="4"
                          fill="#0F766E"
                        />
                        <text
                          x="615"
                          y="159.5"
                          textAnchor="middle"
                          fill="#FFFFFF"
                          fontSize="9.5"
                          fontWeight="700"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          DST
                        </text>
                      </motion.g>
                    )}
                    {algoMode === 'dijkstra' && (
                      <motion.g
                        key="dijkstra-guide"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.35 }}
                      >
                        <rect
                          x="44"
                          y="24"
                          width="596"
                          height="118"
                          rx="16"
                          fill={isDark ? 'rgba(96, 165, 250, 0.08)' : 'rgba(15, 42, 74, 0.045)'}
                          stroke={isDark ? 'rgba(96, 165, 250, 0.35)' : 'rgba(15, 42, 74, 0.22)'}
                          strokeDasharray="6 4"
                          strokeWidth="1.5"
                        />
                        <text
                          x="344"
                          y="40"
                          textAnchor="middle"
                          fill={isDark ? '#93C5FD' : '#0F2A4A'}
                          fontSize="10.5"
                          fontWeight="700"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          LOWEST-COST SPINE (TOTAL COST: 13)
                        </text>
                      </motion.g>
                    )}
                    {algoMode === 'bfs' && (
                      <motion.g
                        key="bfs-guide"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.35 }}
                      >
                        {[
                          { x: 46, w: 108, label: 'HOP 0' },
                          { x: 222, w: 170, label: 'HOP 1' },
                          { x: 462, w: 168, label: 'HOP 2' },
                        ].map((col) => (
                          <g key={col.label}>
                            <rect
                              x={col.x}
                              y="18"
                              width={col.w}
                              height="274"
                              rx="14"
                              fill={
                                isDark ? 'rgba(45, 212, 191, 0.06)' : 'rgba(15, 118, 110, 0.045)'
                              }
                              stroke={
                                isDark ? 'rgba(45, 212, 191, 0.32)' : 'rgba(15, 118, 110, 0.24)'
                              }
                              strokeDasharray="5 4"
                              strokeWidth="1.5"
                            />
                            <text
                              x={col.x + col.w / 2}
                              y="36"
                              textAnchor="middle"
                              fill={isDark ? '#5EEAD4' : '#0F766E'}
                              fontSize="10.5"
                              fontWeight="700"
                              fontFamily="JetBrains Mono, monospace"
                            >
                              {col.label}
                            </text>
                          </g>
                        ))}
                      </motion.g>
                    )}
                  </AnimatePresence>

                  {/* Morphing Edges & Cost Pills */}
                  {GRAPH_EDGES.map((edge) => {
                    const a = currentCoords[edge.from];
                    const b = currentCoords[edge.to];

                    const isDijkstra =
                      Boolean(edge.dijkstra) && (algoMode === 'both' || algoMode === 'dijkstra');
                    const isBfs = Boolean(edge.bfs) && (algoMode === 'both' || algoMode === 'bfs');
                    const stroke = edge.failed
                      ? isDark
                        ? '#F87171'
                        : '#DC2626'
                      : isDijkstra
                        ? isDark
                          ? '#60A5FA'
                          : '#0F2A4A'
                        : isBfs
                          ? isDark
                            ? '#2DD4BF'
                            : '#0F766E'
                          : isDark
                            ? '#475569'
                            : '#CBD5E1';
                    const strokeWidth = edge.failed ? 2.5 : isDijkstra || isBfs ? 3.8 : 1.5;
                    const mx = (a.x + b.x) / 2;
                    const my = edge.failed
                      ? algoMode === 'dijkstra'
                        ? (a.y + b.y) / 2 + 12
                        : (a.y + b.y) / 2
                      : (a.y + b.y) / 2 - 4;

                    return (
                      <g key={`${edge.from}-${edge.to}`}>
                        <motion.line
                          initial={false}
                          animate={{
                            x1: a.x,
                            y1: a.y,
                            x2: b.x,
                            y2: b.y,
                            stroke,
                            strokeWidth,
                            strokeOpacity: edge.failed ? 0.95 : isDijkstra || isBfs ? 1 : 0.65,
                          }}
                          transition={GRAPH_MORPH_SPRING}
                          strokeDasharray={edge.failed ? '6 5' : undefined}
                          strokeLinecap="round"
                        />
                        <motion.g
                          initial={false}
                          animate={{ x: mx, y: my }}
                          transition={GRAPH_MORPH_SPRING}
                        >
                          <rect
                            x="-18"
                            y="-9"
                            width="36"
                            height="17"
                            rx="4"
                            fill={isDark ? '#0F172A' : '#F8FAFC'}
                            stroke={
                              edge.failed
                                ? isDark
                                  ? 'rgba(248, 113, 113, 0.45)'
                                  : 'rgba(220, 38, 38, 0.35)'
                                : isDijkstra || isBfs
                                  ? stroke
                                  : 'transparent'
                            }
                            strokeWidth={edge.failed || isDijkstra || isBfs ? 1 : 0}
                          />
                          <text
                            x="0"
                            y="3.5"
                            textAnchor="middle"
                            fill={
                              edge.failed
                                ? isDark
                                  ? '#F87171'
                                  : '#DC2626'
                                : isDijkstra
                                  ? isDark
                                    ? '#93C5FD'
                                    : '#0F2A4A'
                                  : isBfs
                                    ? isDark
                                      ? '#5EEAD4'
                                      : '#115E59'
                                    : isDark
                                      ? '#94A3B8'
                                      : '#64748B'
                            }
                            fontSize="10.5"
                            fontWeight="700"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {edge.failed ? 'DOWN' : edge.cost}
                          </text>
                        </motion.g>
                      </g>
                    );
                  })}

                  {/* Morphing Nodes */}
                  {GRAPH_NODE_META.map((node) => {
                    const pos = currentCoords[node.id];
                    const isEndpoint = node.id === 'north' || node.id === 'lib';
                    const onDijkstra =
                      (algoMode === 'both' || algoMode === 'dijkstra') &&
                      (node.id === 'transit' || node.id === 'south');
                    const onBfs =
                      (algoMode === 'both' || algoMode === 'bfs') && node.id === 'core';
                    const isActiveNode = isEndpoint || onDijkstra || onBfs;

                    return (
                      <motion.g
                        key={node.id}
                        initial={false}
                        animate={{
                          x: pos.x,
                          y: pos.y,
                          opacity:
                            algoMode === 'both' || isActiveNode
                              ? 1
                              : 0.72,
                        }}
                        transition={GRAPH_MORPH_SPRING}
                      >
                        <motion.circle
                          cx={0}
                          cy={0}
                          r={isEndpoint ? 11.5 : isActiveNode ? 9.5 : 7.5}
                          initial={false}
                          animate={{
                            fill: isEndpoint
                              ? isDark
                                ? '#60A5FA'
                                : '#0F2A4A'
                              : isDark
                                ? '#131C2E'
                                : '#FFFFFF',
                            stroke: isEndpoint
                              ? isDark
                                ? '#2DD4BF'
                                : '#0F766E'
                              : onBfs
                                ? isDark
                                  ? '#2DD4BF'
                                  : '#0F766E'
                                : onDijkstra
                                  ? isDark
                                    ? '#60A5FA'
                                    : '#0F2A4A'
                                  : isDark
                                    ? '#64748B'
                                    : '#94A3B8',
                            strokeWidth: isEndpoint ? 3.2 : isActiveNode ? 2.8 : 2,
                          }}
                          transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                        />
                        <motion.text
                          x={0}
                          initial={false}
                          animate={{ y: pos.labelOffsetY }}
                          transition={GRAPH_MORPH_SPRING}
                          textAnchor="middle"
                          fill={
                            isEndpoint
                              ? isDark
                                ? '#F1F5F9'
                                : '#0F2A4A'
                              : isDark
                                ? '#CBD5E1'
                                : '#1E293B'
                          }
                          fontSize="11.5"
                          fontWeight={isEndpoint || isActiveNode ? '700' : '600'}
                          fontFamily="Inter, sans-serif"
                        >
                          {node.label}
                        </motion.text>
                      </motion.g>
                    );
                  })}
                </svg>
                <AnimatePresence mode="wait">
                  <motion.p
                    key={algoMode}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18 }}
                    className="mt-2.5 text-center text-xs font-semibold text-[#64748B]"
                  >
                    {currentLayoutMeta.hint}
                  </motion.p>
                </AnimatePresence>
              </div>

              <div className="flex flex-col gap-5 lg:col-span-5">
                <motion.div
                  animate={{
                    opacity: algoMode === 'bfs' ? 0.55 : 1,
                    scale: algoMode === 'dijkstra' ? 1.015 : 1,
                  }}
                  transition={SPRING_SNAPPY}
                  className={`rounded-xl border-2 p-6 transition-colors ${
                    algoMode === 'bfs'
                      ? 'border-[#E2E8F0] bg-[#F8FAFC]'
                      : 'border-[#0F2A4A] bg-[#FFFFFF]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-xl font-bold text-[#0F2A4A]">
                      Dijkstra (Weighted)
                    </h3>
                    <span className="font-mono text-xs font-bold text-[#64748B]">
                      Lowest Cost
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-4 border-t border-[#E2E8F0] pt-4">
                    <div>
                      <p className="text-sm font-medium text-[#64748B]">Total Cost</p>
                      <p className="mt-1 font-display text-3xl font-bold text-[#0F2A4A] tabular-nums">
                        13
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#64748B]">Hop Count</p>
                      <p className="mt-1 font-display text-3xl font-bold text-[#0F2A4A] tabular-nums">
                        3
                      </p>
                    </div>
                  </div>
                  <p className="mt-4 font-mono text-xs font-semibold leading-relaxed text-[#1E293B]">
                    North Dist. → Fiber Transit → South Dist. → Library Sw.
                  </p>
                </motion.div>

                <motion.div
                  animate={{
                    opacity: algoMode === 'dijkstra' ? 0.55 : 1,
                    scale: algoMode === 'bfs' ? 1.015 : 1,
                  }}
                  transition={SPRING_SNAPPY}
                  className={`rounded-xl border-2 p-6 transition-colors ${
                    algoMode === 'dijkstra'
                      ? 'border-[#E2E8F0] bg-[#F8FAFC]'
                      : 'border-[#0F766E] bg-[#FFFFFF]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-xl font-bold text-[#115E59]">
                      BFS (Unweighted)
                    </h3>
                    <span className="font-mono text-xs font-bold text-[#64748B]">
                      Fewest Hops
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-4 border-t border-[#E2E8F0] pt-4">
                    <div>
                      <p className="text-sm font-medium text-[#64748B]">Resulting Cost</p>
                      <p className="mt-1 font-display text-3xl font-bold text-[#0F2A4A] tabular-nums">
                        68
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#64748B]">Hop Count</p>
                      <p className="mt-1 font-display text-3xl font-bold text-[#0F2A4A] tabular-nums">
                        2
                      </p>
                    </div>
                  </div>
                  <p className="mt-4 font-mono text-xs font-semibold leading-relaxed text-[#1E293B]">
                    North Dist. → Core Router → Library Sw.
                  </p>
                </motion.div>
              </div>
            </MotionReveal>
          </div>
        </section>

        {/* Architecture & About */}
        <section id="architecture" className="scroll-mt-20 border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
            <div className="grid gap-12 lg:grid-cols-12">
              <MotionReveal
                id="about"
                immediate={revealedSections.has('architecture') || revealedSections.has('about')}
                className="scroll-mt-24 lg:col-span-6"
              >
                <p className="text-sm font-bold tracking-[0.08em] text-[#0F766E] uppercase">
                  Architecture
                </p>
                <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#0F2A4A] sm:text-4xl">
                  Local-first and role-based.
                </h2>
                <p className="mt-3 text-base leading-relaxed text-[#1E293B]">
                  Runs in your browser with local storage—no external server required.
                </p>
                <div className="mt-8 grid gap-6 sm:grid-cols-2">
                  <div className="border-t-2 border-[#E2E8F0] pt-4">
                    <h3 className="font-display text-base font-bold text-[#0F2A4A]">
                      Local Persistence
                    </h3>
                    <p className="mt-1 text-base text-[#64748B]">
                      Saves designs, faults, and logs on your device.
                    </p>
                  </div>
                  <div className="border-t-2 border-[#E2E8F0] pt-4">
                    <h3 className="font-display text-base font-bold text-[#0F2A4A]">
                      Login Audit
                    </h3>
                    <p className="mt-1 text-base text-[#64748B]">
                      Tracks Admin and Viewer sign-ins.
                    </p>
                  </div>
                  <div className="border-t-2 border-[#E2E8F0] pt-4">
                    <h3 className="font-display text-base font-bold text-[#0F2A4A]">
                      Password Control
                    </h3>
                    <p className="mt-1 text-base text-[#64748B]">
                      Update account passwords in Settings.
                    </p>
                  </div>
                  <div className="border-t-2 border-[#E2E8F0] pt-4">
                    <h3 className="font-display text-base font-bold text-[#0F2A4A]">
                      Offline Ready
                    </h3>
                    <p className="mt-1 text-base text-[#64748B]">
                      Works locally on any PC without internet.
                    </p>
                  </div>
                </div>
              </MotionReveal>

              {/* Access Guide */}
              <MotionReveal
                immediate={revealedSections.has('architecture') || revealedSections.has('about')}
                delay={0.1}
                className="lg:col-span-6 lg:pl-6"
              >
                <InteractiveCard
                  lift={2}
                  className="rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-7 sm:p-8 hover:border-[#0F2A4A] transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <KeyRound className="h-6 w-6 text-[#0F766E]" strokeWidth={2} />
                    <h3 className="font-display text-xl font-bold text-[#0F2A4A]">
                      Access Profiles
                    </h3>
                  </div>

                  <div className="mt-5 divide-y divide-[#E2E8F0]">
                    <div className="flex flex-col justify-between gap-4 py-5 sm:flex-row sm:items-center">
                      <div>
                        <p className="font-display text-base font-bold text-[#0F2A4A]">Admin</p>
                        <p className="mt-0.5 font-mono text-sm font-semibold text-[#1E293B]">
                          {ROLE_PROFILES.admin.email}
                        </p>
                        <p className="mt-1 text-sm text-[#64748B]">Full control &amp; settings.</p>
                      </div>
                      <MotionButton
                        type="button"
                        onClick={() => onNavigateLogin('admin')}
                        className="shrink-0 rounded-lg bg-[#0F2A4A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1E3A5F]"
                      >
                        Admin Login
                      </MotionButton>
                    </div>

                    <div className="flex flex-col justify-between gap-4 py-5 sm:flex-row sm:items-center">
                      <div>
                        <p className="font-display text-base font-bold text-[#0F2A4A]">Viewer</p>
                        <p className="mt-0.5 font-mono text-sm font-semibold text-[#1E293B]">
                          {ROLE_PROFILES.viewer.email}
                        </p>
                        <p className="mt-1 text-sm text-[#64748B]">Read-only monitoring.</p>
                      </div>
                      <MotionButton
                        type="button"
                        onClick={() => onNavigateLogin('viewer')}
                        className="shrink-0 rounded-lg border-2 border-[#0F2A4A] bg-[#FFFFFF] px-4 py-2.5 text-sm font-semibold text-[#0F2A4A] transition-colors hover:bg-[#F1F5F9]"
                      >
                        Viewer Login
                      </MotionButton>
                    </div>
                  </div>
                </InteractiveCard>
              </MotionReveal>
            </div>
          </div>
        </section>

        {/* Focused CTA Band in Deep Academic Navy */}
        <section className="bg-[#1E3A5F]">
          <MotionReveal className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-14 sm:px-6 md:flex-row md:items-center lg:px-8">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Ready to get started?
              </h2>
              <p className="mt-1.5 text-base text-[#E2E8F0]">
                Sign in to open the CampusNet console.
              </p>
            </div>
            <MotionButton
              type="button"
              onClick={() => onNavigateLogin()}
              className="group inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#0F766E] px-6 py-3.5 text-base font-semibold text-white transition-colors hover:bg-[#115E59]"
            >
              <span>Log In</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                strokeWidth={2}
              />
            </MotionButton>
          </MotionReveal>
        </section>
      </main>

      {/* Multi-Column Deep Navy Footer */}
      <footer className="border-t border-[#1E3A5F] bg-[#0F2A4A]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <BrandMark />
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#CBD5E1]">
                Campus network monitoring, fault recovery, and PDF reporting.
              </p>
            </div>

            <div>
              <h3 className="font-display text-base font-bold text-white">Platform</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#CBD5E1]">
                {NAV_LINKS.map((link) => (
                  <li key={link.target}>
                    <button
                      type="button"
                      onClick={() => scrollToSection(link.target)}
                      className="transition-colors hover:text-[#14B8A6]"
                    >
                      {link.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-display text-base font-bold text-white">Modules</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#CBD5E1]">
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('platform', 'dashboard')}
                    className="transition-colors hover:text-[#14B8A6]"
                  >
                    Dashboard &amp; Topology
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('platform', 'designer')}
                    className="transition-colors hover:text-[#14B8A6]"
                  >
                    Network Designer
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('platform', 'recovery')}
                    className="transition-colors hover:text-[#14B8A6]"
                  >
                    Fault &amp; Recovery Center
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('recovery')}
                    className="transition-colors hover:text-[#14B8A6]"
                  >
                    Algorithm Comparison
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('platform', 'analytics')}
                    className="transition-colors hover:text-[#14B8A6]"
                  >
                    History &amp; PDF Reports
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-display text-base font-bold text-white">Access</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#CBD5E1]">
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigateLogin()}
                    className="transition-colors hover:text-[#14B8A6]"
                  >
                    Log In
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigateLogin('admin')}
                    className="transition-colors hover:text-[#14B8A6]"
                  >
                    Admin Access
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigateLogin('viewer')}
                    className="transition-colors hover:text-[#14B8A6]"
                  >
                    Viewer Access
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLegalModal('contact')}
                    className="transition-colors hover:text-[#14B8A6]"
                  >
                    Documentation
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[#1E3A5F] pt-8 text-sm text-[#CBD5E1] sm:flex-row sm:items-center">
            <p>© 2026 CampusNet. University IT Network Fault Detection &amp; Recovery System.</p>
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => setLegalModal('privacy')}
                className="transition-colors hover:text-white"
              >
                Privacy
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('terms')}
                className="transition-colors hover:text-white"
              >
                Terms
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('contact')}
                className="transition-colors hover:text-white"
              >
                Contact
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* High-Contrast Info Modal for Footer Links */}
      <AnimatePresence>
        {legalModal && (
          <motion.div
            key="landing-legal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="landing-legal-modal-title"
          >
            <div
              className="fixed inset-0 bg-[#0F2A4A]/50"
              onClick={() => setLegalModal(null)}
              aria-hidden="true"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={SPRING_SNAPPY}
              className="relative z-10 w-full max-w-lg rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-7"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2
                    id="landing-legal-modal-title"
                    className="font-display text-xl font-bold text-[#0F2A4A]"
                  >
                    {LEGAL_COPY[legalModal].title}
                  </h2>
                  <p className="mt-1 text-sm font-medium text-[#64748B]">
                    {LEGAL_COPY[legalModal].subtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLegalModal(null)}
                  aria-label="Close dialog"
                  className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F2A4A] transition-colors"
                >
                  <X className="h-5 w-5" strokeWidth={2} />
                </button>
              </div>
              <div className="mt-4 space-y-3 text-base leading-relaxed text-[#1E293B]">
                {LEGAL_COPY[legalModal].body.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setLegalModal(null)}
                  className="rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2.5 text-sm font-semibold text-[#1E293B] hover:bg-[#F1F5F9] transition-colors"
                >
                  Close
                </button>
                <MotionButton
                  type="button"
                  onClick={() => {
                    setLegalModal(null);
                    onNavigateLogin();
                  }}
                  className="rounded-lg bg-[#0F2A4A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A5F] transition-colors"
                >
                  Go to Log In
                </MotionButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
