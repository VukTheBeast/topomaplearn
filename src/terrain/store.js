// Minimal shared state for linked views. Every view reads the same state,
// so the pin, parameters and highlights are always identical across 2D, 3D and profile.
export function createStore(initial) {
  let state = { ...initial };
  const subs = new Set();
  let queued = false;
  const flush = () => { queued = false; for (const f of subs) f(state); };
  return {
    get: () => state,
    set(patch) { state = { ...state, ...patch }; if (!queued) { queued = true; requestAnimationFrame(flush); } },
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
  };
}
