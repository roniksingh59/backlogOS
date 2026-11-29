import {
  makePlan,
  chapters,
  generatePlanId,
  buildDefaultPlanName,
  resolveChapterById,
  type StudentPlan,
  type StudentPlanInput,
} from './backlog-data';
import {
  type BacklogItem,
  generateDefaultBacklogItems,
} from './backlog-items';
import {
  type SpacedRevision,
  generateSpacedRevisions,
  DEFAULT_REVISION_SETTINGS,
} from './revisions';
import { type SmartDailyPlan, type MissedDayRecoveryPlan } from './smart-planner';
import { getCurrentSessionToken, getActiveUserId } from './supabase';
import { recordAcademicAction } from './progression/progression-service';

export type { StudentPlan, BacklogItem, SpacedRevision };

const PLAN_KEY = 'backlogos-plan-v1';
const PLAN_HISTORY_KEY = 'backlogos-plan-history-v1';
const DELETED_PLAN_IDS_KEY = 'backlogos-deleted-plan-ids-v1';
const DONE_KEY = 'backlogos-completed-v1';
const REST_DATES_KEY = 'backlogos-rest-dates-v1';
const SESSIONS_KEY = 'backlogos-study-sessions-v1';
const LOGGED_IN_SECONDS_KEY = 'backlogos-logged-in-seconds-v1';

// Enhanced BacklogOS storage keys
const BACKLOG_ITEMS_KEY = 'backlogos-backlog-items-v2';
const DAILY_PLAN_KEY = 'backlogos-smart-daily-plan-v2';
const RECOVERY_PLAN_KEY = 'backlogos-missed-recovery-v2';
const REVISIONS_KEY = 'backlogos-spaced-revisions-v2';
const RECOVERY_MODE_ACTIVE_KEY = 'backlogos-recovery-mode-active-v2';

function getScopedKey(baseKey: string, specificUserId?: string): string {
  const uid = specificUserId || getActiveUserId();
  return `${baseKey}:${uid}`;
}

export function getStoredItem(baseKey: string, specificUserId?: string): string | null {
  if (typeof localStorage === 'undefined') return null;
  const scopedKey = getScopedKey(baseKey, specificUserId);
  return localStorage.getItem(scopedKey);
}

export function setStoredItem(baseKey: string, value: string, specificUserId?: string) {
  if (typeof localStorage === 'undefined') return;
  const scopedKey = getScopedKey(baseKey, specificUserId);
  localStorage.setItem(scopedKey, value);
}

export function removeStoredItem(baseKey: string, specificUserId?: string) {
  if (typeof localStorage === 'undefined') return;
  const scopedKey = getScopedKey(baseKey, specificUserId);
  localStorage.removeItem(scopedKey);
}

// Direct Supabase writes are handled by supabase-service.ts to eliminate /api/* proxy failures
async function syncWithServer(_url: string, _body: any) {
  // Local storage acts as offline mirror cache. Network sync is performed directly to Supabase.
}

