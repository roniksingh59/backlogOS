import {
  ArrowRight,
  Atom,
  BookOpenCheck,
  Bookmark,
  Calculator,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Dna,
  ExternalLink,
  FlaskConical,
  GraduationCap,
  HeartHandshake,
  Layers,
  ListTodo,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Table,
  Target,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Link, useLocation } from 'wouter';
import { useEffect, useState } from 'react';
import { CommunityImpactBanner } from '@/components/CommunityImpactBanner';
import { useAuth } from '@/lib/auth-context';
import { readPlan } from '@/lib/storage';
import { getISTGreeting } from '@/lib/ist-time';

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const SLIDE_VIEWPORT = { once: true, amount: 0.1 } as const;

const SUBJECT_TRACKS = [
  {
    name: 'Physics',
    code: 'NCERT Code 042',
    icon: Atom,
    chapters: '29 Chapters · Class 11 & 12',
    focus: 'Kinematics · Rotational Motion · Electrostatics · Ray Optics · Modern Physics',
  },
  {
    name: 'Chemistry',
    code: 'NCERT Code 043',
    icon: FlaskConical,
    chapters: '26 Chapters · Physical, Organic & Inorganic',
    focus: 'Mole Concept · Thermodynamics · Equilibrium · Electrochemistry · GOC',
  },
  {
    name: 'Mathematics',
    code: 'NCERT Code 041',
    icon: Calculator,
    chapters: '27 Chapters · Boards & Core Problem Sets',
    focus: 'Trigonometry · Straight Lines · Matrices · Integrals · Differential Equations',
  },
  {
    name: 'Biology',
    code: 'NCERT Code 044',
    icon: Dna,
    chapters: '38 Chapters · NCERT Line-by-Line Subtopics',
    focus: 'Cell Biology · Plant Physiology · Genetics · Biotechnology · Ecology',
  },
];

const EXTRA_STUDENT_OUTCOMES = [
  {
    tag: 'AI Photo Solver',
    title: 'Step-by-Step Numerical & Diagram Solver',
    student: 'Kabir · Class 11 Physics',
    summary:
      'Snapped a constrained pulley problem at 11 PM; Bax broke down free-body tension equations and caught the sign convention error.',
    icon: Camera,
  },
  {
    tag: 'AI Mentor (Bax)',
    title: 'Exam Calm Mode & Weightage Triage',
    student: 'Diya · Class 12 Science',
    summary:
      'Turned 10 overwhelming pending chapters 3 weeks before pre-boards into the top 4 high-weightage units to finish first.',
    icon: HeartHandshake,
  },
  {
    tag: 'Focus Room',
    title: 'Sprint Timer & Google Calendar Sync',
    student: 'Rohan · Class 11 PCM',
    summary:
      'Synced daily 50-minute calendar study blocks linked directly to chapter notes instead of losing afternoons to short-form feeds.',
    icon: Calendar,
  },
  {
    tag: 'NCERT Subtopics',
    title: 'Visual Mind Maps & Subtopic Checklists',
    student: 'Ananya · Class 11 Chemistry',
    summary:
      'Broke massive 60-page units like Chemical Equilibrium into calm, trackable NCERT subtopics alongside formula maps.',
    icon: Layers,
  },
];

const QUICK_MENTOR_QUESTIONS: Array<{ prompt: string; answer: string }> = [
  {
    prompt: 'Why does friction point forward on a rolling wheel?',
    answer:
      'When torque tries to spin the bottom contact point backward, static friction opposes that tendency and pushes the wheel forward — providing the linear acceleration a = alpha R.',
  },
  {
    prompt: 'Which Class 12 Chemistry chapters give fastest marks?',
    answer:
      'Start with Solutions (7 marks) and Electrochemistry (9 marks) first. Both rely on repeatable Nernst & colligative formula patterns.',
  },
  {
    prompt: 'I missed 3 study days before pre-boards. What now?',
    answer:
      'Do not stack 12-hour catch-up days. Use Recovery Route to shift missed blocks gently (+25 mins/day across the next 10 days) while keeping high-weightage chapters first.',
  },
];

const VALUE_PILLARS = [
  {
    title: 'Prerequisite-Safe Order',
    description:
      'Foundations like Vectors, Mole Concept, and Limits automatically schedule ahead of heavy units so chapters click on the first read.',
    icon: BookOpenCheck,
  },
  {
    title: 'One-Click Day Catch-Up',
    description:
      'School practicals or sudden fever happen. Redistribute missed blocks gently across upcoming weekends with zero guilt.',
    icon: RotateCcw,
  },
  {
    title: 'Synced Across Devices',
    description:
      'Plan on your laptop, tick off NCERT subtopics on your phone, and sync afternoon study slots directly to Google Calendar.',
    icon: Calendar,
  },
];

