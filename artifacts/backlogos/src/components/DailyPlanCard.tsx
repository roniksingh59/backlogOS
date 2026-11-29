import { useState, useMemo } from 'react';
import {
  Clock,
  Play,
  RotateCcw,
  CheckCircle2,
  Circle,
  AlertTriangle,
  SlidersHorizontal,
  ChevronDown,
  ChevronRight,
  BookOpen,
  Calendar,
  Download,
  ExternalLink,
} from 'lucide-react';
import { chapters, type Subject } from '@/lib/backlog-data';
import { type BacklogItem } from '@/lib/backlog-items';
import {
  type SmartDailyPlan,
  type DailyPlanSlot,
  generateSmartDailyPlan,
} from '@/lib/smart-planner';
import { Link } from 'wouter';
import { TaskAttachedResources } from '@/components/resources/TaskAttachedResources';
import { YouTubePlayerModal } from '@/components/resources/YouTubePlayerModal';
import { ChapterResourceBrowserModal } from '@/components/resources/ChapterResourceBrowserModal';
import { MindMapModal } from '@/components/resources/MindMapModal';
import { UniversalResourceModal } from '@/components/resources/UniversalResourceModal';
import { type EducationalResource, type YouTubeResource } from '@/lib/resources/types';
import { downloadDailyPlanIcs, generateGoogleCalendarUrl } from '@/lib/calendar-sync';
import { useToast } from '@/hooks/use-toast';

function getSubjectTone(subject: string): string {
  const s = (subject || '').toLowerCase();
  if (s.includes('phys')) return 'text-sky-600 dark:text-sky-400';
  if (s.includes('chem')) return 'text-emerald-600 dark:text-emerald-400';
  if (s.includes('math')) return 'text-indigo-600 dark:text-indigo-400';
  if (s.includes('bio')) return 'text-teal-600 dark:text-teal-400';
  return 'text-amber-600 dark:text-amber-400';
}

interface DailyPlanCardProps {
  plan: SmartDailyPlan | null;
  backlogItems: BacklogItem[];
  dueRevisionChapters?: { chapterId: string; title: string; subject: Subject }[];
  examDateStr?: string;
  onGeneratePlan: (newPlan: SmartDailyPlan) => void;
  onToggleSlotComplete?: (slotId: string) => void;
  onStartFocusSlot?: (chapterId: string, durationMinutes: number) => void;
}

