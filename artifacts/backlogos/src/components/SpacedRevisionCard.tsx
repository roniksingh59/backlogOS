import { useState } from 'react';
import {
  RotateCcw,
  CheckCircle2,
  Calendar,
  Clock,
  ArrowRight,
  BookOpen,
  Sparkles,
} from 'lucide-react';
import {
  type SpacedRevision,
  filterDueRevisions,
  evaluateRevisionStatus,
} from '@/lib/revisions';
import { Link } from 'wouter';

interface SpacedRevisionCardProps {
  revisions: SpacedRevision[];
  onCompleteRevision: (
    revisionId: string,
    confidence: 'strong' | 'shaky' | 'forgotten'
  ) => void;
}

export function SpacedRevisionCard({
  revisions,
  onCompleteRevision,
}: SpacedRevisionCardProps) {
  const [activeTab, setActiveTab] = useState<'due' | 'all'>('due');
  const dueRevisions = filterDueRevisions(revisions);

  const displayList = activeTab === 'due' ? dueRevisions : revisions;

  return (
    <section
      className="uxcel-card p-5 sm:p-6"
      data-testid="card-spaced-revisions"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-4">
        <div>
          <span className="text-xs font-semibold text-primary block">
            Memory Retention · Spaced Recall
          </span>
          <h3 className="text-lg font-bold tracking-tight text-foreground mt-0.5 flex items-center gap-2.5">
            <span>Spaced Revision Engine</span>
            {dueRevisions.length > 0 && (
              <span className="text-xs font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                · {dueRevisions.length} due today
              </span>
            )}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('due')}
            className={`rounded-xl border px-3 py-1.5 font-semibold transition cursor-pointer ${
              activeTab === 'due'
                ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                : 'border-border bg-card text-muted-foreground hover:text-foreground'
            }`}
          >
            Due Today ({dueRevisions.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`rounded-xl border px-3 py-1.5 font-semibold transition cursor-pointer ${
              activeTab === 'all'
                ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                : 'border-border bg-card text-muted-foreground hover:text-foreground'
            }`}
          >
            All Scheduled ({revisions.length})
          </button>
          <Link
            href="/revision"
            className="rounded-xl border border-primary/25 bg-primary/10 px-3 py-1.5 text-primary font-semibold hover:bg-primary/15 transition inline-flex items-center gap-1"
          >
            <span>Open Revision</span>
            <ArrowRight size={12} />
          </Link>
        </div>
      </div>

      {displayList.length === 0 ? (
        <div className="py-8 text-center text-xs text-muted-foreground">
          <p className="font-semibold text-foreground text-sm">No revisions due today.</p>
          <p className="mt-1">
            Mastered and completed chapters schedule adaptive reviews starting at 1, 3, 7, 14, and 30 days.
          </p>
        </div>
      ) : (
        <div className="mt-3 divide-y divide-border/80">
          {displayList.slice(0, 5).map((rev) => {
            const status = evaluateRevisionStatus(rev);
            return (
              <div
                key={rev.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-muted-foreground text-xs w-7 shrink-0 font-semibold tabular-nums">
                    R{rev.revisionNumber}
                  </span>

                  <span className="text-xs font-bold text-foreground w-24 shrink-0 truncate">
                    {rev.subject}
                  </span>

                  <div className="min-w-0 flex items-center gap-2">
                    <span className="font-semibold text-foreground truncate">
                      {rev.chapterTitle}
                    </span>

                    <span
                      className={`text-xs font-semibold shrink-0 tabular-nums ${
                        status === 'overdue'
                          ? 'text-rose-600 dark:text-rose-400'
                          : status === 'due'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-muted-foreground'
                      }`}
                    >
                      {status === 'due'
                        ? '· Due today'
                        : status === 'overdue'
                        ? '· Overdue'
                        : `· Due ${rev.scheduledDate}`}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0 text-xs font-semibold">
                  <Link
                    href="/revision"
                    className="text-primary hover:underline"
                  >
                    Recall Quiz
                  </Link>
                  <span className="text-border">·</span>
                  <button
                    type="button"
                    onClick={() => onCompleteRevision(rev.id, 'strong')}
                    className="text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer inline-flex items-center gap-1"
                  >
                    <CheckCircle2 size={12} />
                    <span>Retained</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