export function readPlan(userId?: string): StudentPlan | null {
  try {
    const raw = getStoredItem(PLAN_KEY, userId);
    if (!raw) return null;

    const saved = JSON.parse(raw) as Partial<StudentPlan> & StudentPlanInput;
    if (Array.isArray(saved.plannedChapterIds) && Array.isArray(saved.days)) {
      // Auto-purge obsolete 'phy-world' (Physical World) from legacy persisted plans
      const hasObsoletePhyWorld =
        saved.plannedChapterIds.includes('phy-world') ||
        (saved.chapterIds && saved.chapterIds.includes('phy-world')) ||
        saved.days.some((d) => d.chapterId === 'phy-world' || d.theme.toLowerCase().includes('physical world'));

      if (hasObsoletePhyWorld && saved.board && Array.isArray(saved.subjects)) {
        const cleanedChapterIds = (saved.chapterIds || saved.plannedChapterIds).filter((id) => id !== 'phy-world');
        const recomputed = makePlan({
          board: saved.board,
          subjects: saved.subjects,
          chapterIds: cleanedChapterIds.length > 0 ? cleanedChapterIds : ['phy-units'],
          minutesPerDay: saved.minutesPerDay || 60,
          goal: saved.goal ?? '',
          priority: saved.priority ?? 'backlog recovery',
          confidence: saved.confidence ?? 'mixed',
          examDate: saved.examDate ?? '',
        });
        savePlan(recomputed, userId);
        return recomputed;
      }

      const resolvedChapterIds = (saved.chapterIds && Array.isArray(saved.chapterIds) && saved.chapterIds.length > 0)
        ? saved.chapterIds
        : (saved.plannedChapterIds && Array.isArray(saved.plannedChapterIds) && saved.plannedChapterIds.length > 0)
        ? saved.plannedChapterIds
        : (saved.days && Array.isArray(saved.days) ? Array.from(new Set(saved.days.map((d) => d.chapterId))) : ['phy-units']);

      return {
        ...saved,
        board: saved.board || 'CBSE Class 12',
        subjects: saved.subjects || ['Physics', 'Chemistry', 'Mathematics'],
        goal: saved.goal || 'Complete Backlog Recovery',
        priority: saved.priority || 'backlog recovery',
        confidence: saved.confidence ?? 'mixed',
        examDate: saved.examDate ?? '',
        chapterIds: resolvedChapterIds,
        plannedChapterIds: saved.plannedChapterIds || resolvedChapterIds,
        minutesPerDay: saved.minutesPerDay || ((saved as any).hoursPerDay ? (saved as any).hoursPerDay * 60 : 240),
        planDuration: saved.planDuration ?? (saved.days ? (saved.days.length as any) : 7) ?? 7,
      } as StudentPlan;
    }

    if (
      saved.board &&
      Array.isArray(saved.subjects) &&
      Array.isArray(saved.chapterIds) &&
      saved.minutesPerDay
    ) {
      const migrated = makePlan({
        board: saved.board,
        subjects: saved.subjects,
        chapterIds: saved.chapterIds,
        minutesPerDay: saved.minutesPerDay,
        goal: saved.goal ?? '',
        priority: saved.priority ?? 'backlog recovery',
        confidence: saved.confidence ?? 'mixed',
        examDate: saved.examDate ?? '',
      });
      saveCompleted([], userId);
      savePlan(migrated, userId);
      return migrated;
    }

    return null;
  } catch {
    return null;
  }
}

function ensurePlanMetadata(plan: StudentPlan, fallbackActive = false): StudentPlan {
  const createdAt = plan.createdAt || new Date().toISOString();
  return {
    ...plan,
    id: plan.id || generatePlanId(),
    name:
      plan.name && plan.name.trim()
        ? plan.name.trim()
        : buildDefaultPlanName(plan),
    isActive: typeof plan.isActive === 'boolean' ? plan.isActive : fallbackActive,
    createdAt,
    updatedAt: plan.updatedAt || createdAt,
  };
}

function sortPlanHistory(plans: StudentPlan[]): StudentPlan[] {
  return [...plans].sort((a, b) => {
    if (Boolean(a.isActive) !== Boolean(b.isActive)) return a.isActive ? -1 : 1;
    const tA = new Date(a.updatedAt || a.createdAt || 0).getTime();
    const tB = new Date(b.updatedAt || b.createdAt || 0).getTime();
    return tB - tA;
  });
}