export function DailyPlanCard({
  plan,
  backlogItems,
  dueRevisionChapters = [],
  examDateStr,
  onGeneratePlan,
  onToggleSlotComplete,
  onStartFocusSlot,
}: DailyPlanCardProps) {
  // Dynamically compute subjects present in backlog or standard catalog
  const availableBacklogSubjects = useMemo(() => {
    const defaults = ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'English', 'Computer Science', 'Physical Education', 'Economics'];
    const fromBacklog = backlogItems.map((b) => b.subject);
    const set = new Set([...defaults, ...fromBacklog]);
    return Array.from(set);
  }, [backlogItems]);

  const [availableHours, setAvailableHours] = useState<number>(
    plan?.availableHours ?? 4
  );
  const [sessionLength, setSessionLength] = useState<number>(60);
  const [selectedSubjects, setSelectedSubjects] = useState<Subject[]>(() => {
    if (backlogItems.length > 0) {
      const distinct = Array.from(new Set(backlogItems.map((b) => b.subject)));
      return distinct.length > 0 ? distinct : ['Physics', 'Chemistry', 'Mathematics'];
    }
    return ['Physics', 'Chemistry', 'Mathematics'];
  });
  const [showConfig, setShowConfig] = useState(false);

  // Resource Modals State
  const [activeMindMapResource, setActiveMindMapResource] = useState<EducationalResource | null>(null);
  const [activeUniversalResource, setActiveUniversalResource] = useState<EducationalResource | null>(null);
  const [activeVideoResource, setActiveVideoResource] = useState<YouTubeResource | null>(null);
  const [moreResourcesTarget, setMoreResourcesTarget] = useState<{
    chapterId: string;
    chapterTitle: string;
    subject: string;
  } | null>(null);

  const handleOpenResource = (res: EducationalResource) => {
    if (res.resourceType === 'mindmap') {
      setActiveMindMapResource(res);
    } else {
      setActiveUniversalResource(res);
    }
  };

  // Toggle subject selection
  const toggleSubject = (sub: Subject) => {
    if (selectedSubjects.includes(sub)) {
      if (selectedSubjects.length > 1) {
        setSelectedSubjects(selectedSubjects.filter((s) => s !== sub));
      }
    } else {
      setSelectedSubjects([...selectedSubjects, sub]);
    }
  };

  const handleRegenerate = () => {
    const newPlan = generateSmartDailyPlan(
      backlogItems,
      {
        availableHoursToday: availableHours,
        preferredSessionLengthMinutes: sessionLength,
        selectedSubjects,
        examDate: examDateStr,
      },
      dueRevisionChapters
    );
    onGeneratePlan(newPlan);
    setShowConfig(false);
  };

  const activePlan = useMemo(() => {
    if (plan && plan.slots.length > 0) return plan;
    return generateSmartDailyPlan(
      backlogItems,
      {
        availableHoursToday: availableHours,
        preferredSessionLengthMinutes: sessionLength,
        selectedSubjects,
        examDate: examDateStr,
      },
      dueRevisionChapters
    );
  }, [plan, backlogItems, availableHours, sessionLength, selectedSubjects, examDateStr, dueRevisionChapters]);

  const completedMinutes = activePlan.slots
    .filter((s) => s.completed)
    .reduce((sum, s) => sum + s.durationMinutes, 0);

  const completionPercent =
    activePlan.totalMinutes > 0
      ? Math.round((completedMinutes / activePlan.totalMinutes) * 100)
      : 0;

  const firstIncompleteSlot = activePlan.slots.find((s) => !s.completed) || activePlan.slots[0];

  const { toast } = useToast();

  const handleSyncGoogleCalendar = () => {
    if (!firstIncompleteSlot) {
      toast({
        title: 'All Done for Today!',
        description: 'All scheduled daily blocks are completed.',
      });
      return;
    }
    const url = generateGoogleCalendarUrl({
      title: firstIncompleteSlot.chapterTitle,
      subject: firstIncompleteSlot.subject,
      durationMinutes: firstIncompleteSlot.durationMinutes,
      description: `BacklogOS Focus Block for ${firstIncompleteSlot.chapterTitle} (${firstIncompleteSlot.reason || firstIncompleteSlot.kind}). Target: Master NCERT examples & formulas.`,
    });
    window.open(url, '_blank');
    toast({
      title: 'Google Calendar Opened',
      description: `Created calendar event for ${firstIncompleteSlot.chapterTitle}.`,
    });
  };

  const handleDownloadIcs = () => {
    downloadDailyPlanIcs(activePlan.slots, activePlan.dayOfWeekLabel || 'Today');
    toast({
      title: 'Schedule Downloaded',
      description: 'Import BacklogOS-Study-Plan.ics into Apple Calendar, Outlook, or Android Calendar.',
    });
  };

  return (
    <section
      className="uxcel-card p-3.5 sm:p-6 transition"
      data-testid="card-smart-daily-plan"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-4 border-b border-border/80 pb-3 sm:pb-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-muted-foreground tabular-nums">
            <span className="font-medium text-foreground/80">
              {activePlan.dayOfWeekLabel ? `${activePlan.dayOfWeekLabel} Routine` : 'Today'}
            </span>
            <span>·</span>
            <span>{activePlan.availableHours}h Allocated</span>
            <span>({completedMinutes}/{activePlan.totalMinutes}m done)</span>
            {activePlan.rhythmBadge && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-primary">{activePlan.rhythmBadge}</span>
              </>
            )}
          </div>
          <h2 className="text-base sm:text-xl font-bold tracking-tight text-foreground mt-0.5 sm:mt-1">
            {activePlan.rhythmTitle || 'Daily Study Plan'}
          </h2>
          {activePlan.rhythmDescription && (
            <p className="text-xs text-muted-foreground mt-1 max-w-2xl leading-relaxed line-clamp-2 sm:line-clamp-none">
              {activePlan.rhythmDescription}
            </p>
          )}
        </div>

        {/* Primary and secondary actions */}
        <div className="flex w-full sm:w-auto items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar text-xs shrink-0 pb-0.5 sm:pb-0">
          {/* 1-Click Calendar Sync Button */}
          <button
            type="button"
            onClick={handleSyncGoogleCalendar}
            className="flex shrink-0 items-center gap-1.5 rounded-xl border border-sky-500/25 bg-sky-500/8 hover:bg-sky-500/15 text-sky-600 dark:text-sky-300 px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap"
            title="Sync first study block directly to Google Calendar"
          >
            <Calendar size={13} className="text-sky-500" />
            <span className="hidden sm:inline">Google Cal</span>
          </button>

          {/* Download .ICS File */}
          <button
            type="button"
            onClick={handleDownloadIcs}
            className="flex shrink-0 items-center gap-1.5 rounded-xl border border-border bg-background px-2.5 py-1.5 text-muted-foreground hover:text-foreground hover:bg-muted font-medium transition cursor-pointer whitespace-nowrap"
            title="Download .ics calendar file for Apple/Outlook/Android"
          >
            <Download size={13} />
            <span className="hidden sm:inline">.ICS</span>
          </button>

          <button
            type="button"
            onClick={() => setShowConfig(!showConfig)}
            className="flex shrink-0 items-center gap-1.5 rounded-xl border border-border bg-background px-2.5 py-1.5 text-muted-foreground hover:text-foreground hover:bg-muted font-medium transition cursor-pointer whitespace-nowrap"
            data-testid="button-customize-daily-plan"
          >
            <SlidersHorizontal size={13} />
            <span>Configure</span>
          </button>

          <button
            type="button"
            onClick={handleRegenerate}
            className="flex shrink-0 items-center gap-1.5 rounded-xl border border-border bg-background px-2.5 py-1.5 text-muted-foreground hover:text-foreground hover:bg-muted font-medium transition cursor-pointer whitespace-nowrap"
            data-testid="button-regenerate-daily-plan"
          >
            <RotateCcw size={13} />
            <span>Regenerate</span>
          </button>

          {firstIncompleteSlot && (
            <Link
              href={`/study?chapter=${firstIncompleteSlot.chapterId}&duration=${firstIncompleteSlot.durationMinutes}`}
              className="uxcel-cta flex shrink-0 items-center gap-1.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground px-3 py-1.5 font-semibold transition whitespace-nowrap"
              data-testid="button-start-todays-plan"
            >
              <Play size={11} className="fill-current" />
              <span>Start First Block</span>
            </Link>
          )}
        </div>
      </div>

      {/* Configuration Drawer */}
      {showConfig && (
        <div className="my-4 rounded-xl border border-border bg-muted/30 p-4 text-xs space-y-3">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-4">
              {/* Hours selection */}
              <div>
                <span className="block text-muted-foreground text-xs font-medium mb-1.5">
                  Target Hours: <strong className="text-foreground tabular-nums">{availableHours}h</strong>
                </span>
                <div className="flex items-center gap-1.5">
                  {[2, 3, 4, 5, 6, 8].map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setAvailableHours(h)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold tabular-nums transition cursor-pointer ${
                        availableHours === h
                          ? 'bg-primary text-primary-foreground shadow-xs'
                          : 'border border-border bg-card text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {h}h
                    </button>
                  ))}
                </div>
              </div>

              {/* Multi-subject note */}
              <div className="text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">Rule: </span>
                Max 2 focused subjects per day to prevent burnout (Core on weekdays, Electives on Wed & Weekends).
              </div>
            </div>

            {/* Subjects Selection */}
            <div>
              <span className="block text-muted-foreground text-xs font-medium mb-1.5">
                Active Subjects to Balance:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {availableBacklogSubjects.map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => toggleSubject(sub)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                      selectedSubjects.includes(sub)
                        ? 'bg-primary text-primary-foreground font-semibold'
                        : 'border border-border bg-card text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {sub}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={handleRegenerate}
              className="uxcel-cta rounded-xl bg-primary text-primary-foreground px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
            >
              Apply & Regenerate
            </button>
          </div>
        </div>
      )}

      {/* Prerequisite Warnings */}
      {activePlan.prerequisiteWarnings.length > 0 && (
        <div className="my-3 space-y-1.5 text-xs">
          {activePlan.prerequisiteWarnings.slice(0, 2).map((w, idx) => (
            <div
              key={idx}
              className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/8 px-3.5 py-2 text-amber-800 dark:text-amber-200"
            >
              <AlertTriangle size={13} className="shrink-0 mt-0.5 text-amber-500" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {/* Subtle Progress Bar */}
      <div className="mt-4 flex items-center gap-3">
        <div className="h-2 flex-1 bg-muted overflow-hidden rounded-full">
          <div
            className="h-full bg-primary rounded-full progress-bar-smooth"
            style={{ width: `${completionPercent}%` }}
          />
        </div>
        <span className="tabular-nums text-xs font-bold text-foreground">
          {completionPercent}%
        </span>
      </div>

      {/* Tasks List - Notion Structure (What -> Why -> Duration -> Resources -> Action) */}
      <div className="mt-3 sm:mt-3.5 divide-y divide-border">
        {activePlan.slots.length === 0 && (
          <p className="py-6 text-center text-xs text-muted-foreground">
            No pending study blocks left in this plan.
          </p>
        )}
        {activePlan.slots.map((slot, index) => (
          <div
            key={slot.id}
            className={`py-2.5 sm:py-3.5 first:pt-1 transition-all duration-200 ${
              slot.completed ? 'opacity-60 bg-muted/5' : 'hover:bg-muted/10'
            }`}
            data-testid={`daily-slot-${slot.id}`}
          >
            {/* Task Row: Checkbox, Details, Actions */}
            <div className="flex items-start justify-between gap-2 sm:gap-3">
              <div className="flex items-start gap-2 sm:gap-2.5 min-w-0 flex-1">
                {/* Complete checkbox button */}
                {onToggleSlotComplete ? (
                  <button
                    type="button"
                    onClick={() => onToggleSlotComplete(slot.id)}
                    className="mt-0.5 text-muted-foreground hover:text-foreground transition-all duration-150 active:scale-90 shrink-0"
                    aria-label={slot.completed ? 'Mark incomplete' : 'Mark task complete'}
                    data-testid={`button-toggle-slot-${slot.id}`}
                  >
                    {slot.completed ? (
                      <CheckCircle2 size={17} className="text-foreground animate-check-pop" />
                    ) : (
                      <Circle size={17} className="transition-transform duration-150 hover:scale-110" />
                    )}
                  </button>
                ) : (
                  <div className="mt-0.5 text-muted-foreground shrink-0">
                    <Circle size={17} />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  {/* Title & Metadata line */}
                  <div className="flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
                    <span className="text-xs font-medium text-muted-foreground tabular-nums">
                      {index + 1}.
                    </span>

                    <span className={`text-xs font-bold ${getSubjectTone(slot.subject)}`}>
                      {slot.subject}
                    </span>

                    <span className="text-muted-foreground text-xs">·</span>

                    <span className={`font-semibold text-[13.5px] sm:text-sm break-words transition-all duration-200 ${slot.completed ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                      {slot.chapterTitle}
                    </span>

                    <span className="tabular-nums text-[11px] sm:text-xs text-muted-foreground">
                      {slot.durationMinutes} min · {slot.kind}
                      {slot.slotRole
                        ? ` · ${
                            slot.slotRole === 'core_anchor'
                              ? 'Core Focus'
                              : slot.slotRole === 'secondary_sprint'
                              ? 'Secondary Focus'
                              : 'Active Recall'
                          }`
                        : ''}
                      {slot.isPrerequisiteBlock ? ' · Foundation' : ''}
                    </span>
                  </div>

                  {/* Why / Reason */}
                  {slot.reason && (
                    <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                      {slot.reason}
                    </p>
                  )}
                </div>
              </div>

              {/* Action */}
              <div className="flex items-center gap-1.5 shrink-0 self-start">
                <Link
                  href={`/study?chapter=${slot.chapterId}&duration=${slot.durationMinutes}`}
                  className="inline-flex items-center gap-1 rounded-xl border border-primary/25 bg-primary/10 hover:bg-primary hover:text-primary-foreground text-primary px-2.5 py-1 sm:px-3 sm:py-1.5 text-xs font-semibold transition whitespace-nowrap"
                  data-testid={`link-study-slot-${slot.id}`}
                >
                  <span>Start</span>
                  <Play size={10} className="fill-current" />
                </Link>
              </div>
            </div>

            {/* Attached Resources directly inside the task */}
            <div className="pl-6 sm:pl-7 mt-1.5 sm:mt-2">
              <TaskAttachedResources
                slot={slot}
                onOpenNotes={(res) => handleOpenResource(res)}
                onOpenVideo={(videoRes) => setActiveVideoResource(videoRes)}
                onOpenMoreResources={(chId, chTitle, sub) =>
                  setMoreResourcesTarget({ chapterId: chId, chapterTitle: chTitle, subject: sub })
                }
              />
            </div>
          </div>
        ))}
      </div>

      {/* In-App Visual Mind Map Modal */}
      {activeMindMapResource && (
        <MindMapModal
          resource={activeMindMapResource}
          chapterId={activeMindMapResource.chapterId}
          chapterTitle={activeMindMapResource.chapterTitle}
          subject={activeMindMapResource.subject}
          isOpen={Boolean(activeMindMapResource)}
          onClose={() => setActiveMindMapResource(null)}
        />
      )}

      {/* In-App Universal Educational Resource Modal */}
      {activeUniversalResource && (
        <UniversalResourceModal
          resource={activeUniversalResource}
          isOpen={Boolean(activeUniversalResource)}
          onClose={() => setActiveUniversalResource(null)}
        />
      )}

      {/* In-App YouTube Player Modal */}
      <YouTubePlayerModal
        video={activeVideoResource}
        onClose={() => setActiveVideoResource(null)}
        chapterId={activeVideoResource?.id}
        chapterTitle={activeVideoResource?.title}
      />

      {/* Chapter Deep-Dive Resource Browser Modal */}
      <ChapterResourceBrowserModal
        isOpen={Boolean(moreResourcesTarget)}
        onClose={() => setMoreResourcesTarget(null)}
        chapterId={moreResourcesTarget?.chapterId || ''}
        chapterTitle={moreResourcesTarget?.chapterTitle || ''}
        subject={moreResourcesTarget?.subject || ''}
        onOpenNotes={(res) => handleOpenResource(res)}
        onOpenVideo={(v) => setActiveVideoResource(v)}
      />
    </section>
  );
}
