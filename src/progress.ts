// Local progress (D7 approved 2026-11-27: local only for now; accounts in V2).
// One versioned record in localStorage so the D-P7 transfer (design only) can export it later.
// D8 (approved): mastery-based. No streaks, points or leaderboards are recorded.
// Storage can be unavailable (private mode, blocked site data): every call fails soft and the
// lesson still works for the session.
import { PROGRESS } from './config.ts';

/** An item's answer. A prediction saved for later steps (item.saveAs) is stored as a plain string. */
export type Answer = { firstOk?: boolean; ok?: boolean; tries?: number; done?: boolean; value?: string; raw?: string };
export type LessonRecord = { step?: string | null; answers: Record<string, Answer | string>; startedAt: string; updatedAt?: string; completedAt?: string };
export type ProgressData = { version: number; lessons: Record<string, LessonRecord> };
export type LessonStatus = 'not-started' | 'in-progress' | 'complete';
export type Mastery = { score: number; perObjective: Record<string, { n: number; ok: number }>; threshold: number };

const KEY = `${PROGRESS.storageKey}.v${PROGRESS.version}`;
const empty = (): ProgressData => ({ version: PROGRESS.version, lessons: {} });

export function readAll(): ProgressData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const data = JSON.parse(raw) as Partial<ProgressData> | null;
    return data?.version === PROGRESS.version && data.lessons ? (data as ProgressData) : empty();
  } catch { return empty(); }
}
function writeAll(data: ProgressData): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch { return false; }
}

export function getLesson(id: string): LessonRecord | null { return readAll().lessons[id] ?? null; }

export function saveLesson(id: string, patch: Partial<LessonRecord>): LessonRecord {
  const all = readAll();
  const now = new Date().toISOString();
  const prev: LessonRecord = all.lessons[id] ?? { startedAt: now, answers: {} };
  const next: LessonRecord = { ...prev, ...patch, answers: { ...prev.answers, ...(patch.answers || {}) }, updatedAt: now };
  all.lessons[id] = next;
  writeAll(all);
  return next;
}

export function resetLesson(id: string): void {
  const all = readAll();
  delete all.lessons[id];
  writeAll(all);
}

export function clearAll(): void { try { localStorage.removeItem(KEY); } catch { /* nothing stored */ } }

/**
 * Status for Learn: not-started | in-progress | complete.
 * "Complete" means the last step was reached. Mastery (D-P5: 80 % and objective coverage) is
 * provisional and only reported, never used to lock anything.
 */
export function lessonStatus(id: string): LessonStatus {
  const p = getLesson(id);
  if (!p) return 'not-started';
  return p.completedAt ? 'complete' : 'in-progress';
}

/** Share of scored items answered correctly on the first try, per objective. */
export function mastery(record: Pick<LessonRecord, 'answers'> | null | undefined, items: { id: string; objective: string }[]): Mastery {
  const per: Record<string, { n: number; ok: number }> = {};
  for (const { id, objective } of items) {
    const a = record?.answers?.[id];
    const o = (per[objective] ??= { n: 0, ok: 0 });
    o.n += 1;
    if (typeof a === 'object' && a.firstOk) o.ok += 1;
  }
  const n = Object.values(per).reduce((s, o) => s + o.n, 0);
  const ok = Object.values(per).reduce((s, o) => s + o.ok, 0);
  return { score: n ? ok / n : 0, perObjective: per, threshold: PROGRESS.masteryThreshold };
}