export function readDeletedPlanIds(userId?: string): string[] {
  try {
    const raw = getStoredItem(DELETED_PLAN_IDS_KEY, userId);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function markPlanDeleted(planId: string, userId?: string): string[] {
  if (!planId) return readDeletedPlanIds(userId);
  const next = Array.from(new Set([...readDeletedPlanIds(userId), planId])).slice(-100);
  setStoredItem(DELETED_PLAN_IDS_KEY, JSON.stringify(next), userId);
  return next;
}

export function unmarkPlanDeleted(planId: string, userId?: string): void {
  if (!planId) return;
  const current = readDeletedPlanIds(userId);
  if (!current.includes(planId)) return;
  const next = current.filter((id) => id !== planId);
  setStoredItem(DELETED_PLAN_IDS_KEY, JSON.stringify(next), userId);
}

export function mergeDeletedPlanIds(ids: string[], userId?: string): string[] {
  const valid = (Array.isArray(ids) ? ids : []).filter(
    (id): id is string => typeof id === 'string' && id.trim().length > 0
  );
  const current = readDeletedPlanIds(userId);
  if (valid.length === 0) return current;
  const merged = Array.from(new Set([...current, ...valid])).slice(-150);
  setStoredItem(DELETED_PLAN_IDS_KEY, JSON.stringify(merged), userId);
  return merged;
}

export function getPlanChapterIdSet(plan?: StudentPlan | null): Set<string> {
  const ids = new Set<string>();
  if (!plan) return ids;

  // Prefer the student's explicitly selected chapterIds so advisory prerequisites never inflate chapter count
  const explicitSelected = (plan.chapterIds || []).filter((id) => Boolean(id) && id !== 'phy-world');
  if (explicitSelected.length > 0) {
    explicitSelected.forEach((id) => ids.add(id));
    return ids;
  }

  (plan.plannedChapterIds || [])
    .filter((id) => Boolean(id) && id !== 'phy-world')
    .forEach((id) => ids.add(id));
  if (ids.size > 0) return ids;

  (plan.days || []).forEach((d) => {
    if (d?.chapterId && d.chapterId !== 'phy-world') ids.add(d.chapterId);
    if (d?.secondaryChapterId && d.secondaryChapterId !== 'phy-world') ids.add(d.secondaryChapterId);
  });
  return ids;
}

export function readPlanHistory(userId?: string): StudentPlan[] {
  try {
    const deletedSet = new Set(readDeletedPlanIds(userId));
    const raw = getStoredItem(PLAN_HISTORY_KEY, userId);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const clean = parsed.filter(
          (p): p is StudentPlan =>
            Boolean(p && typeof p === 'object') && (!p.id || !deletedSet.has(p.id))
        );
        if (clean.length > 0) {
          return sortPlanHistory(clean.map((p, idx) => ensurePlanMetadata(p, idx === 0)));
        }
        return [];
      }
    }
    const legacy = readPlan(userId);
    if (legacy && (!legacy.id || !deletedSet.has(legacy.id))) {
      const seeded = [ensurePlanMetadata(legacy, true)];
      setStoredItem(PLAN_HISTORY_KEY, JSON.stringify(seeded), userId);
      return seeded;
    }
    return [];
  } catch {
    return [];
  }
}

export function savePlanHistory(plans: StudentPlan[], userId?: string): StudentPlan[] {
  const deduped = new Map<string, StudentPlan>();
  for (const item of plans) {
    if (!item) continue;
    const normalized = ensurePlanMetadata(item, false);
    if (normalized.id) {
      deduped.set(normalized.id, normalized);
    }
  }
  const sorted = sortPlanHistory(Array.from(deduped.values()));
  if (sorted.length > 0 && !sorted.some((p) => p.isActive)) {
    sorted[0] = { ...sorted[0], isActive: true };
  }
  setStoredItem(PLAN_HISTORY_KEY, JSON.stringify(sorted), userId);
  const active = sorted.find((p) => p.isActive) || sorted[0] || null;
  if (active) {
    setStoredItem(PLAN_KEY, JSON.stringify(active), userId);
  } else {
    removeStoredItem(PLAN_KEY, userId);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('backlogos-plan-updated', { detail: active }));
    window.dispatchEvent(new CustomEvent('backlogos-plans-updated', { detail: sorted }));
    window.dispatchEvent(new Event('storage'));
  }
  return sorted;
}

