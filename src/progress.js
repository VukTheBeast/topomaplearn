// Local progress (D7 approved 2026-11-27: local only for now; accounts in V2).
// One versioned record in localStorage so the D-P7 transfer (design only) can export it later.
// D8 (approved): mastery-based. No streaks, points or leaderboards are recorded.
// Storage can be unavailable (private mode, blocked site data): every call fails soft and the
// lesson still works for the session.
import { PROGRESS } from './config.js';

const KEY = `${PROGRESS.storageKey}.v${PROGRESS.version}`;
const empty = () => ({ version: PROGRESS.version, lessons: {} });

export function readAll() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const data = JSON.parse(raw);
    return data?.version === PROGRESS.version && data.lessons ? data : empty();
  } catch { return empty(); }
}
function writeAll(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch { return false; }
}

/** { step, answers, startedAt, updatedAt, completedAt? } or null */
export function getLesson(id) { return readAll().lessons[id] ?? null; }

export function saveLesson(id, patch) {
  const all = readAll();
  const now = new Date().toISOString();
  const prev = all.lessons[id] ?? { startedAt: now, answers: {} };
  all.lessons[id] = { ...prev, ...patch, answers: { ...prev.answers, ...(patch.answers || {}) }, updatedAt: now };
  writeAll(all);
  return all.lessons[id];
}

export function resetLesson(id) {
  const all = readAll();
  delete all.lessons[id];
  writeAll(all);
}

export function clearAll() { try { localStorage.removeItem(KEY); } catch { /* nothing stored */ } }

/**
 * Status for Learn: not-started | in-progress | complete.
 * "Complete" means the last step was reached. Mastery (D-P5: 80 % and objective coverage) is
 * provisional and only reported, never used to lock anything.
 */
export function lessonStatus(id) {
  const p = getLesson(id);
  if (!p) return 'not-started';
  return p.completedAt ? 'complete' : 'in-progress';
}

/** Share of scored items answered correctly on the first try, per objective. */
export function mastery(record, items) {
  const per = {};
  for (const { id, objective } of items) {
    const a = record?.answers?.[id];
    per[objective] ??= { n: 0, ok: 0 };
    per[objective].n += 1;
    if (a?.firstOk) per[objective].ok += 1;
  }
  const n = Object.values(per).reduce((s, o) => s + o.n, 0);
  const ok = Object.values(per).reduce((s, o) => s + o.ok, 0);
  return { score: n ? ok / n : 0, perObjective: per, threshold: PROGRESS.masteryThreshold };
}
