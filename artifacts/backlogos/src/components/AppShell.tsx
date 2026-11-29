import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  BookOpenCheck,
  Calendar,
  Camera,
  GraduationCap,
  HelpCircle,
  Home as HomeIcon,
  Layers,
  Menu,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  AlertTriangle,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { useState, useEffect, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { AuthButton } from './AuthButton';
import { ThemeToggle } from './ThemeToggle';
import { AIFloatingCopilot } from './AIFloatingCopilot';
import { FloatingPomodoroWidget } from './FloatingPomodoroWidget';
import { PWAInstallButton } from './PWAInstallButton';
import { AIDoubtPhotoSolverModal } from './AIDoubtPhotoSolverModal';
import { BaxTutorialOverlay } from './bax/BaxTutorialOverlay';
import { useBaxTutorial } from '@/lib/bax/bax-tutorial-context';
import { useProgression } from '@/hooks/use-progression';
import { readPlan } from '@/lib/storage';
import { useAuth } from '@/lib/auth-context';

export function Logo({ href = '/' }: { href?: string } = {}) {
  return (
    <Link href={href} className="focus-ring flex items-center gap-2 sm:gap-2.5 group shrink-0" data-testid="link-logo">
      <div className="relative flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg sm:rounded-xl bg-primary/10 border border-primary/20 group-hover:border-primary/45 group-hover:scale-105 transition-all duration-200 p-1 sm:p-1.5 shrink-0">
        <img
          src="/brand/mark-transparent.svg"
          alt="BacklogOS Mark"
          className="h-full w-full object-contain"
        />
      </div>
      <span className="font-sans text-[14px] sm:text-[15px] font-extrabold tracking-tight text-foreground group-hover:text-primary transition-colors whitespace-nowrap">
        Backlog<span className="text-primary">OS</span>
      </span>
    </Link>
  );
}

type NavAccent = {
  href: string;
  label: string;
  icon: typeof BookOpenCheck;
  badge?: string;
  activeBg: string;
  activeText: string;
  activeIcon: string;
  idleIcon: string;
  testId: string;
};

const PRIMARY_SIDEBAR_ITEMS: NavAccent[] = [
  {
    href: '/home',
    label: 'Home',
    icon: HomeIcon,
    badge: 'New',
    activeBg: 'bg-primary/12',
    activeText: 'text-primary font-semibold',
    activeIcon: 'text-primary',
    idleIcon: 'text-muted-foreground group-hover:text-foreground',
    testId: 'link-nav-home',
  },
  {
    href: '/dashboard',
    label: 'Dashboard',
    icon: BookOpenCheck,
    activeBg: 'bg-primary/12',
    activeText: 'text-primary font-semibold',
    activeIcon: 'text-primary',
    idleIcon: 'text-muted-foreground group-hover:text-foreground',
    testId: 'link-nav-dashboard',
  },
  {
    href: '/plans',
    label: 'My Plans',
    icon: Layers,
    activeBg: 'bg-primary/12',
    activeText: 'text-primary font-semibold',
    activeIcon: 'text-primary',
    idleIcon: 'text-muted-foreground group-hover:text-foreground',
    testId: 'link-nav-my-plans',
  },
  {
    href: '/curriculum',
    label: 'Curriculum',
    icon: GraduationCap,
    activeBg: 'bg-primary/12',
    activeText: 'text-primary font-semibold',
    activeIcon: 'text-primary',
    idleIcon: 'text-muted-foreground group-hover:text-foreground',
    testId: 'link-nav-curriculum',
  },
];

const LEARN_SIDEBAR_ITEMS: NavAccent[] = [
  {
    href: '/roadmap',
    label: 'Recovery Route',
    icon: Calendar,
    activeBg: 'bg-emerald-500/12',
    activeText: 'text-emerald-700 dark:text-emerald-300 font-semibold',
    activeIcon: 'text-emerald-600 dark:text-emerald-400',
    idleIcon: 'text-muted-foreground group-hover:text-emerald-600',
    testId: 'link-nav-recovery-route',
  },
  {
    href: '/study',
    label: 'Learn & Test',
    icon: BookOpen,
    activeBg: 'bg-primary/12',
    activeText: 'text-primary font-semibold',
    activeIcon: 'text-primary',
    idleIcon: 'text-muted-foreground group-hover:text-foreground',
    testId: 'link-nav-learn-&-test',
  },
  {
    href: '/revision',
    label: 'Revision',
    icon: RotateCcw,
    activeBg: 'bg-amber-500/12',
    activeText: 'text-amber-700 dark:text-amber-300 font-semibold',
    activeIcon: 'text-amber-600 dark:text-amber-400',
    idleIcon: 'text-muted-foreground group-hover:text-amber-600',
    testId: 'link-nav-revision',
  },
];

const GROW_SIDEBAR_ITEMS: NavAccent[] = [
  {
    href: '/analytics',
    label: 'Analytics',
    icon: BarChart3,
    activeBg: 'bg-primary/12',
    activeText: 'text-primary font-semibold',
    activeIcon: 'text-primary',
    idleIcon: 'text-muted-foreground group-hover:text-foreground',
    testId: 'link-nav-analytics',
  },
  {
    href: '/progress',
    label: 'Progress & XP',
    icon: Award,
    activeBg: 'bg-primary/12',
    activeText: 'text-primary font-semibold',
    activeIcon: 'text-primary',
    idleIcon: 'text-muted-foreground group-hover:text-foreground',
    testId: 'link-nav-progress',
  },
  {
    href: '/account',
    label: 'Settings',
    icon: Settings,
    activeBg: 'bg-primary/12',
    activeText: 'text-primary font-semibold',
    activeIcon: 'text-primary',
    idleIcon: 'text-muted-foreground group-hover:text-foreground',
    testId: 'link-nav-settings',
  },
];

function isNavItemActive(href: string, location: string): boolean {
  if (location === href) return true;
  if (href === '/roadmap' && location === '/today') return true;
  return false;
}

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [isDoubtModalOpen, setIsDoubtModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [location, setLocation] = useLocation();
  const { restartTutorial } = useBaxTutorial();
  const { stats } = useProgression();

  useEffect(() => {
    const handleOpenDoubt = () => setIsDoubtModalOpen(true);
    window.addEventListener('open-doubt-solver', handleOpenDoubt);
    return () => {
      window.removeEventListener('open-doubt-solver', handleOpenDoubt);
    };
  }, []);

  const { user, activePlan, syncStatus, syncError, clearSyncError, syncDataNow } = useAuth();
  const [hasPlan, setHasPlan] = useState<boolean>(() => Boolean(activePlan || readPlan(user?.uid)));

  useEffect(() => {
    const checkPlan = () => setHasPlan(Boolean(activePlan || readPlan(user?.uid)));
    checkPlan();
    window.addEventListener('storage', checkPlan);
    window.addEventListener('backlogos-plan-updated', checkPlan);
    window.addEventListener('backlogos-plans-updated', checkPlan);
    window.addEventListener('focus', checkPlan);
    return () => {
      window.removeEventListener('storage', checkPlan);
      window.removeEventListener('backlogos-plan-updated', checkPlan);
      window.removeEventListener('backlogos-plans-updated', checkPlan);
      window.removeEventListener('focus', checkPlan);
    };
  }, [location, user?.uid, activePlan]);

  const isAuthOrLegal =
    location === '/login' ||
    location === '/signin' ||
    location === '/signup' ||
    location === '/register' ||
    location === '/auth' ||
    location === '/privacy' ||
    location === '/terms';

  const isPublicLandingOrOnboarding = isAuthOrLegal || location === '/' || location === '/onboarding';
  const showWorkspaceFeatures = Boolean((hasPlan || user) && !isPublicLandingOrOnboarding);
  const showBaxCopilot = !isAuthOrLegal;

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setLocation(q ? `/curriculum?q=${encodeURIComponent(q)}` : '/curriculum');
  };

  const renderSidebarGroup = (items: NavAccent[], mobile = false) => (
    <div className="space-y-1">
      {items.map(({ href, label, icon: Icon, badge, activeBg, activeText, activeIcon, idleIcon, testId }) => {
        const isActive = isNavItemActive(href, location);
        return (
          <Link
            key={href}
            href={href}
            onClick={() => {
              if (mobile) setOpen(false);
            }}
            data-testid={mobile ? `link-mobile-${label.toLowerCase().replaceAll(' ', '-')}` : testId}
            className={`group flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[13px] font-medium transition-all duration-150 ${
              isActive
                ? `${activeBg} ${activeText}`
                : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Icon
                size={16}
                className={`shrink-0 transition-colors ${isActive ? activeIcon : idleIcon}`}
              />
              <span className="truncate">{label}</span>
            </span>
            {badge && (
              <span className="rounded-md bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary shrink-0">
                {badge}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );

  // =====================================================================
  // WORKSPACE SHELL: Left Sidebar + Minimal Right Top Bar (Uxcel Pattern)
  // =====================================================================
  if (showWorkspaceFeatures) {
    const level = stats?.levelInfo?.level ?? 1;
    const currentXp = stats?.levelInfo?.currentXp ?? 0;
    const xpPct = Math.min(100, Math.max(0, stats?.levelInfo?.progressPercent ?? 0));

    return (
      <div className="min-h-[100dvh] bg-background text-foreground relative flex font-sans selection:bg-primary selection:text-primary-foreground">
        {/* Desktop Persistent Left Sidebar */}
        <aside
          className="hidden lg:flex w-60 shrink-0 flex-col justify-between border-r border-border bg-card dark:bg-[#0E1014] dark:border-white/[0.08] sticky top-0 h-screen"
          aria-label="Workspace sidebar"
        >
          <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
            <div className="px-2">
              <Logo href="/?landing=1" />
            </div>

            <nav className="space-y-5" aria-label="Primary navigation">
              {renderSidebarGroup(PRIMARY_SIDEBAR_ITEMS)}

              <div className="space-y-1.5">
                <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                  Learn
                </div>
                {renderSidebarGroup(LEARN_SIDEBAR_ITEMS)}
              </div>

              <div className="space-y-1.5">
                <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                  Grow &amp; Tools
                </div>
                {renderSidebarGroup(GROW_SIDEBAR_ITEMS)}

                <button
                  type="button"
                  onClick={() => setIsDoubtModalOpen(true)}
                  className="group flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground transition-all duration-150 cursor-pointer"
                >
                  <Camera size={16} className="shrink-0 text-muted-foreground group-hover:text-primary transition-colors" />
                  <span className="truncate">AI Photo Solver</span>
                </button>
              </div>
            </nav>
          </div>

          {/* Sidebar Bottom Actions */}
          <div className="border-t border-border/70 p-3 space-y-2">
            <Link
              href="/onboarding?reset=true"
              className="uxcel-cta flex w-full items-center justify-center gap-1.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground px-3 py-2 text-xs font-semibold transition"
              data-testid="button-sidebar-new-plan"
            >
              <Plus size={14} />
              <span>New Plan</span>
            </Link>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => restartTutorial()}
                title="Replay guided walkthrough"
                className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition cursor-pointer"
              >
                <HelpCircle size={15} />
                <span>Guide</span>
              </button>
              <PWAInstallButton />
            </div>
          </div>
        </aside>

        {/* Right Workspace Column */}
        <div className="flex-1 min-w-0 flex flex-col min-h-[100dvh]">
          {/* Minimal Top Header Bar (Only Search/Mobile Menu left; XP Bar, Theme, Settings, Profile right) */}
          <header className="sticky top-0 z-30 border-b border-border bg-card/95 dark:bg-[#0E1014]/90 dark:border-white/[0.08] backdrop-blur-xl supports-[backdrop-filter]:bg-card/85 dark:supports-[backdrop-filter]:bg-[#0E1014]/85">
            <div className="flex h-12 sm:h-14 items-center justify-between gap-2 sm:gap-3 px-3 sm:px-6">
              {/* Left: Mobile Menu + Logo OR Desktop Search */}
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setOpen((value) => !value)}
                  className="focus-ring rounded-xl p-1.5 text-muted-foreground lg:hidden hover:bg-muted hover:text-foreground transition active:scale-95 shrink-0"
                  aria-label={open ? 'Close menu' : 'Open menu'}
                  data-testid="button-mobile-menu"
                >
                  {open ? <X size={18} /> : <Menu size={18} />}
                </button>

                <div className="lg:hidden">
                  <Logo href="/?landing=1" />
                </div>

                <form
                  onSubmit={handleQuickSearch}
                  className="hidden sm:flex items-center gap-2 w-full max-w-xs rounded-xl border border-border bg-background/80 px-3 py-1.5 focus-within:border-primary/60 transition"
                >
                  <Search size={14} className="text-muted-foreground shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search NCERT chapters..."
                    aria-label="Search NCERT chapters"
                    className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
                  />
                </form>
              </div>

              {/* Right: Strictly XP bar icon, Theme toggle icon, Settings icon, Profile icon */}
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <Link
                  href="/progress"
                  title={`Level ${level} · ${currentXp} XP`}
                  data-testid="link-topbar-xp"
                  className="focus-ring flex items-center gap-1.5 sm:gap-2 rounded-xl border border-border bg-background/80 px-2 py-1 sm:px-2.5 sm:py-1.5 text-xs font-semibold text-foreground hover:border-primary/45 hover:bg-muted/60 transition"
                >
                  <Zap size={13} className="text-amber-500 fill-amber-500/20 shrink-0" />
                  <div className="hidden xs:flex items-center gap-1.5">
                    <div className="h-1.5 w-9 sm:w-12 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{ width: `${xpPct}%` }}
                      />
                    </div>
                    <span className="tabular-nums text-[11px] font-bold">
                      {currentXp} XP
                    </span>
                  </div>
                </Link>

                <ThemeToggle />

                <Link
                  href="/account"
                  aria-label="Settings"
                  title="Settings & Account"
                  data-testid="link-topbar-settings"
                  className="focus-ring flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-xl border border-border bg-background/80 text-muted-foreground hover:text-foreground hover:bg-muted/70 transition"
                >
                  <Settings size={15} />
                </Link>

                <AuthButton iconOnly />
              </div>
            </div>

            {/* Mobile & Tablet Slide Drawer */}
            {open && (
              <nav
                className="border-t border-border bg-card/98 backdrop-blur-xl px-4 py-4 lg:hidden space-y-4 shadow-xl animate-in fade-in slide-in-from-top-2 duration-150 max-h-[80vh] overflow-y-auto"
                aria-label="Mobile and tablet drawer navigation"
              >
                {renderSidebarGroup(PRIMARY_SIDEBAR_ITEMS, true)}

                <div className="space-y-1.5 pt-1">
                  <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Learn
                  </div>
                  {renderSidebarGroup(LEARN_SIDEBAR_ITEMS, true)}
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Grow &amp; Tools
                  </div>
                  {renderSidebarGroup(GROW_SIDEBAR_ITEMS, true)}

                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      setIsDoubtModalOpen(true);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-[13px] font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground transition cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Camera size={16} className="text-sky-500" />
                      <span>AI Photo Solver</span>
                    </span>
                    <ArrowRight size={12} className="opacity-40" />
                  </button>
                </div>

                <div className="pt-2 flex flex-col gap-2 border-t border-border/60">
                  <PWAInstallButton className="w-full justify-center py-2" />
                  <Link
                    href="/onboarding?reset=true"
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-center gap-1.5 w-full rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground py-2.5 text-xs font-semibold transition"
                  >
                    <Plus size={14} />
                    <span>New Recovery Plan</span>
                  </Link>
                </div>
              </nav>
            )}
          </header>

          {/* Honest Cloud Sync Error / Offline Banner */}
          {user && !user.isGuest && (syncStatus === 'error' || syncStatus === 'offline') && (
            <div
              role="status"
              data-testid="banner-sync-status"
              className={`border-b px-4 py-2 text-xs font-mono ${
                syncStatus === 'error'
                  ? 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
              }`}
            >
              <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  {syncStatus === 'error' ? (
                    <AlertTriangle size={14} className="shrink-0" />
                  ) : (
                    <WifiOff size={14} className="shrink-0" />
                  )}
                  <span className="truncate">
                    {syncStatus === 'error'
                      ? `Cloud sync failed: ${syncError || 'Could not persist changes to Supabase.'}`
                      : 'Offline mode — changes are queued locally and will sync when reconnected.'}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void syncDataNow()}
                    className="inline-flex items-center gap-1 rounded border border-current/30 px-2 py-0.5 font-semibold hover:bg-background/40 transition"
                  >
                    <RefreshCw size={11} />
                    <span>Retry Sync</span>
                  </button>
                  {syncStatus === 'error' && (
                    <button
                      type="button"
                      onClick={clearSyncError}
                      aria-label="Dismiss sync error"
                      className="rounded p-0.5 hover:bg-background/40 transition"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Main Content */}
          <main className="flex-1 pb-16 lg:pb-6">{children}</main>

          {/* Minimal Student Footer */}
          <footer className="border-t border-border bg-background px-6 py-6 text-xs text-muted-foreground hidden lg:block">
            <div className="mx-auto flex max-w-[1140px] items-center justify-between gap-4">
              <span className="font-semibold text-foreground">BacklogOS</span>
              <div className="flex items-center gap-3 text-[11px] font-mono text-muted-foreground">
                <Link href="/privacy" className="hover:text-foreground transition underline underline-offset-4">
                  Privacy Policy
                </Link>
                <span>·</span>
                <Link href="/terms" className="hover:text-foreground transition underline underline-offset-4">
                  Terms of Service
                </Link>
                <span>·</span>
                <span>CBSE 2026–27</span>
              </div>
            </div>
          </footer>
        </div>

        {/* AI Copilot, Pomodoro & Interactive Tutorial */}
        {showBaxCopilot && <AIFloatingCopilot />}
        <FloatingPomodoroWidget visible={true} />
        <BaxTutorialOverlay />

        {/* Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Mobile and tablet bottom navigation"
          className="fixed bottom-0 left-0 right-0 z-30 border-t border-border/80 bg-background/95 backdrop-blur-md lg:hidden flex items-center justify-around py-1 px-1.5 safe-area-bottom shadow-lg"
        >
          <Link
            href="/home"
            className={`flex flex-col items-center gap-0.5 py-0.5 px-2 rounded-md text-[10px] leading-none font-medium transition ${
              location === '/home' ? 'text-primary font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
            data-testid="bottom-nav-home"
          >
            <HomeIcon size={16} />
            <span>Home</span>
          </Link>

          <Link
            href="/dashboard"
            className={`flex flex-col items-center gap-0.5 py-0.5 px-2 rounded-md text-[10px] leading-none font-medium transition ${
              location === '/dashboard' ? 'text-primary font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
            data-testid="bottom-nav-dashboard"
          >
            <BookOpenCheck size={16} />
            <span>Dashboard</span>
          </Link>

          <Link
            href="/roadmap"
            className={`flex flex-col items-center gap-0.5 py-0.5 px-2 rounded-md text-[10px] leading-none font-medium transition ${
              location === '/roadmap' || location === '/today' ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
            data-testid="bottom-nav-roadmap"
          >
            <Calendar size={16} />
            <span>Route</span>
          </Link>

          <Link
            href="/study"
            className={`flex flex-col items-center gap-0.5 py-0.5 px-2 rounded-md text-[10px] leading-none font-medium transition ${
              location === '/study' ? 'text-primary font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
            data-testid="bottom-nav-study"
          >
            <BookOpen size={16} />
            <span>Learn</span>
          </Link>

          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className={`flex flex-col items-center gap-0.5 py-0.5 px-2 rounded-md text-[10px] leading-none font-medium transition ${
              open ? 'text-primary font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
            data-testid="bottom-nav-menu"
          >
            <Menu size={16} />
            <span>Menu</span>
          </button>
        </nav>

        <AIDoubtPhotoSolverModal
          isOpen={isDoubtModalOpen}
          onClose={() => setIsDoubtModalOpen(false)}
        />
      </div>
    );
  }

  // =====================================================================
  // PUBLIC / ONBOARDING / AUTH SHELL
  // =====================================================================
  return (
    <div className="min-h-[100dvh] bg-background text-foreground relative flex flex-col font-sans selection:bg-primary selection:text-primary-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 dark:bg-[#0E1014]/90 dark:border-white/[0.08] backdrop-blur-md transition-colors duration-200">
        <div className="mx-auto flex h-12 sm:h-16 max-w-[1200px] items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6">
          <div className="flex items-center shrink-0">
            <Logo href="/" />
          </div>

          {location === '/' ? (
            <nav
              className="hidden lg:flex items-center justify-center gap-7 text-[15px] font-medium text-muted-foreground"
              aria-label="Landing navigation"
            >
              <a href="#subjects-track" className="hover:text-foreground transition whitespace-nowrap">
                Subjects
              </a>
              <a href="#explore-backlogos" className="hover:text-foreground transition whitespace-nowrap">
                How It Works
              </a>
              <Link href="/curriculum" className="hover:text-foreground transition whitespace-nowrap">
                CBSE Syllabus
              </Link>
              <Link href="/home" className="text-primary hover:opacity-85 transition whitespace-nowrap">
                Home
              </Link>
            </nav>
          ) : (
            <div className="hidden lg:block flex-1" />
          )}

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {location === '/' && (
              <Link
                href="/onboarding"
                data-testid="link-header-build-plan"
                className="hidden sm:inline-flex items-center justify-center rounded-full bg-[#e0f2fe] px-4 py-1.5 text-[13px] font-medium text-[#008ae8] hover:bg-[#bae6fd] dark:bg-white/[0.07] dark:border dark:border-white/[0.12] dark:text-[#F3F5F8] dark:hover:bg-white/[0.12] transition whitespace-nowrap"
              >
                Build Plan
              </Link>
            )}
            <PWAInstallButton />
            <ThemeToggle />
            <AuthButton />
          </div>
        </div>
      </header>

      <main className="flex-1 pb-0">{children}</main>

      {showBaxCopilot && <AIFloatingCopilot />}

      {location !== '/' && (
        <footer className="border-t border-border bg-card dark:bg-[#0E1014] dark:border-white/[0.08] px-4 py-8 text-xs text-muted-foreground mt-16 hidden lg:block">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:px-2">
            <span className="font-semibold text-foreground">BacklogOS</span>
            <div className="flex items-center gap-3 text-[12px] text-muted-foreground">
              <Link href="/privacy" className="hover:text-foreground transition underline underline-offset-4">
                Privacy Policy
              </Link>
              <span>·</span>
              <Link href="/terms" className="hover:text-foreground transition underline underline-offset-4">
                Terms of Service
              </Link>
              <span>·</span>
              <span>CBSE 2026–27</span>
            </div>
          </div>
        </footer>
      )}

      <AIDoubtPhotoSolverModal
        isOpen={isDoubtModalOpen}
        onClose={() => setIsDoubtModalOpen(false)}
      />
    </div>
  );
}
