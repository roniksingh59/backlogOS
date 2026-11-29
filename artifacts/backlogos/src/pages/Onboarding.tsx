import { useState, useEffect, useMemo } from 'react';
import { useLocation } from 'wouter';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  BookOpen,
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Layers,
  User,
  School,
  Compass,
  Target,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { type GradeLevel, type StreamId, type CurriculumChapter } from '@/lib/curriculum/types';
import { getAvailableSubjectsForGrade, getChaptersForSubject } from '@/lib/curriculum/registry';
import { computeBacklogEstimates, type BacklogChapterInput } from '@/lib/backlog-estimator';
import { savePlan, mergeBacklogItems, readPlan } from '@/lib/storage';
import { makePlan } from '@/lib/backlog-data';
import { getISTGreeting } from '@/lib/ist-time';
import {
  saveStudentProfileDirect,
  saveStudyPlanDirect,
  saveAllBacklogItemsDirect,
} from '@/lib/supabase-service';

interface OnboardingDraft {
  step: number;
  planName: string;
  fullName: string;
  preferredName: string;
  grade: GradeLevel;
  schoolName: string;
  stream: StreamId;
  additionalSubjects: string[];
  backlogChapters: Record<
    string,
    { difficulty: 'easy' | 'medium' | 'hard'; status: 'untouched' | 'partially_completed' | 'needs_revision' }
  >;
  dailyHours: number;
  targetExamDate: string;
  planDurationDays: number;
}

const LOCAL_DRAFT_KEY = 'backlogos_onboarding_draft_v2';

const DEFAULT_DRAFT: OnboardingDraft = {
  step: 1,
  planName: '',
  fullName: '',
  preferredName: '',
  grade: '11',
  schoolName: '',
  stream: 'pcm',
  additionalSubjects: ['cbse-11-english', 'cbse-11-pe'],
  backlogChapters: {},
  dailyHours: 2.5,
  targetExamDate: '',
  planDurationDays: 7,
};

const DAILY_HOURS_PRESETS = [
  { value: 1.5, label: '1.5h / day', tag: 'Light Pace', desc: 'Balanced with heavy school days' },
  { value: 2.5, label: '2.5h / day', tag: 'Recommended', desc: 'Steady daily backlog clearance' },
  { value: 4.0, label: '4.0h / day', tag: 'Accelerated', desc: 'Fast catch-up before tests' },
  { value: 6.0, label: '6.0h / day', tag: 'Exam Sprint', desc: 'Intensive pre-board recovery' },
];