export function upsertPlanInHistory(
  plan: StudentPlan,
  userId?: string,
  makeActive = true
): StudentPlan[] {
  const normalized = ensurePlanMetadata(
    { ...plan, updatedAt: new Date().toISOString(), isActive: makeActive },
    makeActive
  );
  if (normalized.id) {
    unmarkPlanDeleted(normalized.id, userId);
  }
  const existing = readPlanHistory(userId);
  const next = existing
    .filter((p) => p.id !== normalized.id)
    .map((p) => (makeActive ? { ...p, isActive: false } : p));
  return savePlanHistory([normalized, ...next], userId);
}

export function switchActivePlanInHistory(
  planId: string,
  userId?: string
): { plans: StudentPlan[]; activePlan: StudentPlan | null } {
  const existing = readPlanHistory(userId);
  const found = existing.find((p) => p.id === planId);
  if (!found) {
    return { plans: existing, activePlan: existing.find((p) => p.isActive) || existing[0] || null };
  }
  const updated = existing.map((p) =>
    p.id === planId
      ? { ...p, isActive: true, updatedAt: new Date().toISOString() }
      : { ...p, isActive: false }
  );
  const saved = savePlanHistory(updated, userId);
  return { plans: saved, activePlan: saved.find((p) => p.id === planId) || saved[0] || null };
}

export function renamePlanInHistory(
  planId: string,
  newName: string,
  userId?: string
): StudentPlan[] {
  const trimmed = newName.trim();
  if (!trimmed) return readPlanHistory(userId);
  const existing = readPlanHistory(userId);
  const updated = existing.map((p) =>
    p.id === planId ? { ...p, name: trimmed, updatedAt: new Date().toISOString() } : p
  );
  return savePlanHistory(updated, userId);
}

export function removePlanFromHistory(
  planId: string,
  userId?: string
): { plans: StudentPlan[]; nextActive: StudentPlan | null } {
  markPlanDeleted(planId, userId);
  const existing = readPlanHistory(userId);
  const filtered = existing.filter((p) => p.id !== planId);
  if (filtered.length > 0 && !filtered.some((p) => p.isActive)) {
    filtered[0] = { ...filtered[0], isActive: true, updatedAt: new Date().toISOString() };
  }
  const saved = savePlanHistory(filtered, userId);
  return { plans: saved, nextActive: saved.find((p) => p.isActive) || saved[0] || null };
}

export function savePlan(plan: StudentPlan, userId?: string) {
  if (!plan) {
    removeStoredItem(PLAN_KEY, userId);
    return;
  }
  const normalized = ensurePlanMetadata(plan, true);
  if (normalized.id) {
    unmarkPlanDeleted(normalized.id, userId);
  }
  setStoredItem(PLAN_KEY, JSON.stringify(normalized), userId);
  const existing = readPlanHistory(userId);
  const hasEntry = existing.some((p) => p.id === normalized.id);
  const nextHistory = hasEntry
    ? existing.map((p) =>
        p.id === normalized.id
          ? { ...normalized, isActive: true, updatedAt: new Date().toISOString() }
          : { ...p, isActive: false }
      )
    : [{ ...normalized, isActive: true }, ...existing.map((p) => ({ ...p, isActive: false }))];
  setStoredItem(PLAN_HISTORY_KEY, JSON.stringify(sortPlanHistory(nextHistory)), userId);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('backlogos-plan-updated', { detail: normalized }));
    window.dispatchEvent(new CustomEvent('backlogos-plans-updated', { detail: nextHistory }));
    window.dispatchEvent(new Event('storage'));
  }
  syncWithServer('/api/plan', normalized);
}

