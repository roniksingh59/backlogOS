import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'wouter';
import {
  BellRing,
  ExternalLink,
  GripHorizontal,
  Pause,
  Play,
  RotateCcw,
  VolumeX,
  X,
} from 'lucide-react';
import { usePomodoroTimer } from '@/lib/pomodoro-context';

const TIMER_POS_STORAGE_KEY = 'backlogos-floating-timer-pos-v1';
const DIAL_SIZE = 86;
const MARGIN = 12;

type TimerPosition = {
  x: number;
  y: number;
};

function clampPosition(x: number, y: number): TimerPosition {
  if (typeof window === 'undefined') return { x: 24, y: 24 };
  const maxX = Math.max(MARGIN, window.innerWidth - DIAL_SIZE - MARGIN);
  const maxY = Math.max(MARGIN, window.innerHeight - DIAL_SIZE - 16 - MARGIN);
  return {
    x: Math.min(Math.max(MARGIN, Math.round(x)), maxX),
    y: Math.min(Math.max(MARGIN, Math.round(y)), maxY),
  };
}

function getDefaultPosition(): TimerPosition {
  if (typeof window === 'undefined') return { x: 24, y: 500 };
  const isMobile = window.innerWidth < 1024;
  return clampPosition(
    isMobile ? 12 : 24,
    window.innerHeight - DIAL_SIZE - (isMobile ? 68 : 28)
  );
}

function readSavedPosition(): TimerPosition {
  if (typeof window === 'undefined') return { x: 24, y: 500 };
  try {
    const raw = window.localStorage.getItem(TIMER_POS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
        return clampPosition(parsed.x, parsed.y);
      }
    }
  } catch {
    // ignore storage read errors
  }
  return getDefaultPosition();
}