export function Landing() {
  const { user, activePlan, loading } = useAuth();
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<'plan' | 'backlog' | 'recovery'>('plan');
  const [previewTask1Done, setPreviewTask1Done] = useState(false);
  const [previewTask2Done, setPreviewTask2Done] = useState(false);
  const [istGreeting, setIstGreeting] = useState(() => getISTGreeting());

  const [mentorQuestion, setMentorQuestion] = useState(QUICK_MENTOR_QUESTIONS[0].prompt);
  const [mentorReply, setMentorReply] = useState(QUICK_MENTOR_QUESTIONS[0].answer);
  const [chatDraft, setChatDraft] = useState('');

  useEffect(() => {
    if (loading) return;
    const isIntentionalLandingView =
      typeof window !== 'undefined' && window.location.search.includes('landing=1');
    if (isIntentionalLandingView) return;
    const hasExistingPlan = Boolean(activePlan || readPlan(user?.uid));
    const isSignedInStudent = Boolean(user && !user.isGuest);
    if (hasExistingPlan || isSignedInStudent) {
      setLocation('/home');
    }
  }, [loading, user, activePlan, setLocation]);

  useEffect(() => {
    const refreshGreeting = () => setIstGreeting(getISTGreeting());
    refreshGreeting();
    const id = window.setInterval(refreshGreeting, 60_000);
    window.addEventListener('focus', refreshGreeting);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', refreshGreeting);
    };
  }, []);

  const studentFirstName =
    user && !user.isGuest
      ? user.preferredName || (user.displayName ? user.displayName.split(' ')[0] : '')
      : '';

  const completedPreviewCount = (previewTask1Done ? 1 : 0) + (previewTask2Done ? 1 : 0);

  const handlePreviewAsk = (e: React.FormEvent) => {
    e.preventDefault();
    const q = chatDraft.trim();
    if (!q) return;
    const matched = QUICK_MENTOR_QUESTIONS.find((item) =>
      q.toLowerCase().includes(item.prompt.toLowerCase().slice(0, 12))
    );
    setMentorQuestion(q);
    setMentorReply(
      matched
        ? matched.answer
        : 'Great question. Inside your BacklogOS workspace, Bax connects this directly to NCERT subtopics, formula derivations, and 2-minute concept checks.'
    );
    setChatDraft('');
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen overflow-x-clip bg-[#fafafa] dark:bg-background text-[#262626] dark:text-foreground font-sans selection:bg-[#008ae8] selection:text-white">

        {/* SLIDE 1: HERO SECTION + FULL-BLEED BLUSH PRODUCT SHOWCASE */}
        <section className="mx-auto max-w-[1200px] px-3.5 sm:px-6 pt-4 sm:pt-16 pb-6 sm:pb-16">
          <div className="text-center space-y-3 sm:space-y-6">
            {/* Announcement Pill (Sky Tint #e0f2fe) */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
              className="flex justify-center"
            >
              <span
                className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-[#e0f2fe] px-2.5 py-0.5 sm:px-3.5 sm:py-1 text-[11px] sm:text-[12px] font-medium text-[#008ae8] dark:bg-white/[0.06] dark:border dark:border-white/[0.12] dark:text-[#D5DAE2] whitespace-nowrap truncate"
                data-testid="text-landing-ist-greeting"
              >
                <Sparkles size={11} className="shrink-0 text-[#008ae8] dark:text-sky-400" />
                <span className="truncate">
                  {istGreeting}
                  {studentFirstName ? `, ${studentFirstName}` : ''} · CBSE Class 11 &amp; 12 Study OS
                </span>
              </span>
            </motion.div>

            {/* 64px Editorial Display Headline */}
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08, ease: EASE_OUT_EXPO }}
              className="mx-auto max-w-4xl text-[clamp(1.75rem,7.5vw,2.15rem)] sm:text-[56px] lg:text-[64px] font-semibold leading-[1.08] sm:leading-[1.06] tracking-[-0.025em] sm:tracking-[-0.5px] lg:tracking-[-0.64px] text-[#262626] dark:text-[#F5F7FA] text-balance"
            >
              Clear your backlog,
              <br className="hidden sm:inline" /> calmly and on time.
            </motion.h1>

            {/* Subtitle in Graphite */}
            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.16, ease: EASE_OUT_EXPO }}
              className="mx-auto max-w-[560px] text-[14px] sm:text-[18px] font-normal leading-[1.45] sm:leading-[1.55] tracking-[-0.01em] sm:tracking-[-0.09px] text-[#757577] dark:text-[#9CA3B0]"
            >
              Turn pending Physics, Chemistry, Maths &amp; Biology chapters into a calm daily sprint — with instant missed-day catch-up.
            </motion.p>

            {/* Dual 99px Pill Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.24, ease: EASE_OUT_EXPO }}
              className="pt-0.5 sm:pt-1 flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3"
            >
              <Link
                href="/onboarding"
                className="uxcel-cta w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#008ae8] hover:bg-[#0077cc] text-white dark:bg-[#008ae8] dark:hover:bg-[#1295ed] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_10px_28px_-10px_rgba(0,138,232,0.65)] px-5 py-2.5 sm:px-6 sm:py-3 text-[14.5px] sm:text-[16px] font-medium transition cursor-pointer whitespace-nowrap"
                data-testid="link-hero-get-started"
              >
                <span>Build Your Backlog Plan</span>
                <ArrowRight size={15} />
              </Link>

              <button
                type="button"
                onClick={() => {
                  document.getElementById('workspace-showcase')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="uxcel-cta w-auto inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-full border border-[#008ae8]/40 sm:border-[#008ae8] bg-transparent hover:bg-[#e0f2fe]/50 text-[#008ae8] dark:border-white/[0.14] sm:dark:border-white/[0.16] dark:bg-white/[0.03] dark:text-[#D5DAE2] sm:dark:text-[#F3F5F8] dark:hover:bg-white/[0.07] dark:hover:border-white/[0.28] px-4 py-1.5 sm:px-6 sm:py-3 text-[12.5px] sm:text-[16px] font-medium transition cursor-pointer whitespace-nowrap"
                data-testid="button-hero-explore-backlogos"
              >
                <Play size={12} className="fill-current" />
                <span>Preview Live Workspace</span>
              </button>
            </motion.div>
          </div>

          {/* Full-Bleed Blush Pastel Product Frame (#fbcfe8) housing pure white 10px App Panel */}
          <motion.div
            id="workspace-showcase"
            initial={{ opacity: 0, y: 32, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.3, ease: EASE_OUT_EXPO }}
            className="mt-4 sm:mt-12 rounded-[18px] sm:rounded-[24px] bg-[#fbcfe8] dark:bg-gradient-to-br dark:from-[#2b1422] dark:via-[#21111b] dark:to-[#170e15] dark:border dark:border-pink-400/25 dark:shadow-[inset_0_1px_0_rgba(244,114,182,0.18),0_24px_48px_-20px_rgba(244,114,182,0.16)] p-3 sm:p-10 pb-0 sm:pb-0 scroll-mt-16 sm:scroll-mt-20 overflow-hidden"
          >
            {/* Interactive Switcher Strip inside pastel frame */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 pb-3 sm:pb-6">
              <div className="space-y-0.5">
                <div className="text-[11px] sm:text-[12px] font-medium text-[#4a4a4d] dark:text-pink-300/90">
                  Interactive Student Command Center
                </div>
                <div className="text-[15px] sm:text-[20px] font-semibold leading-snug tracking-[-0.1px] text-[#262626] dark:text-[#F5F7FA]">
                  One quiet desk for chapters, practice, and catch-up
                </div>
              </div>

              <div className="flex w-full sm:w-auto items-center gap-1 overflow-x-auto no-scrollbar rounded-full bg-white/85 p-0.5 sm:p-1 border border-white/60 dark:bg-[#0B0C0F] dark:border-white/[0.09]">
                <button
                  type="button"
                  onClick={() => setActiveTab('plan')}
                  className={`flex items-center gap-1 sm:gap-1.5 rounded-full px-2.5 py-1 sm:px-3.5 sm:py-1.5 text-[11.5px] sm:text-[13px] font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
                    activeTab === 'plan'
                      ? 'bg-[#008ae8] text-white'
                      : 'text-[#757577] hover:text-[#262626] dark:text-muted-foreground dark:hover:text-foreground'
                  }`}
                >
                  <ListTodo size={12} className="shrink-0" />
                  <span>Today&apos;s Study Plan</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('backlog')}
                  className={`flex items-center gap-1 sm:gap-1.5 rounded-full px-2.5 py-1 sm:px-3.5 sm:py-1.5 text-[11.5px] sm:text-[13px] font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
                    activeTab === 'backlog'
                      ? 'bg-[#008ae8] text-white'
                      : 'text-[#757577] hover:text-[#262626] dark:text-muted-foreground dark:hover:text-foreground'
                  }`}
                >
                  <Table size={12} className="shrink-0" />
                  <span>Pending Chapters</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('recovery')}
                  className={`flex items-center gap-1 sm:gap-1.5 rounded-full px-2.5 py-1 sm:px-3.5 sm:py-1.5 text-[11.5px] sm:text-[13px] font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
                    activeTab === 'recovery'
                      ? 'bg-[#008ae8] text-white'
                      : 'text-[#757577] hover:text-[#262626] dark:text-muted-foreground dark:hover:text-foreground'
                  }`}
                >
                  <RotateCcw size={12} className="shrink-0" />
                  <span>Missed-Day Catch-Up</span>
                </button>
              </div>
            </div>

            {/* Flush Bottom Crisp White 10px In-Product App Window */}
            <div className="aboard-app-panel rounded-b-none border-b-0 overflow-hidden text-left">
              <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 border-b border-border bg-[#fafafa] dark:bg-[#101217] dark:border-white/[0.08] px-3 py-2 sm:px-5 sm:py-3 text-[11px] sm:text-[12px] text-[#757577] dark:text-[#9CA3B0]">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <GraduationCap size={13} className="text-[#008ae8]" />
                  <span className="font-semibold text-[#262626] dark:text-foreground">BacklogOS</span>
                  <span>/</span>
                  <span>Student Workspace</span>
                </div>
                <div className="flex items-center gap-3 sm:gap-4 tabular-nums">
                  <span>120+ NCERT Chapters</span>
                  <span className="hidden sm:inline">·</span>
                  <span className="hidden sm:inline">Class 11 &amp; 12 CBSE</span>
                  <span className="hidden sm:inline">·</span>
                  <span className="hidden sm:inline font-medium text-emerald-600 dark:text-emerald-400">On Track (+2d buffer)</span>
                </div>
              </div>

              <div className="p-3 sm:p-7 space-y-3.5 sm:space-y-6">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-4 border-b border-border pb-3 sm:pb-5">
                  <div className="flex items-start gap-2.5 sm:gap-3">
                    <div className="flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-[8px] sm:rounded-[10px] bg-[#e0f2fe] dark:bg-sky-500/15 text-[#008ae8] shrink-0">
                      <Target size={15} strokeWidth={1.75} />
                    </div>
                    <div>
                      <h2 className="text-[16px] sm:text-[24px] font-semibold leading-snug tracking-[-0.14px] text-[#262626] dark:text-foreground">
                        {activeTab === 'plan' && "Today's Focused Study Blocks"}
                        {activeTab === 'backlog' && 'Pending Chapters (Board Weightage First)'}
                        {activeTab === 'recovery' && 'Zero-Guilt Adaptive Catch-Up'}
                      </h2>
                      <p className="text-[12.5px] sm:text-[14px] leading-snug text-[#757577] dark:text-muted-foreground mt-0.5">
                        {activeTab === 'plan' &&
                          'Ordered by prerequisites so Kinematics unlocks Rotational Motion effortlessly.'}
                        {activeTab === 'backlog' &&
                          'High-weightage board chapters rise to the top when exam days tighten.'}
                        {activeTab === 'recovery' &&
                          'Missed a school test evening? Sessions spread across weekends with zero 12-hour burnout.'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 sm:gap-4 text-[11px] sm:text-[12px] tabular-nums shrink-0">
                    <div>
                      <span className="text-[#757577] dark:text-muted-foreground block">Target</span>
                      <span className="font-semibold text-[#262626] dark:text-foreground">Boards Feb 2027</span>
                    </div>
                    <div>
                      <span className="text-[#757577] dark:text-muted-foreground block">Daily Pace</span>
                      <span className="font-semibold text-[#262626] dark:text-foreground">3.0 hrs / day</span>
                    </div>
                    <div>
                      <span className="text-[#757577] dark:text-muted-foreground block">Pending</span>
                      <span className="font-semibold text-[#262626] dark:text-foreground">5 Chapters</span>
                    </div>
                  </div>
                </div>

                <AnimatePresence mode="wait">
                  {activeTab === 'plan' && (
                    <motion.div
                      key="tab-plan"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                      className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-6 items-start"
                    >
                      <div className="lg:col-span-8 rounded-[10px] border border-border border-t-[3px] border-t-[#008ae8] bg-white dark:bg-[#111318] dark:border-white/[0.08] dark:border-t-[#008ae8] p-3 sm:p-5 space-y-2.5 sm:space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 sm:gap-2">
                            <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400" />
                            <span className="text-[14px] sm:text-[16px] font-semibold text-[#262626] dark:text-foreground">
                              Tasks
                            </span>
                          </div>
                          <span className="text-[12px] sm:text-[13px] font-medium text-[#757577] dark:text-muted-foreground tabular-nums">
                            {completedPreviewCount}/2 completed
                          </span>
                        </div>

                        {/* Task 1 Row */}
                        <div
                          className={`rounded-[10px] border border-border bg-[#fafafa] dark:bg-[#161920] dark:border-white/[0.08] p-2.5 sm:p-3.5 space-y-2 sm:space-y-2.5 transition-opacity ${
                            previewTask1Done ? 'opacity-65' : ''
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div className="flex items-start gap-2.5">
                              <span className="mt-2 h-2 w-2 rounded-full bg-[#aeaeaf] shrink-0" aria-hidden="true" />
                              <button
                                type="button"
                                onClick={() => setPreviewTask1Done(!previewTask1Done)}
                                className="mt-0.5 h-5 w-5 rounded-[6px] border border-border bg-white dark:bg-[#1B1E25] dark:border-white/[0.12] flex items-center justify-center text-xs font-semibold hover:border-[#008ae8] transition shrink-0 cursor-pointer"
                                aria-label="Toggle task 1"
                              >
                                {previewTask1Done && (
                                  <Check size={13} className="text-emerald-600 animate-check-pop" />
                                )}
                              </button>
                              <div>
                                <div
                                  className={`text-[13.5px] sm:text-[15px] font-medium leading-snug ${
                                    previewTask1Done
                                      ? 'line-through text-[#757577]'
                                      : 'text-[#262626] dark:text-foreground'
                                  }`}
                                >
                                  Physics · Kinematics: 1D &amp; 2D Motion
                                </div>
                                <div className="text-[11.5px] sm:text-[12px] text-[#757577] dark:text-muted-foreground tabular-nums">
                                  60 min Concept Sprint · High Board Weightage (7 marks)
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => setPreviewTask1Done(!previewTask1Done)}
                              className="self-end sm:self-auto rounded-full border border-border bg-white dark:bg-[#1B1E25] dark:border-white/[0.12] px-3 py-1 sm:px-3.5 sm:py-1.5 text-[11.5px] sm:text-[12px] font-medium text-[#262626] dark:text-[#F3F5F8] hover:border-[#008ae8] dark:hover:bg-[#232730] transition cursor-pointer whitespace-nowrap"
                            >
                              {previewTask1Done ? 'Completed' : 'Mark Done Demo'}
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-2.5 sm:gap-3 rounded-[8px] border border-border/80 bg-white dark:bg-[#111318] dark:border-white/[0.08] px-2.5 py-1.5 sm:px-3 sm:py-2 text-[11.5px] sm:text-[12px]">
                            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                              <Bookmark size={12} className="text-[#008ae8] shrink-0" />
                              <span className="truncate text-[#262626] dark:text-foreground">
                                Motion in a Straight Line — NCERT &amp; Graph Revision (52m)
                              </span>
                            </div>
                            <a
                              href="https://www.youtube.com/watch?v=0Wb6WbZ4mQo"
                              target="_blank"
                              rel="noreferrer"
                              className="text-[#008ae8] hover:underline font-medium flex items-center gap-1 shrink-0"
                            >
                              <span>Watch</span>
                              <ExternalLink size={11} />
                            </a>
                          </div>
                        </div>

                        {/* Task 2 Row */}
                        <div
                          className={`rounded-[10px] border border-border bg-[#fafafa] dark:bg-[#161920] dark:border-white/[0.08] p-2.5 sm:p-3.5 transition-opacity ${
                            previewTask2Done ? 'opacity-65' : ''
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="flex items-start gap-2.5">
                              <span className="mt-2 h-2 w-2 rounded-full bg-[#aeaeaf] shrink-0" aria-hidden="true" />
                              <button
                                type="button"
                                onClick={() => setPreviewTask2Done(!previewTask2Done)}
                                className="mt-0.5 h-5 w-5 rounded-[6px] border border-border bg-white dark:bg-[#1B1E25] dark:border-white/[0.12] flex items-center justify-center text-xs font-semibold hover:border-[#008ae8] transition shrink-0 cursor-pointer"
                                aria-label="Toggle task 2"
                              >
                                {previewTask2Done && (
                                  <Check size={13} className="text-emerald-600 animate-check-pop" />
                                )}
                              </button>
                              <div>
                                <div
                                  className={`text-[13.5px] sm:text-[15px] font-medium leading-snug ${
                                    previewTask2Done
                                      ? 'line-through text-[#757577]'
                                      : 'text-[#262626] dark:text-foreground'
                                  }`}
                                >
                                  Chemistry · Solutions &amp; Colligative Properties
                                </div>
                                <div className="text-[11.5px] sm:text-[12px] text-[#757577] dark:text-muted-foreground tabular-nums">
                                  45 min NCERT PYQ Solving · Direct Board Questions
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => setPreviewTask2Done(!previewTask2Done)}
                              className="self-end sm:self-auto rounded-full border border-border bg-white dark:bg-[#1B1E25] dark:border-white/[0.12] px-3 py-1 sm:px-3.5 sm:py-1.5 text-[11.5px] sm:text-[12px] font-medium text-[#262626] dark:text-[#F3F5F8] hover:border-[#008ae8] dark:hover:bg-[#232730] transition cursor-pointer whitespace-nowrap"
                            >
                              {previewTask2Done ? 'Completed' : 'Mark Complete'}
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Right: Compact Aboard AI Study Mentor Panel */}
                      <div className="lg:col-span-4 rounded-[10px] border border-border bg-white dark:bg-[#111318] dark:border-white/[0.08] p-3 sm:p-4 space-y-2.5 sm:space-y-3.5">
                        <div className="flex items-center justify-between text-[12.5px] sm:text-[13px] font-semibold text-[#262626] dark:text-foreground">
                          <span>Bax · Study Mentor</span>
                          <span className="text-[11px] sm:text-[12px] font-normal text-[#757577] dark:text-muted-foreground">
                            CBSE Copilot
                          </span>
                        </div>

                        <div className="space-y-2 text-[12px] sm:text-[13px] leading-[1.45]">
                          <div className="ml-4 sm:ml-6 rounded-[10px] bg-[#e0f2fe] dark:bg-[#0D2136] dark:border dark:border-sky-400/20 px-2.5 py-1.5 sm:px-3 sm:py-2 text-[#262626] dark:text-sky-100">
                            {mentorQuestion}
                          </div>
                          <div className="rounded-[10px] bg-[#fafafa] dark:bg-[#161920] border border-border/70 dark:border-white/[0.08] px-2.5 py-1.5 sm:px-3 sm:py-2 text-[#262626] dark:text-[#E5E7EB]">
                            {mentorReply}
                          </div>
                        </div>

                        <form onSubmit={handlePreviewAsk} className="flex items-center gap-2 pt-0.5 sm:pt-1">
                          <input
                            type="text"
                            value={chatDraft}
                            onChange={(e) => setChatDraft(e.target.value)}
                            placeholder="Ask a quick CBSE doubt..."
                            aria-label="Ask Bax a quick doubt"
                            className="flex-1 rounded-[10px] border border-[#aeaeaf] dark:border-border bg-white dark:bg-background px-2.5 py-1.5 sm:px-3 sm:py-2 text-[12px] sm:text-[13px] text-[#262626] dark:text-foreground placeholder:text-[#757577] focus:border-[#008ae8] focus:outline-none"
                          />
                          <button
                            type="submit"
                            aria-label="Send doubt"
                            className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-[10px] bg-[#e0f2fe] dark:bg-sky-500/20 text-[#008ae8] dark:text-sky-300 hover:bg-[#bae6fd] transition shrink-0 cursor-pointer"
                          >
                            <Send size={13} />
                          </button>
                        </form>
                      </div>
                    </motion.div>
                  )}

                  {activeTab === 'backlog' && (
                    <motion.div
                      key="tab-backlog"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                      className="border border-border rounded-[10px] overflow-hidden text-[13px]"
                    >
                      <div className="hidden sm:grid grid-cols-12 bg-[#fafafa] dark:bg-muted/40 px-4 py-2.5 text-[#757577] dark:text-muted-foreground text-[12px] border-b border-border font-medium">
                        <div className="col-span-5">Chapter</div>
                        <div className="col-span-2">Subject</div>
                        <div className="col-span-2">Weight</div>
                        <div className="col-span-3">Status</div>
                      </div>
                      {[
                        {
                          chapter: 'Electrochemistry',
                          subject: 'Chemistry',
                          weight: '8 marks',
                          status: 'In Progress',
                          statusClass: 'text-amber-600 dark:text-amber-400 font-medium',
                        },
                        {
                          chapter: 'Rotational Motion',
                          subject: 'Physics',
                          weight: '7 marks',
                          status: 'Priority Queue',
                          statusClass: 'text-rose-600 dark:text-rose-400 font-medium',
                        },
                        {
                          chapter: 'Integrals & Differential Eq.',
                          subject: 'Mathematics',
                          weight: '12 marks',
                          status: 'Scheduled Day 3',
                          statusClass: 'text-[#008ae8] dark:text-sky-400 font-medium',
                        },
                        {
                          chapter: 'Ray Optics & Optical Inst.',
                          subject: 'Physics',
                          weight: '9 marks',
                          status: 'Scheduled Day 4',
                          statusClass: 'text-[#757577] dark:text-muted-foreground',
                        },
                      ].map((row, idx) => (
                        <div
                          key={idx}
                          className="border-b border-border last:border-0 px-4 py-3 hover:bg-[#fafafa] dark:hover:bg-muted/20"
                        >
                          <div className="flex sm:hidden items-center justify-between gap-2">
                            <div>
                              <div className="font-medium text-[#262626] dark:text-foreground">{row.chapter}</div>
                              <div className="text-[12px] text-[#757577] dark:text-muted-foreground tabular-nums">
                                {row.subject} · {row.weight}
                              </div>
                            </div>
                            <span className={`text-[12px] ${row.statusClass}`}>{row.status}</span>
                          </div>
                          <div className="hidden sm:grid grid-cols-12 items-center">
                            <div className="col-span-5 font-medium text-[#262626] dark:text-foreground">{row.chapter}</div>
                            <div className="col-span-2 text-[#757577] dark:text-muted-foreground">{row.subject}</div>
                            <div className="col-span-2 tabular-nums text-[#757577] dark:text-muted-foreground">{row.weight}</div>
                            <div className={`col-span-3 ${row.statusClass}`}>{row.status}</div>
                          </div>
                        </div>
                      ))}
                    </motion.div>
                  )}

                  {activeTab === 'recovery' && (
                    <motion.div
                      key="tab-recovery"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                      className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-[13px] tabular-nums"
                    >
                      <div className="p-4 rounded-[10px] border border-border bg-[#fafafa] dark:bg-[#111318] dark:border-white/[0.08] space-y-1">
                        <span className="text-[#757577] dark:text-muted-foreground block text-[12px]">
                          Paper Timetables
                        </span>
                        <span className="text-rose-600 dark:text-rose-400 block font-semibold text-[15px]">
                          14 hrs piled onto Day 4
                        </span>
                      </div>
                      <div className="p-4 rounded-[10px] border border-[#008ae8]/40 bg-[#e0f2fe]/40 dark:bg-[#0D1A28] dark:border-sky-400/25 space-y-1">
                        <span className="text-[#757577] dark:text-muted-foreground block text-[12px]">
                          BacklogOS Rebalancer
                        </span>
                        <span className="text-[#008ae8] dark:text-sky-300 block font-semibold text-[15px]">
                          +20 mins across 3 days
                        </span>
                      </div>
                      <div className="p-4 rounded-[10px] border border-emerald-500/35 bg-emerald-50/70 dark:bg-[#0E1B16] dark:border-emerald-400/25 space-y-1">
                        <span className="text-[#757577] dark:text-muted-foreground block text-[12px]">
                          Exam Readiness
                        </span>
                        <span className="text-emerald-700 dark:text-emerald-400 block font-semibold text-[15px]">
                          100% syllabus covered on time
                        </span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px] sm:text-[13px] text-[#757577] dark:text-muted-foreground border-t border-border">
                  <span>Pick your exact Class 11 or 12 chapters to generate this desk in under 2 minutes.</span>
                  <Link
                    href="/onboarding"
                    className="font-medium text-[#008ae8] dark:text-sky-400 hover:underline inline-flex items-center gap-1"
                  >
                    <span>Start Setup</span>
                    <ArrowRight size={13} />
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* SLIDE 2: THREE-COLUMN VALUE GRID DIRECTLY ON #FAFAFA CANVAS */}
        <section className="mx-auto max-w-[1200px] px-3.5 sm:px-6 py-7 sm:py-16">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={SLIDE_VIEWPORT}
            transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
            className="text-center max-w-2xl mx-auto space-y-2 sm:space-y-3 mb-6 sm:mb-12"
          >
            <h2 className="text-[clamp(1.45rem,5.8vw,1.9rem)] sm:text-[44px] font-semibold leading-[1.12] tracking-[-0.26px] text-[#262626] dark:text-foreground text-balance">
              Built for real CBSE study days
            </h2>
            <p className="text-[14px] sm:text-[18px] text-[#757577] dark:text-muted-foreground leading-[1.45] sm:leading-[1.5]">
              No complicated charts or intimidating scoreboards — just the right chapter at the right pace.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-10">
            {VALUE_PILLARS.map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <motion.div
                  key={pillar.title}
                  initial={{ opacity: 0, y: 26, scale: 0.97 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={SLIDE_VIEWPORT}
                  transition={{ duration: 0.5, delay: idx * 0.1, ease: EASE_OUT_EXPO }}
                  className="text-center space-y-2 sm:space-y-3 px-2"
                >
                  <div className="mx-auto flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center text-[#262626] dark:h-10 dark:w-10 sm:dark:h-11 sm:dark:w-11 dark:rounded-xl dark:border dark:border-white/[0.09] dark:bg-[#13151A] dark:text-[#F3F5F8]">
                    <Icon size={22} strokeWidth={1.5} />
                  </div>
                  <h3 className="text-[16px] sm:text-[18px] font-medium tracking-[-0.09px] text-[#262626] dark:text-[#F5F7FA]">
                    {pillar.title}
                  </h3>
                  <p className="text-[13.5px] sm:text-[15px] leading-[1.5] sm:leading-[1.55] tracking-[-0.01em] sm:tracking-[-0.08px] text-[#757577] dark:text-[#9CA3B0]">
                    {pillar.description}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* SLIDES 3–6: ALTERNATING PASTEL NOTEBOOK CARDS WITH WHITE 10px PRODUCT INSETS */}
        <div className="mx-auto max-w-[1200px] px-3.5 sm:px-6 space-y-6 sm:space-y-16 py-3 sm:py-6">
          {/* SLIDE 3: Mint Foam (#b6edee) — Daily Study Plan + Aarav Outcome */}
          <motion.section
            id="explore-backlogos"
            initial={{ opacity: 0, y: 36, scale: 0.98 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={SLIDE_VIEWPORT}
            transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
            className="rounded-[18px] sm:rounded-[24px] bg-[#b6edee] dark:bg-gradient-to-br dark:from-[#0f292b] dark:via-[#0d2023] dark:to-[#0a1619] dark:border dark:border-teal-400/25 dark:shadow-[inset_0_1px_0_rgba(45,212,191,0.18),0_24px_48px_-20px_rgba(20,184,166,0.16)] p-4 sm:p-10 scroll-mt-16 sm:scroll-mt-20"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-center">
              <motion.div
                initial={{ opacity: 0, x: -24 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={SLIDE_VIEWPORT}
                transition={{ duration: 0.55, delay: 0.08, ease: EASE_OUT_EXPO }}
                className="lg:col-span-6 space-y-2.5 sm:space-y-4"
              >
                <span className="inline-block text-[11px] sm:text-[12px] font-medium text-[#262626] dark:text-teal-300">
                  01 · Daily Study Plan
                </span>
                <h2 className="text-[clamp(1.35rem,5.5vw,1.75rem)] sm:text-[36px] font-semibold leading-[1.15] tracking-[-0.24px] text-[#262626] dark:text-[#F5F7FA]">
                  Realistic 45-minute blocks built around school &amp; coaching
                </h2>
                <p className="text-[14px] sm:text-[16px] leading-[1.5] sm:leading-[1.55] text-[#3f3f42] dark:text-[#9CA3B0]">
                  Instead of staring at 10 pending chapters, see only today&apos;s clean sprint paired with NCERT subtopics and practice checks.
                </p>
                <div className="pt-1 sm:pt-2 text-[13px] sm:text-[14px] text-[#262626] dark:text-[#F5F7FA] space-y-0.5 sm:space-y-1">
                  <div className="font-semibold">Aarav · Class 11 PCM · 9 Pending Chapters</div>
                  <p className="text-[#3f3f42] dark:text-[#9CA3B0]">
                    Switched from random marathon playlists to 2 structured blocks a day and cleared 6 full chapters in 14 days.
                  </p>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: 24, y: 12 }}
                whileInView={{ opacity: 1, x: 0, y: 0 }}
                viewport={SLIDE_VIEWPORT}
                transition={{ duration: 0.55, delay: 0.14, ease: EASE_OUT_EXPO }}
                className="lg:col-span-6"
              >
                <div className="aboard-app-panel p-3.5 sm:p-6 space-y-3 sm:space-y-4">
                  <div className="flex items-center justify-between border-b border-border pb-2.5 sm:pb-3">
                    <span className="text-[14px] sm:text-[15px] font-semibold text-[#262626] dark:text-foreground">
                      Week 2 · Evening Sprint
                    </span>
                    <span className="text-[11.5px] sm:text-[12px] font-medium text-[#757577] dark:text-muted-foreground tabular-nums">
                      2/3 Assigned
                    </span>
                  </div>
                  <div className="space-y-2.5 sm:space-y-3 text-[13px] sm:text-[14px]">
                    {[
                      {
                        label: 'Vectors & Unit Resolution (40m)',
                        dot: 'bg-[#aeaeaf]',
                        done: true,
                        badge: null,
                      },
                      {
                        label: 'Kinematics Graph Drills & NCERT Examples (50m)',
                        dot: 'bg-[#008ae8]',
                        done: false,
                        badge: 'Up Next',
                      },
                      {
                        label: 'Chemical Bonding · VSEPR Summary (45m)',
                        dot: 'bg-[#aeaeaf]',
                        done: false,
                        badge: 'Evening',
                      },
                    ].map((task, idx) => (
                      <motion.div
                        key={task.label}
                        initial={{ opacity: 0, x: 14 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={SLIDE_VIEWPORT}
                        transition={{ duration: 0.4, delay: 0.22 + idx * 0.08, ease: EASE_OUT_EXPO }}
                        className="flex items-center justify-between gap-2.5 sm:gap-3"
                      >
                        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                          <span className={`h-2 w-2 rounded-full ${task.dot} shrink-0`} />
                          <span
                            className={`truncate font-medium ${
                              task.done
                                ? 'text-[#757577] line-through'
                                : 'text-[#262626] dark:text-foreground'
                            }`}
                          >
                            {task.label}
                          </span>
                        </div>
                        {task.done ? (
                          <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                        ) : (
                          <span
                            className={`text-[11.5px] sm:text-[12px] shrink-0 ${
                              task.badge === 'Up Next'
                                ? 'font-medium text-[#008ae8]'
                                : 'text-[#757577] dark:text-muted-foreground'
                            }`}
                          >
                            {task.badge}
                          </span>
                        )}
                      </motion.div>
                    ))}
                  </div>
                </div>
              </motion.div>
            </div>
          </motion.section>

          {/* SLIDE 4: Lavender Mist (#e6dafd) — Zero-Guilt Rebalancer + Sneha Outcome */}
          <motion.section
            initial={{ opacity: 0, y: 36, scale: 0.98 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={SLIDE_VIEWPORT}
            transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
            className="rounded-[18px] sm:rounded-[24px] bg-[#e6dafd] dark:bg-gradient-to-br dark:from-[#211638] dark:via-[#19122b] dark:to-[#120e1e] dark:border dark:border-violet-400/25 dark:shadow-[inset_0_1px_0_rgba(167,139,250,0.18),0_24px_48px_-20px_rgba(139,92,246,0.18)] p-4 sm:p-10"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-center">
              <motion.div
                initial={{ opacity: 0, x: -24, y: 12 }}
                whileInView={{ opacity: 1, x: 0, y: 0 }}
                viewport={SLIDE_VIEWPORT}
                transition={{ duration: 0.55, delay: 0.14, ease: EASE_OUT_EXPO }}
                className="lg:col-span-6 order-2 lg:order-1"
              >
                <div className="aboard-app-panel p-3.5 sm:p-6 space-y-3 sm:space-y-4">
                  <div className="flex items-center justify-between border-b border-border pb-2.5 sm:pb-3">
                    <span className="text-[14px] sm:text-[15px] font-semibold text-[#262626] dark:text-[#F5F7FA]">
                      Why Paper Timetables Collapse
                    </span>
                    <span className="text-[11.5px] sm:text-[12px] font-medium text-[#008ae8] dark:text-sky-400">Adaptive Engine</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 text-[12.5px] sm:text-[13px]">
                    <motion.div
                      initial={{ opacity: 0, y: 14 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={SLIDE_VIEWPORT}
                      transition={{ duration: 0.45, delay: 0.22, ease: EASE_OUT_EXPO }}
                      className="rounded-[10px] border border-border bg-[#fafafa] dark:bg-[#101217] dark:border-white/[0.08] p-3 sm:p-3.5 space-y-1.5 sm:space-y-2"
                    >
                      <div className="font-semibold text-rose-600 dark:text-rose-400">Rigid Paper Timetable</div>
                      <p className="text-[#757577] dark:text-[#9CA3B0] leading-[1.45]">
                        Miss Tuesday due to fever and Day 4 stacks 11 impossible hours — causing students to quit by Friday.
                      </p>
                    </motion.div>
                    <motion.div
                      initial={{ opacity: 0, y: 14 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={SLIDE_VIEWPORT}
                      transition={{ duration: 0.45, delay: 0.3, ease: EASE_OUT_EXPO }}
                      className="rounded-[10px] border border-[#008ae8]/40 bg-[#e0f2fe]/45 dark:bg-[#0D1A28] dark:border-sky-400/25 p-3 sm:p-3.5 space-y-1.5 sm:space-y-2"
                    >
                      <div className="font-semibold text-[#008ae8] dark:text-sky-300">BacklogOS Rebalancer</div>
                      <p className="text-[#262626] dark:text-[#E5E7EB] leading-[1.45]">
                        Spreads missed sessions as calm +25 minute buffers over open weekend slots so daily load stays human.
                      </p>
                    </motion.div>
                  </div>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: 24 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={SLIDE_VIEWPORT}
                transition={{ duration: 0.55, delay: 0.08, ease: EASE_OUT_EXPO }}
                className="lg:col-span-6 order-1 lg:order-2 space-y-2.5 sm:space-y-4"
              >
                <span className="inline-block text-[11px] sm:text-[12px] font-medium text-[#262626] dark:text-violet-300">
                  02 · Zero-Guilt Catch-Up
                </span>
                <h2 className="text-[clamp(1.35rem,5.5vw,1.75rem)] sm:text-[36px] font-semibold leading-[1.15] tracking-[-0.24px] text-[#262626] dark:text-[#F5F7FA]">
                  One missed evening never ruins your month
                </h2>
                <p className="text-[14px] sm:text-[16px] leading-[1.5] sm:leading-[1.55] text-[#3f3f42] dark:text-[#9CA3B0]">
                  Pre-boards, practical files, and low-energy evenings happen to every student. Shift missed blocks automatically in one click.
                </p>
                <div className="pt-1 sm:pt-2 text-[13px] sm:text-[14px] text-[#262626] dark:text-[#F5F7FA] space-y-0.5 sm:space-y-1">
                  <div className="font-semibold">Sneha · Class 12 PCB · Missed 3 Study Days</div>
                  <p className="text-[#3f3f42] dark:text-[#9CA3B0]">
                    Distributed missed hours gently over 16 days and still finished Organic Chemistry before pre-boards.
                  </p>
                </div>
              </motion.div>
            </div>
          </motion.section>

          {/* SLIDE 5: Powder Blue (#afe4ff) — 4 CBSE Subject Tracks */}
          <motion.section
            id="subjects-track"
            initial={{ opacity: 0, y: 36, scale: 0.98 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={SLIDE_VIEWPORT}
            transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
            className="rounded-[18px] sm:rounded-[24px] bg-[#afe4ff] dark:bg-gradient-to-br dark:from-[#0f243b] dark:via-[#0d1c2e] dark:to-[#0a1421] dark:border dark:border-sky-400/25 dark:shadow-[inset_0_1px_0_rgba(56,189,248,0.18),0_24px_48px_-20px_rgba(14,165,233,0.18)] p-4 sm:p-10 space-y-4 sm:space-y-6 scroll-mt-16 sm:scroll-mt-20"
          >
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={SLIDE_VIEWPORT}
              transition={{ duration: 0.5, delay: 0.08, ease: EASE_OUT_EXPO }}
              className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 sm:gap-4"
            >
              <div className="space-y-1 sm:space-y-2 max-w-2xl">
                <span className="inline-block text-[11px] sm:text-[12px] font-medium text-[#262626] dark:text-sky-300">
                  03 · Complete NCERT Syllabus Map
                </span>
                <h2 className="text-[clamp(1.35rem,5.5vw,1.75rem)] sm:text-[36px] font-semibold leading-[1.15] tracking-[-0.24px] text-[#262626] dark:text-[#F5F7FA]">
                  Four CBSE subject tracks ready out of the box
                </h2>
              </div>
              <Link
                href="/curriculum"
                className="inline-flex items-center gap-1.5 text-[13px] sm:text-[14px] font-medium text-[#262626] dark:text-sky-300 hover:underline shrink-0"
              >
                <span>Browse all 120+ units</span>
                <ArrowRight size={14} />
              </Link>
            </motion.div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
              {SUBJECT_TRACKS.map((sub, idx) => {
                const Icon = sub.icon;
                return (
                  <motion.div
                    key={sub.name}
                    initial={{ opacity: 0, y: 24, scale: 0.96 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1 }}
                    viewport={SLIDE_VIEWPORT}
                    transition={{ duration: 0.45, delay: 0.12 + idx * 0.08, ease: EASE_OUT_EXPO }}
                  >
                    <Link
                      href="/curriculum"
                      className="aboard-app-panel group p-3 sm:p-5 flex h-full flex-col justify-between space-y-2.5 sm:space-y-4 hover:-translate-y-0.5 transition-transform"
                    >
                      <div className="space-y-2 sm:space-y-3">
                        <div className="flex items-center justify-between gap-1">
                          <Icon size={18} strokeWidth={1.6} className="text-[#262626] dark:text-foreground shrink-0" />
                          <span className="text-[10.5px] sm:text-[12px] text-[#757577] dark:text-muted-foreground truncate">{sub.code}</span>
                        </div>
                        <div>
                          <h3 className="text-[14.5px] sm:text-[18px] font-semibold tracking-[-0.09px] text-[#262626] dark:text-foreground">
                            {sub.name}
                          </h3>
                          <p className="text-[11px] sm:text-[12px] text-[#757577] dark:text-muted-foreground mt-0.5">
                            {sub.chapters}
                          </p>
                        </div>
                        <p className="text-[11.5px] sm:text-[13px] leading-[1.4] sm:leading-[1.45] text-[#757577] dark:text-muted-foreground line-clamp-2 sm:line-clamp-none">
                          {sub.focus}
                        </p>
                      </div>
                      <div className="pt-2 sm:pt-3 border-t border-border flex items-center justify-between text-[11.5px] sm:text-[13px] font-medium text-[#008ae8] dark:text-sky-400">
                        <span>Explore</span>
                        <ArrowRight size={12} className="group-hover:translate-x-1 transition-transform" />
                      </div>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          </motion.section>

          {/* SLIDE 6: Butter (#ffe77a) — AI Photo Doubt Solver, Bax Mentor & Student Cases */}
          <motion.section
            initial={{ opacity: 0, y: 36, scale: 0.98 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={SLIDE_VIEWPORT}
            transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
            className="rounded-[18px] sm:rounded-[24px] bg-[#ffe77a] dark:bg-gradient-to-br dark:from-[#2d210b] dark:via-[#23190a] dark:to-[#181209] dark:border dark:border-amber-400/25 dark:shadow-[inset_0_1px_0_rgba(251,191,36,0.18),0_24px_48px_-20px_rgba(245,158,11,0.16)] p-4 sm:p-10 space-y-5 sm:space-y-8"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-center">
              <motion.div
                initial={{ opacity: 0, x: -24 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={SLIDE_VIEWPORT}
                transition={{ duration: 0.55, delay: 0.08, ease: EASE_OUT_EXPO }}
                className="lg:col-span-6 space-y-2.5 sm:space-y-4"
              >
                <span className="inline-block text-[11px] sm:text-[12px] font-medium text-[#262626] dark:text-amber-300">
                  04 · AI Photo Doubt Solver &amp; Bax Mentor
                </span>
                <h2 className="text-[clamp(1.35rem,5.5vw,1.75rem)] sm:text-[36px] font-semibold leading-[1.15] tracking-[-0.24px] text-[#262626] dark:text-[#F5F7FA]">
                  Unstick tricky numericals late at night without losing focus
                </h2>
                <p className="text-[14px] sm:text-[16px] leading-[1.5] sm:leading-[1.55] text-[#3f3f42] dark:text-[#9CA3B0]">
                  Snap a photo of any pulley diagram, titration numerical, or integral step — or tap a sample question beside to preview Bax&apos;s calm explanations.
                </p>

                <div className="flex flex-wrap gap-1.5 sm:gap-2 pt-0.5 sm:pt-1">
                  {QUICK_MENTOR_QUESTIONS.map((item) => (
                    <button
                      key={item.prompt}
                      type="button"
                      onClick={() => {
                        setMentorQuestion(item.prompt);
                        setMentorReply(item.answer);
                      }}
                      className={`rounded-full px-3 py-1 sm:px-3.5 sm:py-1.5 text-[11.5px] sm:text-[12px] font-medium transition cursor-pointer text-left ${
                        mentorQuestion === item.prompt
                          ? 'bg-[#262626] text-white dark:bg-[#F3F5F8] dark:text-[#0B0C0F]'
                          : 'bg-white/85 text-[#262626] hover:bg-white dark:bg-[#1B1E25] dark:border dark:border-white/[0.09] dark:text-[#D1D5DB] dark:hover:bg-[#232730]'
                      }`}
                    >
                      {item.prompt}
                    </button>
                  ))}
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: 24, y: 12 }}
                whileInView={{ opacity: 1, x: 0, y: 0 }}
                viewport={SLIDE_VIEWPORT}
                transition={{ duration: 0.55, delay: 0.14, ease: EASE_OUT_EXPO }}
                className="lg:col-span-6"
              >
                <div className="aboard-app-panel p-3.5 sm:p-6 space-y-3 sm:space-y-4">
                  <div className="flex items-center justify-between border-b border-border pb-2.5 sm:pb-3">
                    <div className="flex items-center gap-1.5 sm:gap-2 text-[13px] sm:text-[14px] font-semibold text-[#262626] dark:text-[#F5F7FA]">
                      <Sparkles size={14} className="text-[#008ae8] dark:text-sky-400" />
                      <span>Bax Study Mentor</span>
                    </div>
                    <span className="text-[11px] sm:text-[12px] text-[#757577] dark:text-[#9CA3B0]">
                      Step-by-step NCERT clarity
                    </span>
                  </div>

                  <div className="space-y-2 sm:space-y-3 text-[12.5px] sm:text-[14px] leading-[1.45] sm:leading-[1.5]">
                    <div className="ml-auto max-w-[88%] sm:max-w-[85%] rounded-[10px] bg-[#e0f2fe] dark:bg-[#0D2136] dark:border dark:border-sky-400/20 px-3 py-2 sm:px-3.5 sm:py-2.5 text-[#262626] dark:text-sky-100">
                      {mentorQuestion}
                    </div>
                    <div className="max-w-[94%] sm:max-w-[92%] rounded-[10px] bg-[#fafafa] dark:bg-[#101217] border border-border/70 dark:border-white/[0.08] px-3 py-2 sm:px-3.5 sm:py-2.5 text-[#262626] dark:text-[#E5E7EB]">
                      {mentorReply}
                    </div>
                  </div>

                  <form onSubmit={handlePreviewAsk} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={chatDraft}
                      onChange={(e) => setChatDraft(e.target.value)}
                      placeholder="Try asking a CBSE Physics or Chemistry doubt..."
                      aria-label="Try asking a CBSE doubt"
                      className="flex-1 rounded-[10px] border border-[#aeaeaf] dark:border-border bg-white dark:bg-background px-3 py-2 sm:px-3.5 sm:py-2.5 text-[12.5px] sm:text-[13px] text-[#262626] dark:text-foreground placeholder:text-[#757577] focus:border-[#008ae8] focus:outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Send message"
                      className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-[10px] bg-[#e0f2fe] dark:bg-sky-500/20 text-[#008ae8] dark:text-sky-300 hover:bg-[#bae6fd] transition shrink-0 cursor-pointer"
                    >
                      <Send size={14} />
                    </button>
                  </form>
                </div>
              </motion.div>
            </div>

            {/* 4 Crisp White 10px Outcome Mini-Panels inside Butter Card */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
              {EXTRA_STUDENT_OUTCOMES.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <motion.div
                    key={item.tag}
                    initial={{ opacity: 0, y: 22, scale: 0.97 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1 }}
                    viewport={SLIDE_VIEWPORT}
                    transition={{ duration: 0.45, delay: 0.14 + idx * 0.08, ease: EASE_OUT_EXPO }}
                    className="aboard-app-panel p-3 sm:p-4 space-y-1.5 sm:space-y-2.5"
                  >
                    <div className="flex items-center justify-between text-[11px] sm:text-[12px] text-[#757577] dark:text-muted-foreground">
                      <span>{item.tag}</span>
                      <Icon size={14} strokeWidth={1.6} className="text-[#262626] dark:text-foreground" />
                    </div>
                    <h3 className="text-[14px] sm:text-[15px] font-semibold text-[#262626] dark:text-foreground leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-[12px] sm:text-[13px] text-[#757577] dark:text-muted-foreground leading-[1.45]">
                      {item.summary}
                    </p>
                    <div className="text-[11px] sm:text-[12px] font-medium text-[#262626] dark:text-foreground pt-0.5 sm:pt-1">
                      {item.student}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.section>
        </div>

        {/* SLIDE 7: CLOSING CTA + STUDENT NOTE + COMMUNITY IMPACT */}
        <section className="mx-auto max-w-[1200px] px-3.5 sm:px-6 pt-8 pb-8 sm:pt-14 sm:pb-16 space-y-7 sm:space-y-12">
          {/* Quiet Founder Note on #fafafa canvas */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={SLIDE_VIEWPORT}
            transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
            className="mx-auto max-w-2xl text-center space-y-2.5 sm:space-y-4"
          >
            <blockquote className="text-[15px] sm:text-[18px] leading-[1.55] sm:leading-[1.6] text-[#262626] dark:text-foreground">
              &ldquo;Schools and coaching move at full speed even if you fall sick or get stuck on one chapter. BacklogOS turns that stressful pile into a calm daily plan — one 50-minute block at a time.&rdquo;
            </blockquote>
            <div className="text-[12px] sm:text-[13px] text-[#757577] dark:text-muted-foreground">
              Ronik &amp; Student Contributors · CBSE Class 11 &amp; 12 Platform
            </div>
          </motion.div>

          {/* Closing Action Pair */}
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={SLIDE_VIEWPORT}
            transition={{ duration: 0.55, delay: 0.08, ease: EASE_OUT_EXPO }}
            className="text-center space-y-3.5 sm:space-y-5"
          >
            <h2 className="text-[clamp(1.5rem,6vw,2rem)] sm:text-[44px] font-semibold leading-[1.12] tracking-[-0.26px] text-[#262626] dark:text-foreground text-balance">
              Start clearing your backlog today.
            </h2>
            <p className="text-[14px] sm:text-[16px] text-[#757577] dark:text-muted-foreground max-w-xl mx-auto">
              Select your pending chapters and daily study hours in under 2 minutes. Completely free for CBSE Class 11 &amp; 12 students.
            </p>

            <div className="pt-0.5 sm:pt-1 flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3">
              <Link
                href="/onboarding"
                className="uxcel-cta w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#008ae8] hover:bg-[#0077cc] text-white dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_10px_28px_-10px_rgba(0,138,232,0.65)] px-5 py-2.5 sm:px-6 sm:py-3 text-[14.5px] sm:text-[16px] font-medium transition cursor-pointer whitespace-nowrap"
              >
                <span>Build Your Backlog Plan</span>
                <ArrowRight size={15} />
              </Link>

              <Link
                href="/home"
                className="uxcel-cta w-auto inline-flex items-center justify-center gap-2 rounded-full border border-[#008ae8]/40 sm:border-[#008ae8] bg-transparent hover:bg-[#e0f2fe]/50 text-[#008ae8] dark:border-white/[0.14] sm:dark:border-white/[0.16] dark:bg-white/[0.03] dark:text-[#D5DAE2] sm:dark:text-[#F3F5F8] dark:hover:bg-white/[0.07] dark:hover:border-white/[0.28] px-4 py-1.5 sm:px-6 sm:py-3 text-[12.5px] sm:text-[16px] font-medium transition cursor-pointer whitespace-nowrap"
              >
                <span>Open Home Workspace</span>
              </Link>
            </div>
          </motion.div>

          {/* Real Live Community Impact Banner */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.985 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={SLIDE_VIEWPORT}
            transition={{ duration: 0.55, delay: 0.12, ease: EASE_OUT_EXPO }}
            className="max-w-4xl mx-auto"
          >
            <CommunityImpactBanner className="rounded-[18px] sm:rounded-[24px]" />
          </motion.div>
        </section>

        {/* Clean White Stationery Footer */}
        <footer className="border-t border-border bg-white dark:bg-[#0E1014] dark:border-white/[0.08] py-5 sm:py-8 px-3.5 sm:px-6 text-[12px] sm:text-[13px] text-[#757577] dark:text-[#9CA3B0]">
          <div className="mx-auto max-w-[1200px] flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 text-center sm:text-left">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[#262626] dark:text-foreground">BacklogOS</span>
              <span>·</span>
              <span>CBSE Class 11–12 Study &amp; Backlog Assistant</span>
            </div>
            <div className="flex items-center gap-4 sm:gap-5">
              <Link href="/privacy" className="hover:text-[#262626] dark:hover:text-foreground transition">
                Privacy Policy
              </Link>
              <Link href="/terms" className="hover:text-[#262626] dark:hover:text-foreground transition">
                Terms of Service
              </Link>
              <Link href="/login" className="hover:text-[#262626] dark:hover:text-foreground transition inline-flex items-center gap-1">
                <span>Student Login</span>
                <ExternalLink size={11} className="opacity-70" />
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