export function readCompleted(userId?: string): string[] {
  try {
    const raw = getStoredItem(DONE_KEY, userId);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function saveCompleted(
  ids: string[],
  userId?: string,
  options?: { skipProgression?: boolean }
) {
  const previous = readCompleted(userId);
  const newIds = ids.filter((id) => !previous.includes(id));

  setStoredItem(DONE_KEY, JSON.stringify(ids), userId);
  syncWithServer('/api/completed', { chapterIds: ids });

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('backlogos-completed-updated', { detail: { ids, userId } })
    );
  }

  if (options?.skipProgression) {
    return;
  }

  // Reward XP for genuinely new chapter completions (anti-gaming deduplication handles repeated completions)
  for (const cid of newIds) {
    const result = recordAcademicAction({ type: 'complete_chapter', chapterId: cid }, userId);
    if (result && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('backlogos-academic-achievement', { detail: result }));
    }
  }
}

export function clearStoredPlan(userId?: string) {
  removeStoredItem(PLAN_KEY, userId);
  removeStoredItem(PLAN_HISTORY_KEY, userId);
  removeStoredItem(DONE_KEY, userId);
  removeStoredItem(SESSIONS_KEY, userId);
  removeStoredItem(REST_DATES_KEY, userId);
  removeStoredItem('backlogos-draft-v1', userId);
  removeStoredItem(BACKLOG_ITEMS_KEY, userId);
  removeStoredItem(DAILY_PLAN_KEY, userId);
  removeStoredItem(RECOVERY_PLAN_KEY, userId);
  removeStoredItem(REVISIONS_KEY, userId);
  removeStoredItem(RECOVERY_MODE_ACTIVE_KEY, userId);
}

export function clearActiveUserStorage(userId: string) {
  clearStoredPlan(userId);
}

export type StudySession = {
  id: string;
  chapterId: string;
  minutes: number;
  durationMinutes?: number;
  completedAt: string;
  mode: 'focus' | 'review';
  taskId?: string;
  notes?: string;
};

export function readStudySessions(userId?: string): StudySession[] {
  try {
    const raw = getStoredItem(SESSIONS_KEY, userId);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((s): s is StudySession => Boolean(s && typeof s === 'object'))
      : [];
  } catch {
    return [];
  }
}

export function saveStudySession(session: StudySession, userId?: string) {
  const next = [session, ...readStudySessions(userId)].slice(0, 150);
  setStoredItem(SESSIONS_KEY, JSON.stringify(next), userId);
  syncWithServer('/api/sessions', session);

  // Directly update backlog item progress if linked
  if (session.chapterId) {
    const items = readBacklogItems(userId);
    const itemIndex = items.findIndex((i) => i.chapterId === session.chapterId);
    if (itemIndex >= 0) {
      const target = items[itemIndex];
      const addedHours = Math.round((session.minutes / 60) * 10) / 10;
      target.hoursSpent = Math.round((target.hoursSpent + addedHours) * 10) / 10;
      if (target.status === 'not_started') {
        target.status = 'learning';
      }
      saveBacklogItems(items, userId);
    }
  }

  // Award XP for completing academic study session & update streak
  const sessionResult = recordAcademicAction({
    type: 'complete_session',
    sessionId: session.id,
    minutes: session.minutes,
    chapterId: session.chapterId,
  }, userId);
  if (sessionResult && typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('backlogos-academic-achievement', { detail: sessionResult })
    );
  }
}

export function readRestDates(userId?: string): string[] {
  try {
    const raw = getStoredItem(REST_DATES_KEY, userId);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((d): d is string => typeof d === 'string') : [];
  } catch {
    return [];
  }
}

export function toggleRestDate(date: string, userId?: string) {
  const dates = readRestDates(userId);
  const next = dates.includes(date) ? dates.filter((item) => item !== date) : [...dates, date];
  setStoredItem(REST_DATES_KEY, JSON.stringify(next), userId);
  return next;
}

export function saveRestDates(dates: string[], userId?: string) {
  setStoredItem(REST_DATES_KEY, JSON.stringify(dates), userId);
}

// ----------------------------------------------------------------------
// SMART BACKLOG ITEMS STORAGE
// ----------------------------------------------------------------------

