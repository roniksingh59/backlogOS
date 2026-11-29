import { useEffect, useMemo, useState } from 'react';
import { Link } from 'wouter';
import {
  ArrowRight,
  Atom,
  Award,
  BarChart3,
  BookOpen,
  BookOpenCheck,
  Calculator,
  Calendar,
  Camera,
  Check,
  Clock,
  Dna,
  FlaskConical,
  Layers,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { useProgression } from '@/hooks/use-progression';
import { getAcademicRankTitle } from '@/lib/progression/levels';
import { getISTGreeting } from '@/lib/ist-time';
import {
  getPlanChapterIdSet,
  readBacklogItems,
  readCompleted,
  readPlan,
} from '@/lib/storage';
import {
  resolveChapterById,
  subjectNotes,
  type Chapter,
} from '@/lib/backlog-data';

type ChapterTrackItem = {
  id: string;
  title: string;
  subject: string;
  note: string;
  isCompleted: boolean;
  xpReward: number;
};

type SubjectSection = {
  subject: string;
  note: string;
  items: ChapterTrackItem[];
  completedCount: number;
  percent: number;
};

function getSubjectVisual(subject: string) {
  const s = subject.toLowerCase();
  if (s.includes('phys')) {
    return {
      icon: Atom,
      tile: 'bg-[#afe4ff]/60 border-[#008ae8]/25 text-[#262626] dark:bg-[#1A1D24] dark:border-white/[0.1] dark:text-sky-300',
    };
  }
  if (s.includes('chem')) {
    return {
      icon: FlaskConical,
      tile: 'bg-[#b6edee]/65 border-teal-500/25 text-[#262626] dark:bg-[#1A1D24] dark:border-white/[0.1] dark:text-emerald-300',
    };
  }
  if (s.includes('math')) {
    return {
      icon: Calculator,
      tile: 'bg-[#e6dafd]/65 border-violet-500/25 text-[#262626] dark:bg-[#1A1D24] dark:border-white/[0.1] dark:text-violet-300',
    };
  }
  if (s.includes('bio')) {
    return {
      icon: Dna,
      tile: 'bg-[#fbcfe8]/65 border-pink-500/25 text-[#262626] dark:bg-[#1A1D24] dark:border-white/[0.1] dark:text-pink-300',
    };
  }
  return {
    icon: BookOpen,
    tile: 'bg-[#e0f2fe] border-primary/25 text-primary dark:bg-[#1A1D24] dark:border-white/[0.1] dark:text-sky-300',
  };
}

export function Home() {
  const { user, activePlan } = useAuth();
  const { stats } = useProgression();
  const [rightTab, setRightTab] = useState<'focus' | 'tools'>('focus');
  const [istGreeting, setIstGreeting] = useState(() => getISTGreeting());
  const [revisionTick, setRevisionTick] = useState(0);

  useEffect(() => {
    const refreshGreeting = () => setIstGreeting(getISTGreeting());
    refreshGreeting();
    const timer = window.setInterval(refreshGreeting, 60_000);
    const bump = () => setRevisionTick((t) => t + 1);
    window.addEventListener('focus', refreshGreeting);
    window.addEventListener('backlogos-plan-updated', bump);
    window.addEventListener('backlogos-plans-updated', bump);
    window.addEventListener('backlogos-completed-updated', bump);
    window.addEventListener('backlogos-backlog-updated', bump);
    window.addEventListener('storage', bump);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshGreeting);
      window.removeEventListener('backlogos-plan-updated', bump);
      window.removeEventListener('backlogos-plans-updated', bump);
      window.removeEventListener('backlogos-completed-updated', bump);
      window.removeEventListener('backlogos-backlog-updated', bump);
      window.removeEventListener('storage', bump);
    };
  }, []);

  const plan = useMemo(
    () => activePlan || readPlan(user?.uid),
    [activePlan, user?.uid, revisionTick]
  );

  const completedIds = useMemo(
    () => readCompleted(user?.uid),
    [user?.uid, revisionTick]
  );

  const backlogItems = useMemo(
    () => readBacklogItems(user?.uid),
    [user?.uid, revisionTick]
  );

  const completedSet = useMemo(() => {
    const set = new Set<string>(completedIds);
    for (const item of backlogItems) {
      if (item.status === 'completed' && item.chapterId) {
        set.add(item.chapterId);
      }
    }
    return set;
  }, [completedIds, backlogItems]);

  const { sections, orderedChapters, completedCount, totalCount, progressPercent, nextChapter } =
    useMemo(() => {
      if (!plan) {
        return {
          sections: [] as SubjectSection[],
          orderedChapters: [] as ChapterTrackItem[],
          completedCount: 0,
          totalCount: 0,
          progressPercent: 0,
          nextChapter: null as ChapterTrackItem | null,
        };
      }

      const chapterIds = Array.from(getPlanChapterIdSet(plan));
      const grouped = new Map<string, ChapterTrackItem[]>();

      for (const chId of chapterIds) {
        const resolved: Chapter | undefined = resolveChapterById(chId);
        const subject = resolved?.subject || plan.subjects?.[0] || 'Core Track';
        const item: ChapterTrackItem = {
          id: chId,
          title: resolved?.title || chId,
          subject,
          note: resolved?.note || 'Concept clarity, derivations & NCERT practice',
          isCompleted: completedSet.has(chId),
          xpReward: 100,
        };
        const existing = grouped.get(subject) || [];
        existing.push(item);
        grouped.set(subject, existing);
      }

      const sectionList: SubjectSection[] = Array.from(grouped.entries()).map(
        ([subject, items]) => {
          const done = items.filter((i) => i.isCompleted).length;
          const pct = items.length > 0 ? Math.round((done / items.length) * 100) : 0;
          return {
            subject,
            note:
              subjectNotes[subject] ||
              `Finish ${items.length} ${subject} unit${items.length === 1 ? '' : 's'} with active concept checks.`,
            items,
            completedCount: done,
            percent: pct,
          };
        }
      );

      const flat = sectionList.flatMap((s) => s.items);
      const doneTotal = flat.filter((c) => c.isCompleted).length;
      const pctTotal = flat.length > 0 ? Math.round((doneTotal / flat.length) * 100) : 0;
      const firstPending = flat.find((c) => !c.isCompleted) || flat[0] || null;

      return {
        sections: sectionList,
        orderedChapters: flat,
        completedCount: doneTotal,
        totalCount: flat.length,
        progressPercent: pctTotal,
        nextChapter: firstPending,
      };
    }, [plan, completedSet]);

  const firstName =
    user?.preferredName ||
    (user?.displayName ? user.displayName.split(' ')[0] : '') ||
    'Student';
  const gradeLabel = user?.grade ? `Class ${user.grade}` : 'Class 11';
  const streamLabel = user?.stream ? user.stream.toUpperCase() : 'CBSE';
  const hoursPerDay = plan ? Math.round((plan.minutesPerDay / 60) * 10) / 10 : 2.5;
  const rankTitle = getAcademicRankTitle(stats.levelInfo.level);

  const todayScheduleDay = useMemo(() => {
    if (!plan?.days?.length) return null;
    const firstPendingDay = plan.days.find((d: any) => !completedSet.has(d.chapterId));
    return firstPendingDay || plan.days[0];
  }, [plan, completedSet]);

  const continueHref = nextChapter ? `/study?chapter=${encodeURIComponent(nextChapter.id)}` : '/roadmap';

  if (!plan) {
    return (
      <div className="mx-auto max-w-4xl px-3 sm:px-8 py-6 sm:py-12 animate-page-enter">
        <div className="uxcel-card p-5 sm:p-10 text-center space-y-4 sm:space-y-5">
          <div className="mx-auto flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-primary/10 border border-primary/25 text-primary">
            <Sparkles size={22} />
          </div>
          <div className="space-y-1.5 sm:space-y-2 max-w-lg mx-auto">
            <p className="text-xs font-semibold text-primary">
              {istGreeting}, {firstName}
            </p>
            <h1 className="text-[clamp(1.25rem,5.5vw,1.875rem)] font-extrabold tracking-tight text-foreground">
              Ready to build your first recovery track?
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Select your pending CBSE chapters and daily study pace. BacklogOS will organize them into a clean, step-by-step track right here.
            </p>
          </div>
          <div className="pt-1 sm:pt-2 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
            <Link
              href="/onboarding?reset=true"
              className="uxcel-cta inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 sm:px-6 sm:py-3 text-xs sm:text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition"
              data-testid="button-home-create-plan"
            >
              <Plus size={15} />
              <span>Build Your Recovery Plan</span>
            </Link>
            <Link
              href="/curriculum"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 sm:px-5 sm:py-3 text-xs sm:text-sm font-semibold text-foreground hover:bg-muted transition"
            >
              <BookOpen size={14} />
              <span>Browse CBSE Syllabus</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="mx-auto max-w-[1140px] px-3 sm:px-8 py-4 lg:py-9 animate-page-enter"
      data-testid="page-home"
    >
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-5 lg:gap-8 items-start">
        {/* LEFT COLUMN: Track Overview + Chapter Steps (Uxcel Layout) */}
        <div className="space-y-5 sm:space-y-8 min-w-0">
          {/* Header Block */}
          <section className="space-y-2.5 sm:space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-muted-foreground">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-medium text-muted-foreground">Home</span>
                <span>/</span>
                <span className="truncate font-medium text-foreground">
                  {plan.name || 'Active Study Track'}
                </span>
              </div>
              <span className="font-medium text-primary" data-testid="text-home-ist-greeting">
                {istGreeting}, {firstName}
              </span>
            </div>

            <div className="space-y-1.5 sm:space-y-2.5">
              <h1 className="font-sans text-[clamp(1.3rem,5.5vw,2.25rem)] font-extrabold tracking-tight text-foreground leading-tight">
                {plan.name || 'CBSE Backlog Recovery Track'}
              </h1>
              <p className="text-xs sm:text-[15px] leading-relaxed text-muted-foreground max-w-2xl line-clamp-2 sm:line-clamp-none">
                {plan.coverageNote ||
                  `Master your pending ${plan.subjects.join(', ')} chapters step-by-step with structured focus blocks, spaced recall, and instant doubt checks.`}
              </p>
            </div>

            {/* Clean Inline Metadata Strip (Uxcel-inspired) */}
            <div className="flex flex-wrap items-center gap-x-3.5 sm:gap-x-5 gap-y-1.5 sm:gap-y-2.5 pt-0.5 sm:pt-1 text-[11px] sm:text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <div className="h-1.5 w-20 sm:w-24 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <span className="font-semibold text-foreground tabular-nums">
                  {progressPercent}% complete
                </span>
              </div>

              <span className="inline-flex items-center gap-1.5">
                <BarChart3 size={12} className="text-muted-foreground" />
                <span>
                  {gradeLabel} · {streamLabel}
                </span>
              </span>

              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Clock size={12} className="text-muted-foreground" />
                <span>{hoursPerDay}h/day</span>
              </span>

              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Layers size={12} className="text-muted-foreground" />
                <span>
                  {completedCount}/{totalCount} chapters
                </span>
              </span>
            </div>

            {/* Primary CTA + Quick Action Icons */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 pt-1 sm:pt-2">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <Link
                  href={continueHref}
                  data-testid="button-home-continue-learning"
                  className="uxcel-cta inline-flex items-center gap-1.5 sm:gap-2 rounded-xl bg-primary hover:bg-primary/90 px-4 py-2 sm:px-5 sm:py-2.5 text-xs sm:text-sm font-semibold text-primary-foreground transition active:scale-[0.98]"
                >
                  <Play size={13} className="fill-current" />
                  <span>
                    {completedCount === 0
                      ? 'Start learning'
                      : completedCount >= totalCount
                      ? 'Review track'
                      : 'Continue learning'}
                  </span>
                </Link>

                <Link
                  href="/roadmap"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card hover:bg-muted px-3 py-2 sm:px-4 sm:py-2.5 text-xs font-semibold text-foreground transition"
                >
                  <Calendar size={13} className="text-emerald-600 dark:text-emerald-400" />
                  <span>Recovery Route</span>
                </Link>
              </div>

              <div className="flex items-center gap-1.5">
                <Link
                  href="/plans"
                  title="Switch or manage study plans"
                  className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted transition"
                >
                  <Layers size={14} />
                </Link>
                <Link
                  href="/dashboard"
                  title="Open full student dashboard"
                  className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted transition"
                >
                  <BookOpenCheck size={14} />
                </Link>
              </div>
            </div>
          </section>

          {/* Grouped Subject / Phase Chapter Lists */}
          <div className="space-y-6 sm:space-y-9">
            {sections.map((section, sectionIdx) => (
              <section key={section.subject} className="space-y-3 sm:space-y-4">
                {/* Phase Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 sm:gap-3 border-b border-border/70 pb-2.5 sm:pb-3">
                  <div className="space-y-0.5 sm:space-y-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Phase {sectionIdx + 1} · {section.subject}
                    </span>
                    <h2 className="text-base sm:text-xl font-bold tracking-tight text-foreground">
                      {section.subject} Mastery Track
                    </h2>
                    <p className="text-xs text-muted-foreground line-clamp-2 sm:line-clamp-none">{section.note}</p>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="h-1.5 w-20 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-500"
                        style={{ width: `${section.percent}%` }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-foreground tabular-nums">
                      {section.percent}%
                    </span>
                  </div>
                </div>

                {/* Vertical Chapter Step Cards */}
                <div className="space-y-2.5 sm:space-y-3 pt-0.5 sm:pt-1">
                  {section.items.map((item) => {
                    const isNextActive = nextChapter?.id === item.id;
                    const visual = getSubjectVisual(item.subject);
                    const SubjectIcon = visual.icon;

                    return (
                      <Link
                        key={item.id}
                        href={`/study?chapter=${encodeURIComponent(item.id)}`}
                        data-testid={`card-home-chapter-${item.id}`}
                        className={`group relative flex items-center justify-between gap-2.5 sm:gap-4 rounded-xl p-3 sm:px-5 sm:py-4 transition-all duration-150 ${
                          isNextActive
                            ? 'border-2 border-primary bg-card dark:bg-[#161920] shadow-md dark:shadow-[0_0_0_1px_rgba(0,138,232,0.2),0_12px_32px_-12px_rgba(0,0,0,0.7)] mt-2'
                            : 'uxcel-card hover:border-foreground/25 hover:bg-card/90'
                        }`}
                      >
                        {/* Floating "Start" Badge on Active Next Chapter (Uxcel signature) */}
                        {isNextActive && (
                          <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-lg bg-primary px-3 py-0.5 sm:px-4 sm:py-1 text-[10px] sm:text-[11px] font-bold text-primary-foreground shadow-sm">
                            {item.isCompleted ? 'Review' : 'Start'}
                          </span>
                        )}

                        <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
                          <div
                            className={`flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl border ${visual.tile}`}
                          >
                            <SubjectIcon size={18} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <h3 className="line-clamp-2 sm:truncate text-[13px] sm:text-[15px] font-semibold text-foreground group-hover:text-primary transition-colors leading-snug">
                                {item.title}
                              </h3>
                            </div>
                            <p className="truncate text-[11px] sm:text-xs text-muted-foreground mt-0.5">
                              {item.note}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                          {item.isCompleted ? (
                            <span
                              className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs"
                              title="Chapter completed"
                            >
                              <Check size={14} strokeWidth={2.75} />
                            </span>
                          ) : (
                            <span className="text-[11px] sm:text-xs font-semibold text-muted-foreground tabular-nums">
                              +{item.xpReward} XP
                            </span>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            ))}

            {orderedChapters.length === 0 && (
              <div className="uxcel-card p-5 text-center text-sm text-muted-foreground">
                No chapters selected in this plan yet.{' '}
                <Link href="/plans" className="text-primary font-semibold hover:underline">
                  Manage plans
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT STICKY SIDEBAR COLUMN (Uxcel 2-Card Rail) */}
        <aside className="space-y-3.5 sm:space-y-5 lg:sticky lg:top-20">
          {/* Top Card: Track Mastery & Continuation */}
          <div className="uxcel-card p-3.5 sm:p-5 space-y-3 sm:space-y-4">
            {/* Emblem Visual Box */}
            <div className="relative flex h-28 sm:h-40 flex-col items-center justify-center overflow-hidden rounded-xl border border-border/70 bg-muted/40 p-3 sm:p-4 text-center">
              <div className="flex h-11 w-11 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-primary/15 border border-primary/30 text-primary shadow-xs">
                <Award size={24} />
              </div>
              <div className="mt-2 sm:mt-3 space-y-0.5">
                <p className="text-xs font-bold text-foreground">
                  Level {stats.levelInfo.level} · {rankTitle}
                </p>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {stats.levelInfo.currentXp} XP earned
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-foreground">
                {progressPercent >= 100
                  ? 'Track completed!'
                  : 'Complete your recovery track'}
              </h2>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {progressPercent >= 100
                  ? 'You cleared every chapter in this track. Run spaced revisions or start a new track.'
                  : `Finish ${Math.max(0, totalCount - completedCount)} remaining chapter${
                      totalCount - completedCount === 1 ? '' : 's'
                    } to master this CBSE sprint.`}
              </p>
            </div>

            <div className="space-y-2">
              <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                <span>{progressPercent}% complete</span>
                <span>
                  {completedCount}/{totalCount} units
                </span>
              </div>
            </div>

            <Link
              href={continueHref}
              className="uxcel-cta flex w-full items-center justify-center gap-2 rounded-xl bg-primary hover:bg-primary/90 px-4 py-2.5 text-sm font-semibold text-primary-foreground transition"
            >
              <span>
                {completedCount === 0 ? 'Start learning' : 'Continue learning'}
              </span>
              <ArrowRight size={15} />
            </Link>
          </div>

          {/* Bottom Card: Today's Focus & Quick Workspace Switch */}
          <div className="uxcel-card p-3.5 sm:p-5 space-y-3 sm:space-y-4">
            <div className="grid grid-cols-2 rounded-xl bg-muted/60 p-1">
              <button
                type="button"
                onClick={() => setRightTab('focus')}
                className={`rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer ${
                  rightTab === 'focus'
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Today&apos;s Focus
              </button>
              <button
                type="button"
                onClick={() => setRightTab('tools')}
                className={`rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer ${
                  rightTab === 'tools'
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Quick Tools
              </button>
            </div>

            {rightTab === 'focus' ? (
              <div className="space-y-3">
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                    {todayScheduleDay ? `Day ${todayScheduleDay.day} · ${todayScheduleDay.rhythmBadge}` : 'Active Queue'}
                  </p>
                  <p className="text-sm font-bold text-foreground leading-snug">
                    {todayScheduleDay?.chapterTitle || nextChapter?.title || 'Ready for study'}
                  </p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {todayScheduleDay?.theme || 'Follow your ordered chapters without stress or missed-day penalties.'}
                  </p>
                </div>

                <div className="space-y-2 pt-1 text-xs text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <Target size={13} className="text-primary shrink-0" />
                    <span>Prerequisite-safe CBSE order</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <RotateCcw size={13} className="text-amber-500 shrink-0" />
                    <span>Auto spaced-recall scheduling</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar size={13} className="text-emerald-500 shrink-0" />
                    <span>One-click day-shift recovery</span>
                  </div>
                </div>

                <Link
                  href="/roadmap"
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-background hover:bg-muted px-4 py-2.5 text-xs font-semibold text-foreground transition"
                >
                  <span>Open Recovery Route</span>
                  <ArrowRight size={13} />
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                <Link
                  href="/dashboard"
                  className="flex items-center justify-between rounded-xl border border-border/80 bg-background hover:bg-muted/60 px-3.5 py-2.5 text-xs font-semibold text-foreground transition"
                >
                  <span className="flex items-center gap-2">
                    <BookOpenCheck size={14} className="text-primary" />
                    <span>Command Dashboard</span>
                  </span>
                  <ArrowRight size={13} className="text-muted-foreground" />
                </Link>

                <Link
                  href="/revision"
                  className="flex items-center justify-between rounded-xl border border-border/80 bg-background hover:bg-muted/60 px-3.5 py-2.5 text-xs font-semibold text-foreground transition"
                >
                  <span className="flex items-center gap-2">
                    <RotateCcw size={14} className="text-amber-500" />
                    <span>Spaced Revision Queue</span>
                  </span>
                  <ArrowRight size={13} className="text-muted-foreground" />
                </Link>

                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent('open-doubt-solver'))}
                  className="flex w-full items-center justify-between rounded-xl border border-border/80 bg-background hover:bg-muted/60 px-3.5 py-2.5 text-xs font-semibold text-foreground transition cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Camera size={14} className="text-sky-500" />
                    <span>AI Photo Doubt Solver</span>
                  </span>
                  <ArrowRight size={13} className="text-muted-foreground" />
                </button>

                <Link
                  href="/analytics"
                  className="flex items-center justify-between rounded-xl border border-border/80 bg-background hover:bg-muted/60 px-3.5 py-2.5 text-xs font-semibold text-foreground transition"
                >
                  <span className="flex items-center gap-2">
                    <BarChart3 size={14} className="text-emerald-500" />
                    <span>Analytics &amp; XP</span>
                  </span>
                  <ArrowRight size={13} className="text-muted-foreground" />
                </Link>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