export function FloatingPomodoroWidget({ visible = true }: { visible?: boolean }) {
  const [location] = useLocation();
  const [expanded, setExpanded] = useState(false);
  const [position, setPosition] = useState<TimerPosition>(() => readSavedPosition());
  const [isDragging, setIsDragging] = useState(false);

  const dragStateRef = useRef<{
    active: boolean;
    startPointerX: number;
    startPointerY: number;
    startX: number;
    startY: number;
    didMove: boolean;
  }>({
    active: false,
    startPointerX: 0,
    startPointerY: 0,
    startX: 0,
    startY: 0,
    didMove: false,
  });

  const {
    duration,
    seconds,
    running,
    hasActiveOrPausedSession,
    selectedChapterId,
    selectedChapterTitle,
    selectedSubject,
    selectedTask,
    alarmActive,
    completedSummary,
    toggleRunning,
    reset,
    dismissAlarm,
    restartAfterAlarm,
  } = usePomodoroTimer();

  // Keep timer clamped cleanly inside viewport on window resize
  useEffect(() => {
    const handleResize = () => {
      setPosition((prev) => clampPosition(prev.x, prev.y));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Auto-open the control panel when timer finishes so user sees Stop Alarm immediately
  useEffect(() => {
    if (alarmActive) {
      setExpanded(true);
    }
  }, [alarmActive]);

  const startDrag = useCallback(
    (e: React.PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      dragStateRef.current = {
        active: true,
        startPointerX: e.clientX,
        startPointerY: e.clientY,
        startX: position.x,
        startY: position.y,
        didMove: false,
      };
      setIsDragging(true);
    },
    [position.x, position.y]
  );

  useEffect(() => {
    if (!isDragging) return;

    const handlePointerMove = (e: PointerEvent) => {
      const state = dragStateRef.current;
      if (!state.active) return;

      const dx = e.clientX - state.startPointerX;
      const dy = e.clientY - state.startPointerY;

      if (!state.didMove && Math.hypot(dx, dy) > 5) {
        state.didMove = true;
      }

      if (state.didMove) {
        setPosition(clampPosition(state.startX + dx, state.startY + dy));
      }
    };

    const handlePointerUp = () => {
      if (!dragStateRef.current.active) return;
      dragStateRef.current.active = false;
      setIsDragging(false);
      setPosition((latest) => {
        try {
          window.localStorage.setItem(TIMER_POS_STORAGE_KEY, JSON.stringify(latest));
        } catch {
          // ignore storage errors
        }
        return latest;
      });
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isDragging]);

  const isOnStudyPage = location === '/study';
  const shouldRender =
    visible &&
    !isOnStudyPage &&
    (hasActiveOrPausedSession || alarmActive);

  if (!shouldRender) return null;

  const totalSeconds = Math.max(1, duration * 60);
  const progressRatio = alarmActive
    ? 1
    : Math.max(0, Math.min(1, seconds / totalSeconds));

  const radius = 37;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progressRatio);

  const minutes = `${Math.floor(seconds / 60)}`.padStart(2, '0');
  const secs = `${seconds % 60}`.padStart(2, '0');

  const ringStrokeClass = alarmActive
    ? 'stroke-rose-600 dark:stroke-rose-400'
    : running
    ? 'stroke-indigo-600 dark:stroke-indigo-400'
    : 'stroke-amber-600 dark:stroke-amber-400';

  const statusText = alarmActive ? 'Time up' : running ? 'Focus' : 'Paused';

  // Smart popover placement so controls stay inside screen whether timer is left, right, top, or bottom
  const isRightHalf =
    typeof window !== 'undefined' && position.x + DIAL_SIZE / 2 > window.innerWidth / 2;
  const isTopHalf =
    typeof window !== 'undefined' && position.y + DIAL_SIZE / 2 < window.innerHeight / 2;

  const popoverHorizontalStyle = isRightHalf ? { right: 0 } : { left: 0 };
  const popoverVerticalStyle = isTopHalf
    ? { top: DIAL_SIZE + 14 }
    : { bottom: DIAL_SIZE + 14 };

  return (
    <aside
      aria-label="Floating Pomodoro Timer"
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
      }}
      className={`fixed z-40 font-sans select-none ${
        isDragging ? 'transition-none' : 'transition-[box-shadow] duration-150'
      }`}
      data-testid="floating-pomodoro-widget"
    >
      {/* Expandable Compact Controls Popover */}
      {expanded && (
        <div
          style={{
            ...popoverHorizontalStyle,
            ...popoverVerticalStyle,
          }}
          className="absolute w-[272px] max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-card/95 backdrop-blur-xl p-3.5 shadow-xl animate-in fade-in duration-150"
          data-testid="card-floating-pomodoro-controls"
        >
          <div
            onPointerDown={startDrag}
            title="Drag to reposition timer"
            className="flex items-start justify-between gap-2 border-b border-border/80 pb-2.5 cursor-grab active:cursor-grabbing touch-none"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground">
                <GripHorizontal size={12} className="shrink-0 opacity-60" />
                <span className="font-semibold text-foreground/80">
                  {completedSummary?.subject || selectedSubject}
                </span>
                <span>·</span>
                <span>{completedSummary?.minutes || duration}m block</span>
              </div>
              <p className="mt-0.5 truncate text-xs font-semibold text-foreground">
                {completedSummary?.chapterTitle || selectedChapterTitle}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {completedSummary?.task || selectedTask}
              </p>
            </div>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setExpanded(false)}
              aria-label="Minimize timer controls"
              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition cursor-pointer shrink-0"
              data-testid="button-floating-minimize"
            >
              <X size={14} />
            </button>
          </div>

          {alarmActive ? (
            <div
              role="alert"
              aria-live="assertive"
              className="mt-3 space-y-2.5"
              data-testid="card-floating-pomodoro-alarm"
            >
              <div className="flex items-center gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                <BellRing size={15} className="shrink-0" />
                <span className="font-semibold">
                  Focus block complete! Session logged.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={dismissAlarm}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white px-3 py-2 text-xs font-semibold transition cursor-pointer whitespace-nowrap"
                  data-testid="button-floating-stop-alarm"
                >
                  <VolumeX size={13} />
                  <span>Stop Alarm</span>
                </button>
                <button
                  type="button"
                  onClick={restartAfterAlarm}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted transition cursor-pointer whitespace-nowrap"
                  data-testid="button-floating-restart"
                >
                  <Play size={12} className="fill-current" />
                  <span>Again</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
                  {minutes}:{secs}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={toggleRunning}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer whitespace-nowrap ${
                      running
                        ? 'bg-amber-600 hover:bg-amber-500'
                        : 'bg-indigo-600 hover:bg-indigo-500'
                    }`}
                    data-testid="button-floating-toggle"
                  >
                    {running ? (
                      <>
                        <Pause size={12} />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play size={12} className="fill-current" />
                        <span>Resume</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={reset}
                    aria-label="Reset Pomodoro timer"
                    title="Reset timer"
                    className="grid h-8 w-8 place-items-center rounded-lg border border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground transition cursor-pointer"
                    data-testid="button-floating-reset"
                  >
                    <RotateCcw size={13} />
                  </button>
                </div>
              </div>

              {!isOnStudyPage && (
                <Link
                  href={`/study?chapter=${encodeURIComponent(selectedChapterId)}`}
                  onClick={() => setExpanded(false)}
                  className="flex items-center justify-between rounded-lg border border-border bg-muted/35 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition"
                  data-testid="link-floating-open-study"
                >
                  <span className="truncate">Return to Learn &amp; Test</span>
                  <ExternalLink size={12} className="shrink-0 text-muted-foreground" />
                </Link>
              )}
            </div>
          )}
        </div>
      )}

      {/* Draggable Stopwatch / Circular Timer-Shaped Dial */}
      <div className="relative flex flex-col items-center scale-[0.86] sm:scale-100 origin-bottom-left">
        {/* Top Stopwatch Crown Lug */}
        <div
          aria-hidden="true"
          className={`h-1.5 w-5 rounded-t-md border border-b-0 ${
            alarmActive
              ? 'border-rose-500/60 bg-rose-500/20'
              : running
              ? 'border-indigo-500/50 bg-indigo-500/15'
              : 'border-border bg-muted'
          }`}
        />

        <button
          type="button"
          onPointerDown={startDrag}
          onClick={() => {
            if (dragStateRef.current.didMove) {
              dragStateRef.current.didMove = false;
              return;
            }
            setExpanded((prev) => !prev);
          }}
          title="Drag to move anywhere · Click to expand"
          aria-label={`Pomodoro timer ${minutes}:${secs} (${statusText}). Drag to move or click to toggle controls.`}
          aria-expanded={expanded}
          data-alarm-active={alarmActive ? 'true' : 'false'}
          data-testid="button-floating-pomodoro-dial"
          className={`focus-ring group relative flex h-[86px] w-[86px] flex-col items-center justify-center rounded-full border bg-card/95 backdrop-blur-md shadow-lg transition-transform duration-150 touch-none ${
            isDragging
              ? 'scale-105 cursor-grabbing shadow-2xl'
              : 'hover:scale-105 cursor-grab'
          } ${
            alarmActive
              ? 'border-rose-500/70 ring-4 ring-rose-500/20'
              : running
              ? 'border-indigo-500/45'
              : 'border-amber-500/45'
          }`}
        >
          <svg
            viewBox="0 0 86 86"
            className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="43"
              cy="43"
              r={radius}
              fill="none"
              strokeWidth="4"
              className="stroke-muted/70"
            />
            <circle
              cx="43"
              cy="43"
              r={radius}
              fill="none"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className={`${ringStrokeClass} transition-[stroke-dashoffset] duration-500 ease-out`}
            />
          </svg>

          <span className="relative z-10 font-mono text-[16px] font-bold tracking-tight text-foreground tabular-nums leading-none">
            {alarmActive ? '00:00' : `${minutes}:${secs}`}
          </span>
          <span
            className={`relative z-10 mt-1 text-[10px] font-semibold tracking-tight leading-none ${
              alarmActive
                ? 'text-rose-600 dark:text-rose-400'
                : running
                ? 'text-indigo-600 dark:text-indigo-400'
                : 'text-amber-700 dark:text-amber-300'
            }`}
          >
            {statusText}
          </span>
        </button>
      </div>
    </aside>
  );
}