export function readStoredBacklogItemsRaw(userId?: string): BacklogItem[] {
  try {
    const raw = getStoredItem(BACKLOG_ITEMS_KEY, userId);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((i): i is BacklogItem => Boolean(i && typeof i === 'object' && i.chapterId));
      }
    }
    return [];
  } catch {
    return [];
  }
}

export function readBacklogItems(userId?: string): BacklogItem[] {
  try {
    const raw = getStoredItem(BACKLOG_ITEMS_KEY, userId);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const clean = parsed.filter((i): i is BacklogItem => Boolean(i && typeof i === 'object' && i.chapterId));
        if (clean.length > 0) {
          return clean;
        }
      }
    }

    // Auto-seed from existing plan if student has a plan
    const currentPlan = readPlan(userId);
    if (currentPlan?.chapterIds && currentPlan.chapterIds.length > 0) {
      const defaultItems = generateDefaultBacklogItems(currentPlan.chapterIds);

      // Sync any existing completed chapters
      const completedIds = new Set(readCompleted(userId));
      defaultItems.forEach((item) => {
        if (completedIds.has(item.chapterId)) {
          item.status = 'completed';
          item.hoursSpent = item.estimatedHours;
        }
      });

      setStoredItem(BACKLOG_ITEMS_KEY, JSON.stringify(defaultItems), userId);
      return defaultItems;
    }

    // For new students with no saved plan: do NOT fabricate random hours. Return empty.
    return [];
  } catch {
    return [];
  }
}

export function saveBacklogItems(
  items: BacklogItem[],
  userId?: string,
  options?: { skipProgression?: boolean }
) {
  setStoredItem(BACKLOG_ITEMS_KEY, JSON.stringify(items), userId);
  syncWithServer('/api/backlog', { items });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('backlogos-backlog-updated', { detail: { userId } }));
  }

  // Merge completed chapter IDs without erasing Recovery Route task IDs (e.g. day-1-task-1)
  const existingCompleted = readCompleted(userId);
  const itemChapterIds = new Set(items.map((item) => item.chapterId));
  const completedItemChapterIds = items
    .filter((item) => item.status === 'completed')
    .map((item) => item.chapterId);
  const preservedOtherIds = existingCompleted.filter((id) => !itemChapterIds.has(id));
  const mergedCompleted = Array.from(new Set([...preservedOtherIds, ...completedItemChapterIds]));
  saveCompleted(mergedCompleted, userId, options);
}

export function mergeBacklogItems(
  newItems: BacklogItem[],
  userId?: string,
  options?: { skipProgression?: boolean }
): BacklogItem[] {
  const existing = readBacklogItems(userId);
  const byChapter = new Map<string, BacklogItem>();
  for (const item of existing) {
    if (item?.chapterId) byChapter.set(item.chapterId, item);
  }
  for (const incoming of newItems) {
    if (!incoming?.chapterId) continue;
    const prev = byChapter.get(incoming.chapterId);
    if (prev) {
      byChapter.set(incoming.chapterId, {
        ...prev,
        difficulty: incoming.difficulty || prev.difficulty,
        estimatedHours: incoming.estimatedHours || prev.estimatedHours,
        status: prev.status === 'completed' ? 'completed' : incoming.status || prev.status,
      });
    } else {
      byChapter.set(incoming.chapterId, incoming);
    }
  }
  const merged = Array.from(byChapter.values());
  saveBacklogItems(merged, userId, options);
  return merged;
}

