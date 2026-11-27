// D7 (local progress only) and D8 (mastery, no gamification).
import { describe, it, expect, beforeEach, vi } from 'vitest';

const mem = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: unknown) => mem.set(k, String(v)), removeItem: (k: string) => mem.delete(k) });
const P = await import('../../src/progress.ts');

describe('local progress', () => {
  beforeEach(() => mem.clear());
  it('starts empty and not started', () => { expect(P.readAll()).toEqual({ version: 1, lessons: {} }); expect(P.lessonStatus('x')).toBe('not-started'); });
  it('saves a versioned record and merges answers', () => {
    P.saveLesson('x', { step: 'a', answers: { q1: { ok: true } } });
    P.saveLesson('x', { step: 'b', answers: { q2: { ok: false } } });
    const r = P.getLesson('x')!;
    expect(r.step).toBe('b'); expect(Object.keys(r.answers)).toEqual(['q1', 'q2']);
    expect(JSON.parse(mem.get('topo.progress.v1')!).version).toBe(1);
    expect(P.lessonStatus('x')).toBe('in-progress');
  });
  it('marks complete', () => { P.saveLesson('x', { completedAt: 'now' }); expect(P.lessonStatus('x')).toBe('complete'); });
  it('records no streaks, points or leaderboards (D8)', () => {
    P.saveLesson('x', { step: 'a' });
    expect(JSON.stringify(P.readAll())).not.toMatch(/streak|points|score|rank/i);
  });
  it('ignores a record from another version', () => { mem.set('topo.progress.v1', JSON.stringify({ version: 99, lessons: { x: {} } })); expect(P.readAll().lessons).toEqual({}); });
  it('survives unreadable storage', () => { mem.set('topo.progress.v1', '{broken'); expect(P.readAll().lessons).toEqual({}); });
  it('mastery counts first-try answers per objective', () => {
    const m = P.mastery({ answers: { a: { firstOk: true }, b: { firstOk: false }, c: { firstOk: true } } }, [{ id: 'a', objective: 'O1' }, { id: 'b', objective: 'O1' }, { id: 'c', objective: 'O2' }]);
    expect(m.score).toBeCloseTo(2 / 3); expect(m.perObjective.O1).toEqual({ n: 2, ok: 1 }); expect(m.threshold).toBe(0.8);
  });
  it('clearAll deletes everything', () => { P.saveLesson('x', {}); P.clearAll(); expect(mem.size).toBe(0); });
});
