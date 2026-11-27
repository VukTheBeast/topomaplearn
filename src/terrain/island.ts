// The synthetic teaching island (D-P10: synthetic terrain for parts 1–3). One grid per session,
// shared by every figure, so 2D, 3D, profiles and answers always agree (D-P11).
import { makeIsland, type ElevationGrid } from './engine.ts';

let island: ElevationGrid | null = null;
export function getIsland(): ElevationGrid {
  if (!island) island = makeIsland();
  return island;
}