export function getScopedBacklogItemsForPlan(
  allItems: BacklogItem[],
  plan?: StudentPlan | null,
  completedIds?: string[]
): BacklogItem[] {
  if (!plan) return [];
  const planChapterIds = getPlanChapterIdSet(plan);
  if (planChapterIds.size === 0) return [];

  const completedSet = new Set(completedIds || []);
  const byChapter = new Map<string, BacklogItem>();
  for (const item of allItems) {
    if (item?.chapterId && planChapterIds.has(item.chapterId)) {
      byChapter.set(item.chapterId, item);
    }
  }

  // Ensure every chapter selected in the active plan appears exactly once with accurate completion state
  for (const chId of planChapterIds) {
    if (!byChapter.has(chId)) {
      const resolved = resolveChapterById(chId);
      const isDone = completedSet.has(chId);
      byChapter.set(chId, {
        id: `item-${chId}`,
        chapterId: chId,
        subject: (resolved?.subject || 'Physics') as any,
        topic: resolved?.title || chId,
        estimatedHours: 5,
        hoursSpent: isDone ? 5 : 0,
        difficulty: 'medium',
        status: isDone ? 'completed' : 'not_started',
        confidence: 'medium',
        examRelevance: 'high',
        prerequisites: [],
        createdAt: plan?.createdAt || new Date().toISOString(),
      });
    }
  }

  return Array.from(byChapter.values());
}

export function addBacklogItem(item: BacklogItem, userId?: string): BacklogItem[] {
  const items = readBacklogItems(userId);
  const existingIdx = items.findIndex((i) => i.chapterId === item.chapterId);
  const updated =
    existingIdx >= 0
      ? items.map((i, idx) => (idx === existingIdx ? { ...i, ...item } : i))
      : [item, ...items];
  saveBacklogItems(updated, userId);
  return updated;
}

export function updateBacklogItem(id: string, updates: Partial<BacklogItem>, userId?: string): BacklogItem[] {
  const items = readBacklogItems(userId);
  const updated = items.map((item) => {
    if (item.id === id) {
      const wasCompleted = item.status === 'completed';
      const isNowCompleted = updates.status === 'completed';

      const merged = { ...item, ...updates };

      // If transitioning to completed, auto-schedule spaced revisions & award completion XP
      if (!wasCompleted && isNowCompleted) {
        merged.completedAt = new Date().toISOString();
        const newRevisions = generateSpacedRevisions(merged.chapterId, new Date());
        saveSpacedRevisions([...readSpacedRevisions(userId), ...newRevisions], userId);

        const chapterRes = recordAcademicAction({
          type: 'complete_chapter',
          chapterId: merged.chapterId,
        }, userId);
        const backlogRes = recordAcademicAction({
          type: 'clear_backlog_item',
          chapterId: merged.chapterId,
        }, userId);
        if (typeof window !== 'undefined') {
          if (chapterRes) {
            window.dispatchEvent(
              new CustomEvent('backlogos-academic-achievement', { detail: chapterRes })
            );
          }
          if (backlogRes) {
            window.dispatchEvent(
              new CustomEvent('backlogos-academic-achievement', { detail: backlogRes })
            );
          }
        }
      }

      return merged;
    }
    return item;
  });

  saveBacklogItems(updated, userId);
  return updated;
}

export function deleteBacklogItem(id: string, userId?: string): BacklogItem[] {
  const items = readBacklogItems(userId);
  const updated = items.filter((item) => item.id !== id);
  saveBacklogItems(updated, userId);
  return updated;
}

// ----------------------------------------------------------------------
// SMART DAILY PLAN STORAGE
// ----------------------------------------------------------------------

