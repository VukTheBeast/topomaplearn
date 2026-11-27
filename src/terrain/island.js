// The synthetic teaching island (D-P10: synthetic terrain for parts 1–3). One grid per session,
// shared by every figure, so 2D, 3D, profiles and answers always agree (D-P11).
import { makeIsland } from './engine.js';

let island = null;
export function getIsland() {
  if (!island) island = makeIsland();
  return island;
}
