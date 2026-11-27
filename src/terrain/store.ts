// Minimal shared state for linked views. Every view reads the same state,
// so the pin, parameters and highlights are always identical across 2D, 3D and profile.
import type { Pt } from './engine.ts';

export type Segment = { a: Pt; b: Pt };
export type RouteView = { id: string; pts: Pt[]; label?: string; labelAt?: Pt; active?: boolean; progress?: number | null };
export type HotspotView = { id: string; label: string; x: number; y: number; state?: 'correct' | 'incorrect' | null };
export type AnnotationView = { x: number; y: number; dx?: number; dy?: number; text: string; signal?: boolean };
export type Drop = { path: { x: number; y: number; z: number }[] };

/** State of a linked figure. Content sets a subset (FigureState in the lesson schema); views add the rest. */
export type ViewState = {
  interval: number;
  indexEvery?: number;
  water: number;
  contourMode?: 'all' | 'history' | 'none';
  hillshade?: boolean;
  labels?: boolean;
  names?: boolean;
  waterName?: boolean;
  showShoreline?: boolean;
  spotHeights?: boolean;
  stream?: boolean;
  tint?: boolean;
  sunAz?: number;
  tilt?: number;
  azimuth?: number;
  ve?: number;
  tool?: 'pin' | 'slice' | 'rain' | 'none';
  hoverPin?: boolean;
  pin?: Pt | null;
  slice?: Segment | null;
  drops?: Drop[];
  highlightLevels?: number[];
  dimOthers?: boolean;
  routes?: RouteView[];
  hotspots?: HotspotView[];
  annotations?: AnnotationView[];
  selected?: string[];
};

export type Store = {
  get(): ViewState;
  set(patch: Partial<ViewState>): void;
  subscribe(f: (s: ViewState) => void): () => void;
};

export function createStore(initial: ViewState): Store {
  let state: ViewState = { ...initial };
  const subs = new Set<(s: ViewState) => void>();
  let queued = false;
  const flush = () => { queued = false; for (const f of subs) f(state); };
  return {
    get: () => state,
    set(patch) { state = { ...state, ...patch }; if (!queued) { queued = true; requestAnimationFrame(flush); } },
    subscribe(f) { subs.add(f); return () => { subs.delete(f); }; },
  };
}