export function readSmartDailyPlan(userId?: string): SmartDailyPlan | null {
  try {
    const raw = getStoredItem(DAILY_PLAN_KEY, userId);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSmartDailyPlan(plan: SmartDailyPlan | null, userId?: string) {
  if (!plan) {
    removeStoredItem(DAILY_PLAN_KEY, userId);
    return;
  }
  setStoredItem(DAILY_PLAN_KEY, JSON.stringify(plan), userId);
}

// ----------------------------------------------------------------------
// MISSED DAY RECOVERY STORAGE
// ----------------------------------------------------------------------

export function readMissedDayRecovery(userId?: string): MissedDayRecoveryPlan | null {
  try {
    const raw = getStoredItem(RECOVERY_PLAN_KEY, userId);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveMissedDayRecovery(plan: MissedDayRecoveryPlan | null, userId?: string) {
  if (!plan) {
    removeStoredItem(RECOVERY_PLAN_KEY, userId);
    return;
  }
  setStoredItem(RECOVERY_PLAN_KEY, JSON.stringify(plan), userId);
}

// ----------------------------------------------------------------------
// SPACED REVISIONS STORAGE
// ----------------------------------------------------------------------

export function readSpacedRevisions(userId?: string): SpacedRevision[] {
  try {
    const raw = getStoredItem(REVISIONS_KEY, userId);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((r): r is SpacedRevision => Boolean(r && typeof r === 'object'))
      : [];
  } catch {
    return [];
  }
}

export function saveSpacedRevisions(revisions: SpacedRevision[], userId?: string) {
  setStoredItem(REVISIONS_KEY, JSON.stringify(revisions), userId);
}

export function completeSpacedRevision(revisionId: string, confidence: 'strong' | 'shaky' | 'forgotten' = 'strong', userId?: string) {
  const revisions = readSpacedRevisions(userId);
  const updated = revisions.map((rev) => {
    if (rev.id === revisionId) {
      return {
        ...rev,
        status: 'completed' as const,
        completedDate: new Date().toISOString().split('T')[0],
        retentionConfidence: confidence,
      };
    }
    return rev;
  });
  saveSpacedRevisions(updated, userId);

  const revRes = recordAcademicAction({
    type: 'complete_revision',
    revisionId,
  }, userId);
  if (revRes && typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('backlogos-academic-achievement', { detail: revRes })
    );
  }

  return updated;
}

// ----------------------------------------------------------------------
// BACKLOG RECOVERY MODE TOGGLE
// ----------------------------------------------------------------------

export function readRecoveryModeActive(userId?: string): boolean {
  try {
    return getStoredItem(RECOVERY_MODE_ACTIVE_KEY, userId) === 'true';
  } catch {
    return false;
  }
}

export function setRecoveryModeActive(active: boolean, userId?: string) {
  setStoredItem(RECOVERY_MODE_ACTIVE_KEY, active ? 'true' : 'false', userId);
}

// ----------------------------------------------------------------------
// VERIFIED TASKS STORAGE (Roadmap Quiz Verifications)
// ----------------------------------------------------------------------

export function readVerifiedTasks(userId?: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const uid = userId || getActiveUserId();
    const raw = window.localStorage.getItem(`backlogos_verified_tasks_${uid || 'guest'}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function saveVerifiedTasks(ids: string[], userId?: string): string[] {
  const unique = Array.from(new Set(ids.filter((v): v is string => typeof v === 'string')));
  if (typeof window === 'undefined') return unique;
  try {
    const uid = userId || getActiveUserId();
    window.localStorage.setItem(
      `backlogos_verified_tasks_${uid || 'guest'}`,
      JSON.stringify(unique)
    );
  } catch {
    // ignore storage errors
  }
  return unique;
}

// ----------------------------------------------------------------------
// TOTAL LOGGED-IN TIME TRACKER (Accumulated Active Seconds)
// ----------------------------------------------------------------------

export function readLoggedInSeconds(userId?: string): number {
  try {
    const raw = getStoredItem(LOGGED_IN_SECONDS_KEY, userId);
    if (!raw) return 0;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

export function saveLoggedInSeconds(seconds: number, userId?: string): number {
  const safeSeconds = Math.max(0, Math.floor(Number(seconds) || 0));
  setStoredItem(LOGGED_IN_SECONDS_KEY, String(safeSeconds), userId);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('backlogos-session-time-updated', {
        detail: { seconds: safeSeconds, userId },
      })
    );
  }
  return safeSeconds;
}

export function addLoggedInSeconds(deltaSeconds: number, userId?: string): number {
  const safeDelta = Math.max(0, Math.floor(Number(deltaSeconds) || 0));
  const current = readLoggedInSeconds(userId);
  if (safeDelta === 0) return current;
  return saveLoggedInSeconds(current + safeDelta, userId);
}