export function Onboarding() {
  const [, setLocation] = useLocation();
  const { user, activePlan, updateStudentProfile, refreshPlans } = useAuth();

  // If student already has a plan and is not in explicit reset/new-plan mode, go to dashboard
  useEffect(() => {
    const isExplicitReset = typeof window !== 'undefined' && window.location.search.includes('reset=true');
    const hasExistingPlan = Boolean(activePlan || readPlan(user?.uid));
    if (!isExplicitReset && user && user.onboardingCompleted && hasExistingPlan) {
      setLocation('/home');
    }
  }, [user, activePlan, setLocation]);

  const [draft, setDraft] = useState<OnboardingDraft>(() => {
    const isExplicitReset =
      typeof window !== 'undefined' && window.location.search.includes('reset=true');
    if (isExplicitReset) {
      return {
        ...DEFAULT_DRAFT,
        step: user?.displayName ? 3 : 1,
        fullName: user?.displayName || '',
        preferredName: user?.preferredName || '',
        schoolName: user?.schoolName || '',
        grade: (user?.grade as GradeLevel) || '11',
        stream: (user?.stream as StreamId) || 'pcm',
      };
    }
    try {
      const local = localStorage.getItem(LOCAL_DRAFT_KEY);
      if (local) {
        return { ...DEFAULT_DRAFT, ...JSON.parse(local) };
      }
    } catch {}
    return {
      ...DEFAULT_DRAFT,
      fullName: user?.displayName || '',
      preferredName: user?.preferredName || '',
      grade: (user?.grade as GradeLevel) || '11',
      stream: (user?.stream as StreamId) || 'pcm',
    };
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeSubjectTab, setActiveSubjectTab] = useState<string>('all');

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify(draft));
    } catch {}
  }, [draft]);

  const availableSubjects = useMemo(() => {
    return getAvailableSubjectsForGrade(draft.grade);
  }, [draft.grade]);

  const enrolledSubjectIds = useMemo(() => {
    const streamSubs: Record<StreamId, string[]> = {
      pcm: [`cbse-${draft.grade}-physics`, `cbse-${draft.grade}-chemistry`, `cbse-${draft.grade}-mathematics`],
      pcb: [`cbse-${draft.grade}-physics`, `cbse-${draft.grade}-chemistry`, `cbse-${draft.grade}-biology`],
      pcmb: [
        `cbse-${draft.grade}-physics`,
        `cbse-${draft.grade}-chemistry`,
        `cbse-${draft.grade}-mathematics`,
        `cbse-${draft.grade}-biology`,
      ],
    };

    const core = streamSubs[draft.stream] || streamSubs.pcm;
    return Array.from(new Set([...core, ...draft.additionalSubjects]));
  }, [draft.stream, draft.grade, draft.additionalSubjects]);

  const enrolledChaptersBySubject = useMemo(() => {
    const map: Record<string, { subjectName: string; chapters: CurriculumChapter[] }> = {};
    enrolledSubjectIds.forEach((sId) => {
      const subjectObj = availableSubjects.find((s) => s.id === sId);
      if (subjectObj) {
        map[sId] = {
          subjectName: subjectObj.name,
          chapters: getChaptersForSubject(sId),
        };
      }
    });
    return map;
  }, [enrolledSubjectIds, availableSubjects]);

  const enrolledChapterMap = useMemo(() => {
    const map = new Map<string, CurriculumChapter>();
    for (const group of Object.values(enrolledChaptersBySubject)) {
      for (const ch of group.chapters) {
        map.set(ch.id, ch);
      }
    }
    return map;
  }, [enrolledChaptersBySubject]);

  const backlogEstimate = useMemo(() => {
    const chapterInputs: BacklogChapterInput[] = [];

    Object.entries(draft.backlogChapters).forEach(([chapterId, info]) => {
      const found = enrolledChapterMap.get(chapterId);
      if (!found) return;

      chapterInputs.push({
        id: chapterId,
        title: found.title || chapterId,
        subject: found.subjectName || 'Science',
        estimatedHours: found.defaultEstimatedHours || 5,
        difficulty: info.difficulty,
        status: info.status,
      });
    });

    return computeBacklogEstimates(chapterInputs, {
      dailyTargetHours: draft.dailyHours,
      targetExamDate: draft.targetExamDate,
    });
  }, [draft.backlogChapters, enrolledChapterMap, draft.dailyHours, draft.targetExamDate]);

  const goToNextStep = () => {
    setErrorMsg('');
    if (draft.step === 1 && !draft.fullName.trim()) {
      setErrorMsg('Please enter your full name to continue.');
      return;
    }
    setDraft((prev) => ({ ...prev, step: Math.min(6, prev.step + 1) }));
  };

  const goToPrevStep = () => {
    setErrorMsg('');
    setDraft((prev) => ({ ...prev, step: Math.max(1, prev.step - 1) }));
  };

  const toggleBacklogChapter = (chapterId: string) => {
    setDraft((prev) => {
      const current = { ...prev.backlogChapters };
      if (current[chapterId]) {
        delete current[chapterId];
      } else {
        current[chapterId] = { difficulty: 'medium', status: 'untouched' };
      }
      return { ...prev, backlogChapters: current };
    });
  };

  const updateChapterDetails = (
    chapterId: string,
    updates: Partial<{
      difficulty: 'easy' | 'medium' | 'hard';
      status: 'untouched' | 'partially_completed' | 'needs_revision';
    }>
  ) => {
    setDraft((prev) => {
      const existing = prev.backlogChapters[chapterId] || { difficulty: 'medium', status: 'untouched' };
      return {
        ...prev,
        backlogChapters: {
          ...prev.backlogChapters,
          [chapterId]: { ...existing, ...updates },
        },
      };
    });
  };

  const toggleAdditionalSubject = (subjectId: string) => {
    setDraft((prev) => {
      const current = prev.additionalSubjects || [];
      const exists = current.includes(subjectId);
      return {
        ...prev,
        additionalSubjects: exists ? current.filter((id) => id !== subjectId) : [...current, subjectId],
      };
    });
  };

  const handleFinalSubmit = async () => {
    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const selectedChapterIds = Object.keys(draft.backlogChapters).filter((id) =>
        enrolledChapterMap.has(id)
      );
      const fallbackChapterIds = selectedChapterIds.length > 0 ? selectedChapterIds : ['phy-units', 'phy-vectors'];

      const enrolledSubjectNames = enrolledSubjectIds
        .map((sId) => availableSubjects.find((s) => s.id === sId)?.name)
        .filter(Boolean) as string[];

      const selectedChapterSubjects: string[] = [];
      for (const chId of selectedChapterIds) {
        let meta: CurriculumChapter | undefined;
        for (const group of Object.values(enrolledChaptersBySubject)) {
          meta = group.chapters.find((c) => c.id === chId);
          if (meta) break;
        }
        if (meta?.subjectName && !selectedChapterSubjects.includes(meta.subjectName)) {
          selectedChapterSubjects.push(meta.subjectName);
        }
      }
      const planSubjects =
        selectedChapterSubjects.length > 0
          ? selectedChapterSubjects
          : enrolledSubjectNames.length > 0
          ? enrolledSubjectNames
          : ['Physics', 'Chemistry', 'Mathematics'];
      const subjectNames = enrolledSubjectNames;

      const generatedPlan = makePlan({
        name: draft.planName.trim() || undefined,
        board: 'CBSE',
        subjects: planSubjects as any,
        chapterIds: fallbackChapterIds,
        minutesPerDay: Math.round(draft.dailyHours * 60),
        goal: 'Complete CBSE Backlog Recovery',
        priority: 'backlog recovery',
        confidence: 'mixed',
        examDate: draft.targetExamDate || '',
        planDuration: draft.planDurationDays as any,
      });

      const backlogItemList = selectedChapterIds.map((chId) => {
        let meta: CurriculumChapter | undefined;
        for (const group of Object.values(enrolledChaptersBySubject)) {
          meta = group.chapters.find((c) => c.id === chId);
          if (meta) break;
        }
        const info = draft.backlogChapters[chId];
        return {
          id: `item-${chId}`,
          chapterId: chId,
          subject: meta?.subjectName || 'Science',
          topic: meta?.title || chId,
          estimatedHours: meta?.defaultEstimatedHours || 5,
          hoursSpent: 0,
          difficulty: info?.difficulty || 'medium',
          status: (info?.status === 'partially_completed'
            ? 'in_progress'
            : info?.status === 'needs_revision'
            ? 'review'
            : 'not_started') as any,
          confidence: 'medium' as any,
          examRelevance: (meta?.examWeightage || 'high') as any,
          prerequisites: meta?.prerequisites || [],
          createdAt: new Date().toISOString(),
        };
      });

      if (user?.uid && !user.isGuest) {
        const [profRes, planRes, backlogRes] = await Promise.all([
          saveStudentProfileDirect(
            {
              board: 'CBSE',
              grade: draft.grade,
              stream: draft.stream,
              subjects: subjectNames.length > 0 ? subjectNames : ['Physics', 'Chemistry', 'Mathematics'],
              selected_chapter_ids: fallbackChapterIds,
              goal: 'Complete CBSE Backlog Recovery',
              priority: 'backlog recovery',
              confidence: 'mixed',
              exam_date: draft.targetExamDate,
              minutes_per_day: Math.round(draft.dailyHours * 60),
            },
            user.uid
          ),
          saveStudyPlanDirect(generatedPlan, user.uid),
          saveAllBacklogItemsDirect(backlogItemList, user.uid),
        ]);

        if (!planRes.success && !planRes.offline) {
          setErrorMsg(planRes.error || 'Could not save your study plan to Supabase cloud. Please retry.');
          return;
        }
        if (!profRes.success) {
          setErrorMsg(profRes.error || 'Could not save your student profile to Supabase cloud. Please retry.');
          return;
        }
        if (!backlogRes.success) {
          console.warn('[Onboarding] backlog_items sync warning:', backlogRes.error);
        }

        if (planRes.offline) {
          savePlan(generatedPlan, user.uid);
        }
        mergeBacklogItems(backlogItemList, user.uid);
      } else {
        savePlan(generatedPlan, user?.uid);
        mergeBacklogItems(backlogItemList, user?.uid);
      }

      await refreshPlans().catch((err) => console.warn('[Onboarding] refreshPlans warning:', err));

      try {
        localStorage.removeItem(LOCAL_DRAFT_KEY);
      } catch {}

      await updateStudentProfile({
        displayName: draft.fullName,
        preferredName: draft.preferredName || draft.fullName.split(' ')[0],
        schoolName: draft.schoolName,
        grade: draft.grade,
        board: 'CBSE',
        academicSession: '2026-27',
        stream: draft.stream,
        additionalSubjects: draft.additionalSubjects,
        subjects: subjectNames.length > 0 ? subjectNames : undefined,
        onboardingCompleted: true,
        learningPreferences: {
          ...(user?.learningPreferences || {}),
          dailyTargetHours: draft.dailyHours,
        },
      });

      setLocation('/home');
    } catch (err: any) {
      console.error('Failed to complete onboarding:', err);
      setErrorMsg(err?.message || 'Something went wrong saving your study setup. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const stepsList = [
    { number: 1, title: 'About You', icon: User },
    { number: 2, title: 'Class', icon: School },
    { number: 3, title: 'Stream', icon: Compass },
    { number: 4, title: 'Subjects', icon: Layers },
    { number: 5, title: 'Chapters', icon: BookOpen },
    { number: 6, title: 'Launch', icon: CheckCircle2 },
  ];

  const progressPercent = Math.round((draft.step / 6) * 100);
  const firstNamePreview =
    (draft.preferredName || draft.fullName.split(' ')[0] || 'Student').trim();

  const subjectEntries = Object.entries(enrolledChaptersBySubject);
  const visibleSubjectEntries =
    activeSubjectTab === 'all'
      ? subjectEntries
      : subjectEntries.filter(([id]) => id === activeSubjectTab);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-background py-4 sm:py-10 px-3 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-4 sm:space-y-6">
        {/* Uxcel-Style Guided Progress Header */}
        <div className="space-y-2.5 sm:space-y-4">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>CBSE 2026–27 Study Setup</span>
            <span className="font-mono tabular-nums font-semibold text-foreground">
              Step {draft.step} of 6
            </span>
          </div>

          {/* Continuous Progress Bar */}
          <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-primary progress-bar-smooth"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Step Breadcrumb Pills-Free Row */}
          <div className="grid grid-cols-6 gap-1.5 sm:gap-2 pt-0.5 sm:pt-1">
            {stepsList.map((s) => {
              const Icon = s.icon;
              const isPast = draft.step > s.number;
              const isCurrent = draft.step === s.number;
              const canJump = s.number < draft.step;
              return (
                <button
                  key={s.number}
                  type="button"
                  disabled={!canJump}
                  onClick={() => canJump && setDraft((prev) => ({ ...prev, step: s.number }))}
                  className={`flex flex-col items-center text-center group transition ${
                    canJump ? 'cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <div
                    className={`flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl text-xs transition-all ${
                      isPast
                        ? 'bg-emerald-500 text-white shadow-xs group-hover:scale-105'
                        : isCurrent
                        ? 'bg-primary text-primary-foreground font-bold shadow-xs ring-4 ring-primary/15'
                        : 'border border-border bg-card text-muted-foreground'
                    }`}
                  >
                    {isPast ? <Check size={15} /> : <Icon size={15} />}
                  </div>
                  <span
                    className={`mt-1.5 hidden text-[11px] sm:inline font-medium ${
                      isCurrent ? 'text-foreground font-bold' : 'text-muted-foreground'
                    }`}
                  >
                    {s.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="flex items-center gap-2.5 rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-xs font-medium text-destructive">
            <AlertTriangle size={15} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* STEP 1: Personal Info */}
        {draft.step === 1 && (
          <div className="uxcel-card p-4 sm:p-8 space-y-4 sm:space-y-6 animate-page-enter">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-primary">Step 1 · Personalize your space</p>
              <h1 className="font-display text-[clamp(1.25rem,5.5vw,1.875rem)] sm:text-3xl font-extrabold tracking-tight text-foreground leading-tight">
                What should we call you?
              </h1>
              <p className="text-sm text-muted-foreground">
                We&apos;ll tailor your daily study hub, chapter tracker, and progress milestones around your profile.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">
                  Full Name <span className="text-destructive">*</span>
                </label>
                <input
                  type="text"
                  value={draft.fullName}
                  onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
                  placeholder="e.g. Arun Sharma"
                  className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground focus:outline-hidden focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">
                  Nickname / First Name <span className="text-muted-foreground font-normal">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={draft.preferredName}
                  onChange={(e) => setDraft({ ...draft, preferredName: e.target.value })}
                  placeholder="e.g. Arun"
                  className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground focus:outline-hidden focus:border-primary"
                />
              </div>

              <div className="rounded-xl border border-border bg-muted/35 px-4 py-3 flex items-center justify-between gap-3 text-xs">
                <span className="text-muted-foreground">Dashboard greeting preview</span>
                <span className="font-semibold text-foreground">
                  {getISTGreeting()}, {firstNamePreview}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: School & Class Info */}
        {draft.step === 2 && (
          <div className="uxcel-card p-4 sm:p-8 space-y-4 sm:space-y-6 animate-page-enter">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-primary">Step 2 · Academic level</p>
              <h1 className="font-display text-[clamp(1.25rem,5.5vw,1.875rem)] sm:text-3xl font-extrabold tracking-tight text-foreground leading-tight">
                Which class are you preparing for?
              </h1>
              <p className="text-sm text-muted-foreground">
                Chapters, NCERT subtopics, and board weightage adapt automatically to your CBSE class.
              </p>
            </div>

            <div className="space-y-5">
              <div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {(['11', '12'] as const).map((grade) => {
                    const active = draft.grade === grade;
                    return (
                      <button
                        key={grade}
                        type="button"
                        onClick={() => setDraft({ ...draft, grade })}
                        className={`uxcel-choice p-5 text-left cursor-pointer flex items-start justify-between gap-3 ${
                          active ? 'uxcel-choice-active' : ''
                        }`}
                      >
                        <div>
                          <div className="font-display text-xl font-extrabold text-foreground">
                            Class {grade}
                          </div>
                          <div className="text-xs text-muted-foreground mt-1">
                            {grade === '11'
                              ? 'Foundation Year · CBSE 2026–27'
                              : 'Board Exam Year · CBSE 2026–27'}
                          </div>
                        </div>
                        <div
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition ${
                            active
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-border bg-background'
                          }`}
                        >
                          {active && <Check size={13} />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 px-4 py-3 text-xs flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  Central Board of Secondary Education (CBSE)
                </span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  2026–27 Syllabus
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">
                  School Name <span className="text-muted-foreground font-normal">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={draft.schoolName}
                  onChange={(e) => setDraft({ ...draft, schoolName: e.target.value })}
                  placeholder="e.g. Delhi Public School, R.K. Puram"
                  className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground focus:outline-hidden focus:border-primary"
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: Stream Selection */}
        {draft.step === 3 && (
          <div className="uxcel-card p-4 sm:p-8 space-y-4 sm:space-y-6 animate-page-enter">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-primary">Step 3 · Core track</p>
              <h1 className="font-display text-[clamp(1.25rem,5.5vw,1.875rem)] sm:text-3xl font-extrabold tracking-tight text-foreground leading-tight">
                Select your science stream
              </h1>
              <p className="text-sm text-muted-foreground">
                Pick the subject track you want included in your recovery roadmap.
              </p>
            </div>

            <div className="grid gap-3.5">
              {[
                {
                  id: 'pcm' as StreamId,
                  title: 'Science · PCM',
                  subtitle: 'Physics · Chemistry · Mathematics',
                  note: 'Built for Engineering, Architecture, Research, and JEE prep.',
                },
                {
                  id: 'pcb' as StreamId,
                  title: 'Science · PCB',
                  subtitle: 'Physics · Chemistry · Biology',
                  note: 'Built for Medicine, Life Sciences, and NEET prep.',
                },
                {
                  id: 'pcmb' as StreamId,
                  title: 'Science · PCMB',
                  subtitle: 'Physics · Chemistry · Mathematics · Biology',
                  note: 'Complete 4-subject core track covering both pathways.',
                },
              ].map((s) => {
                const active = draft.stream === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setDraft({ ...draft, stream: s.id })}
                    className={`uxcel-choice p-5 text-left cursor-pointer w-full ${
                      active ? 'uxcel-choice-active' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="font-display text-lg font-extrabold text-foreground">
                          {s.title}
                        </div>
                        <div className="text-xs font-semibold text-primary">{s.subtitle}</div>
                        <p className="text-xs text-muted-foreground pt-1">{s.note}</p>
                      </div>
                      <div
                        className={`mt-0.5 h-6 w-6 shrink-0 rounded-full border flex items-center justify-center transition ${
                          active
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-background'
                        }`}
                      >
                        {active && <Check size={13} />}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 4: Additional Subjects */}
        {draft.step === 4 && (
          <div className="uxcel-card p-4 sm:p-8 space-y-4 sm:space-y-6 animate-page-enter">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-primary">Step 4 · Electives &amp; Languages</p>
              <h1 className="font-display text-[clamp(1.25rem,5.5vw,1.875rem)] sm:text-3xl font-extrabold tracking-tight text-foreground leading-tight">
                Add your Class {draft.grade} electives
              </h1>
              <p className="text-sm text-muted-foreground">
                Include your language or 5th/6th subject so nothing gets missed before exams.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { id: `cbse-${draft.grade}-english`, name: 'English Core (301)', tag: 'Compulsory Language' },
                { id: `cbse-${draft.grade}-cs`, name: 'Computer Science (083)', tag: 'Python & SQL' },
                { id: `cbse-${draft.grade}-pe`, name: 'Physical Education (048)', tag: 'Scoring Elective' },
                { id: `cbse-${draft.grade}-hindi`, name: 'Hindi Core (302)', tag: 'Language Elective' },
                { id: `cbse-${draft.grade}-bengali`, name: 'Bengali Core (105)', tag: 'Language Elective' },
              ].map((item) => {
                const isSelected = draft.additionalSubjects.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleAdditionalSubject(item.id)}
                    className={`uxcel-choice p-4 text-left cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected ? 'uxcel-choice-active' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-foreground truncate">{item.name}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{item.tag}</div>
                    </div>
                    <div
                      className={`h-5 w-5 shrink-0 rounded-md border flex items-center justify-center transition ${
                        isSelected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background'
                      }`}
                    >
                      {isSelected && <Check size={12} />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 5: Backlog Selection */}
        {draft.step === 5 && (
          <div className="uxcel-card p-4 sm:p-8 space-y-4 sm:space-y-6 animate-page-enter">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-primary">Step 5 · Pick pending chapters</p>
                <h1 className="font-display text-[clamp(1.25rem,5.5vw,1.875rem)] sm:text-3xl font-extrabold tracking-tight text-foreground leading-tight">
                  Build your chapter queue
                </h1>
                <p className="text-sm text-muted-foreground">
                  Select every chapter you want to catch up on and choose your daily study rhythm.
                </p>
              </div>

              <div className="rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-left sm:text-right shrink-0">
                <div className="text-[11px] font-semibold text-primary">Selected Backlog</div>
                <div className="font-mono tabular-nums text-xl font-extrabold text-foreground mt-0.5">
                  {backlogEstimate.totalChapters}{' '}
                  <span className="text-xs font-medium text-muted-foreground">
                    {backlogEstimate.totalChapters === 1 ? 'chapter' : 'chapters'}
                  </span>
                </div>
              </div>
            </div>

            {/* Tactile Daily Study Target Cards */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground flex items-center gap-1.5">
                  <Clock size={14} className="text-primary" />
                  Daily Study Commitment
                </span>
                <span className="text-muted-foreground">Adjust anytime from Dashboard</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {DAILY_HOURS_PRESETS.map((preset) => {
                  const active = draft.dailyHours === preset.value;
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setDraft({ ...draft, dailyHours: preset.value })}
                      className={`uxcel-choice p-3 text-left cursor-pointer ${
                        active ? 'uxcel-choice-active' : ''
                      }`}
                    >
                      <div className="font-mono tabular-nums text-sm font-extrabold text-foreground">
                        {preset.label}
                      </div>
                      <div className="text-[11px] font-semibold text-primary mt-0.5">{preset.tag}</div>
                      <div className="text-[11px] text-muted-foreground mt-1 leading-snug">
                        {preset.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Horizon & Target Exam Row */}
            <div className="grid sm:grid-cols-2 gap-4 rounded-xl border border-border bg-muted/25 p-4 text-xs">
              <div>
                <label className="block font-semibold text-foreground mb-2">
                  Recovery Sprint Length
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {[7, 14, 21, 30].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDraft({ ...draft, planDurationDays: d })}
                      className={`rounded-lg py-2 font-mono tabular-nums font-bold transition cursor-pointer ${
                        draft.planDurationDays === d
                          ? 'bg-primary text-primary-foreground shadow-xs'
                          : 'border border-border bg-card text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {d}D
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-foreground mb-2">
                  Target Exam Date <span className="text-muted-foreground font-normal">(Optional)</span>
                </label>
                <input
                  type="date"
                  value={draft.targetExamDate}
                  onChange={(e) => setDraft({ ...draft, targetExamDate: e.target.value })}
                  className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground"
                />
              </div>
            </div>

            {/* Subject Filter Tabs */}
            {subjectEntries.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setActiveSubjectTab('all')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                    activeSubjectTab === 'all'
                      ? 'bg-foreground text-background'
                      : 'bg-muted/60 text-muted-foreground hover:text-foreground'
                  }`}
                >
                  All Subjects
                </button>
                {subjectEntries.map(([subjectId, group]) => {
                  const selectedInSub = group.chapters.filter((c) => Boolean(draft.backlogChapters[c.id])).length;
                  return (
                    <button
                      key={subjectId}
                      type="button"
                      onClick={() => setActiveSubjectTab(subjectId)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                        activeSubjectTab === subjectId
                          ? 'bg-foreground text-background'
                          : 'bg-muted/60 text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {group.subjectName}
                      {selectedInSub > 0 ? ` (${selectedInSub})` : ''}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Chapter Checklist grouped by enrolled subject */}
            <div className="space-y-5">
              {visibleSubjectEntries.map(([subjectId, group]) => {
                const selectedInGroup = group.chapters.filter((c) => Boolean(draft.backlogChapters[c.id])).length;
                return (
                  <div key={subjectId} className="rounded-xl border border-border overflow-hidden bg-background">
                    <div className="bg-muted/40 px-4 py-3 border-b border-border flex items-center justify-between">
                      <span className="font-bold text-sm text-foreground">{group.subjectName}</span>
                      <span className="text-xs font-medium text-muted-foreground tabular-nums">
                        {selectedInGroup} selected · {group.chapters.length} chapters
                      </span>
                    </div>

                    <div className="divide-y divide-border">
                      {group.chapters.map((ch) => {
                        const isSelected = Boolean(draft.backlogChapters[ch.id]);
                        const info = draft.backlogChapters[ch.id];

                        return (
                          <div
                            key={ch.id}
                            className={`p-3 sm:p-3.5 transition-colors ${isSelected ? 'bg-primary/[0.04]' : 'hover:bg-muted/25'}`}
                          >
                            <div className="flex items-start justify-between gap-2.5 sm:gap-3">
                              <label className="flex items-start gap-2.5 sm:gap-3 cursor-pointer flex-1 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => toggleBacklogChapter(ch.id)}
                                  className="mt-0.5 h-4 w-4 rounded border-border accent-primary cursor-pointer shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="text-xs sm:text-sm font-semibold text-foreground break-words">
                                    Ch {ch.chapterNumber}: {ch.title}
                                  </div>
                                  <div className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                                    {ch.description}
                                  </div>
                                </div>
                              </label>

                              <span className="text-[11px] font-medium text-muted-foreground whitespace-nowrap shrink-0">
                                {ch.topics?.length ? `${ch.topics.length} topics` : ch.examWeightage}
                              </span>
                            </div>

                            {/* Segmented inline controls when selected */}
                            {isSelected && (
                              <div className="mt-2.5 sm:mt-3 sm:ml-7 flex flex-wrap items-center gap-2.5 sm:gap-4 pt-2 border-t border-border/60 text-[11px]">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-medium text-muted-foreground">Difficulty:</span>
                                  <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
                                    {(['easy', 'medium', 'hard'] as const).map((diff) => (
                                      <button
                                        key={diff}
                                        type="button"
                                        onClick={() => updateChapterDetails(ch.id, { difficulty: diff })}
                                        className={`px-2 py-0.5 rounded-md capitalize font-semibold transition cursor-pointer ${
                                          (info?.difficulty || 'medium') === diff
                                            ? 'bg-primary text-primary-foreground'
                                            : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                      >
                                        {diff}
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5">
                                  <span className="font-medium text-muted-foreground">Status:</span>
                                  <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
                                    {[
                                      { id: 'untouched', label: 'Untouched' },
                                      { id: 'partially_completed', label: 'Partial' },
                                      { id: 'needs_revision', label: 'Revise' },
                                    ].map((st) => (
                                      <button
                                        key={st.id}
                                        type="button"
                                        onClick={() => updateChapterDetails(ch.id, { status: st.id as any })}
                                        className={`px-2 py-0.5 rounded-md font-semibold transition cursor-pointer ${
                                          (info?.status || 'untouched') === st.id
                                            ? 'bg-foreground text-background'
                                            : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                      >
                                        {st.label}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 6: Review & Confirmation */}
        {draft.step === 6 && (
          <div className="uxcel-card p-4 sm:p-8 space-y-4 sm:space-y-6 animate-page-enter">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-primary">Step 6 · Ready to launch</p>
              <h1 className="font-display text-[clamp(1.25rem,5.5vw,1.875rem)] sm:text-3xl font-extrabold tracking-tight text-foreground leading-tight">
                Review your personalized study track
              </h1>
              <p className="text-sm text-muted-foreground">
                Give your plan a name (optional) and confirm your setup to open your Dashboard.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-muted/25 p-4 sm:p-5 space-y-4">
              <div>
                <label className="text-xs font-semibold text-foreground block mb-1.5">
                  Plan Name <span className="text-muted-foreground font-normal">(Saved in My Plans)</span>
                </label>
                <input
                  type="text"
                  value={draft.planName}
                  onChange={(e) => setDraft((prev) => ({ ...prev, planName: e.target.value }))}
                  placeholder={`e.g. Pre-Board Sprint · ${draft.planDurationDays}-Day Plan`}
                  className="w-full h-10 rounded-xl border border-border bg-card px-3.5 text-sm font-medium text-foreground focus:outline-hidden focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1 text-xs">
                <div>
                  <span className="text-muted-foreground block">Student</span>
                  <div className="font-bold text-sm text-foreground mt-0.5">{draft.fullName}</div>
                </div>
                <div>
                  <span className="text-muted-foreground block">Class &amp; Stream</span>
                  <div className="font-bold text-sm text-foreground mt-0.5">
                    Class {draft.grade} · {draft.stream.toUpperCase()}
                  </div>
                </div>
                <div>
                  <span className="text-muted-foreground block">Session</span>
                  <div className="font-bold text-sm text-foreground mt-0.5">CBSE 2026–27</div>
                </div>
              </div>
            </div>

            {/* Uxcel-Style Track Overview */}
            <div className="rounded-2xl border border-primary/25 bg-primary/[0.04] p-3.5 sm:p-5 space-y-3.5 sm:space-y-5">
              <div className="flex items-center justify-between border-b border-primary/15 pb-2.5 sm:pb-3">
                <span className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Target size={16} className="text-primary" />
                  Recovery Track Overview
                </span>
                <span className="text-xs font-bold text-primary">
                  {draft.planDurationDays}-Day Route
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                <div className="rounded-xl border border-border bg-card p-2.5 sm:p-3.5">
                  <div className="text-[11px] sm:text-xs text-muted-foreground">Chapters</div>
                  <div className="text-lg sm:text-2xl font-extrabold font-mono tabular-nums text-foreground mt-0.5 sm:mt-1">
                    {backlogEstimate.totalChapters}
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-2.5 sm:p-3.5">
                  <div className="text-[11px] sm:text-xs text-muted-foreground">Sprint Horizon</div>
                  <div className="text-lg sm:text-2xl font-extrabold font-mono tabular-nums text-foreground mt-0.5 sm:mt-1">
                    {draft.planDurationDays}d
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-2.5 sm:p-3.5">
                  <div className="text-[11px] sm:text-xs text-muted-foreground">Daily Pace</div>
                  <div className="text-lg sm:text-2xl font-extrabold font-mono tabular-nums text-primary mt-0.5 sm:mt-1">
                    {draft.dailyHours}h
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-2.5 sm:p-3.5">
                  <div className="text-[11px] sm:text-xs text-muted-foreground">Target Exam</div>
                  <div className="text-xs sm:text-sm font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 sm:mt-2 truncate">
                    {draft.targetExamDate || 'CBSE 2027'}
                  </div>
                </div>
              </div>

              {backlogEstimate.subjectWiseBreakdown.length > 0 && (
                <div className="space-y-2.5 pt-1">
                  <div className="text-xs font-bold text-foreground">Subject Breakdown</div>
                  <div className="space-y-2">
                    {backlogEstimate.subjectWiseBreakdown.map((item) => (
                      <div key={item.subject} className="text-xs">
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-semibold text-foreground">{item.subject}</span>
                          <span className="font-mono tabular-nums text-muted-foreground">
                            {item.chaptersCount} {item.chaptersCount === 1 ? 'chapter' : 'chapters'}
                          </span>
                        </div>
                        <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{
                              width: `${
                                backlogEstimate.totalChapters > 0
                                  ? (item.chaptersCount / backlogEstimate.totalChapters) * 100
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-between uxcel-card p-3 sm:p-4">
          {draft.step > 1 ? (
            <button
              type="button"
              onClick={goToPrevStep}
              disabled={isSubmitting}
              className="rounded-xl border border-border bg-background hover:bg-muted px-4 py-2.5 text-xs font-semibold text-foreground flex items-center gap-1.5 transition cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>Back</span>
            </button>
          ) : (
            <div />
          )}

          {draft.step < 6 ? (
            <button
              type="button"
              onClick={goToNextStep}
              className="rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground px-6 py-2.5 text-xs font-bold uxcel-cta flex items-center gap-1.5 transition cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight size={14} />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinalSubmit}
              disabled={isSubmitting}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-2.5 text-xs font-bold flex items-center gap-2 transition shadow-xs disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Building Study Plan...</span>
                </>
              ) : (
                <>
                  <Sparkles size={14} />
                  <span>Confirm &amp; Launch Dashboard</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
