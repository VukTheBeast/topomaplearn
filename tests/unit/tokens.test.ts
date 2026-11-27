// P3-1 and P3-3 (approved 2026-11-27): exact token values, and WCAG contrast of every pairing in use.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { HILLSHADE_OPACITY, HILLSHADE_FLOOR } from '../../src/terrain/map2d.ts';

const css = readFileSync(new URL('../../src/styles/tokens.css', import.meta.url), 'utf8');
const block = (re: RegExp): Record<string, string> => Object.fromEntries([...css.match(re)![1]!.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6}|[\d.]+)\b/g)].map((m) => [m[1]!, m[2]!]));
const light = block(/:root \{([\s\S]*?)\n\}/);
const dark = { ...light, ...block(/:root\[data-theme="dark"\] \{([\s\S]*?)\n\}/) };

describe('approved token values', () => {
  const P3_3 = {
    light: { 'ink-3': '#6A706B', 'rule-strong': '#8A806C', 'water-fill-strong': '#B9D3E3', 'signal-tint': '#F6DCE6', 'correct-tint': '#DDEBE2', 'incorrect-tint': '#F3E0D3', 'contour-2': '#9E6C3F' },
    dark: { 'ink-3': '#9A958B', 'rule-strong': '#6B746F', 'water-fill-strong': '#27455A', 'signal-tint': '#3D1A28', 'correct-tint': '#1C3328', 'incorrect-tint': '#3A2618', sheet: '#1C2220', panel: '#232A27' },
  };
  for (const [theme, vals] of Object.entries(P3_3)) for (const [k, v] of Object.entries(vals)) {
    it(`${theme} --${k} = ${v}`, () => expect((theme === 'light' ? light : dark)[k]?.toUpperCase()).toBe(v.toUpperCase()));
  }
  it('--fs-label 13px / --lh-label 18px', () => expect(css).toMatch(/--fs-label: 13px; --lh-label: 18px;/));
  it('P3-1: hillshade opacity 0.2 and floor 0.6, in tokens and in the renderer', () => {
    expect(+light['hillshade-opacity']).toBe(0.2); expect(+light['hillshade-floor']).toBe(0.6);
    expect(HILLSHADE_OPACITY).toBe(0.2); expect(HILLSHADE_FLOOR).toBe(0.6);
  });
});

const lum = (h: string) => { const n = parseInt(h.slice(1), 16); const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }) as [number, number, number]; return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const cr = (a: string | undefined, b: string | undefined) => { const x = lum(a!), y = lum(b!); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
// [fg, bg, minimum, use] — from the prototype's contrast.mjs
const PAIRS: [string, string, number, string][] = [
  ['ink', 'paper', 4.5, 'body text'], ['ink', 'sheet', 4.5, 'panel text'], ['ink', 'panel', 4.5, 'map margin text'],
  ['ink-2', 'paper', 4.5, 'secondary text'], ['ink-2', 'sheet', 4.5, 'secondary text on sheet'], ['ink-2', 'panel', 4.5, 'captions on panel'],
  ['ink-3', 'sheet', 4.5, 'placeholder text'], ['ink-3', 'paper', 4.5, 'disabled-but-readable text'],
  ['contour', 'paper', 4.5, 'contour labels'], ['contour', 'sheet', 4.5, 'module numbers'],
  ['water', 'paper', 4.5, 'water labels'], ['water', 'water-fill', 3, 'coastline on sea'],
  ['signal', 'paper', 4.5, 'signal labels'], ['signal', 'sheet', 4.5, 'task box'], ['signal', 'signal-tint', 3, 'selected option border'],
  ['correct', 'sheet', 4.5, 'feedback'], ['correct', 'correct-tint', 4.5, 'feedback title on tint'], ['incorrect', 'sheet', 4.5, 'feedback'], ['incorrect', 'incorrect-tint', 4.5, 'feedback title on tint'],
  ['focus', 'paper', 3, 'focus ring'], ['focus', 'sheet', 3, 'focus ring on sheet'],
  ['rule-strong', 'sheet', 3, 'control borders'], ['rule-strong', 'paper', 3, 'slider track'],
  ['contour-2', 'paper', 3, 'intermediate contours'], ['forest', 'paper', 3, 'vegetation symbols'],
  ['paper', 'ink', 4.5, 'primary button text'], ['ink', 'water-fill-strong', 4.5, 'labels over flooded area'],
];
describe('WCAG contrast (light theme ships; dark is held back by P3-8)', () => {
  for (const [f, b, min, use] of PAIRS) it(`${f} on ${b} ≥ ${min} (${use})`, () => expect(cr(light[f], light[b])).toBeGreaterThanOrEqual(min));
  for (const [f, b, min, use] of PAIRS) it(`dark: ${f} on ${b} ≥ ${min} (${use})`, () => expect(cr(dark[f], dark[b])).toBeGreaterThanOrEqual(min));
});

// P3-1: intermediate contours ≥ 3:1 over the real map background (paper × hillshade at 20 %, floor 0.6).
describe('P3-1 contour contrast over relief shading', () => {
  it('worst case (darkest allowed shade) stays ≥ 3:1', () => {
    const paper = parseInt(light.paper!.slice(1), 16);
    const shade = 1 - HILLSHADE_OPACITY + HILLSHADE_OPACITY * HILLSHADE_FLOOR; // multiply blend at the floor
    const ch = [(paper >> 16) & 255, (paper >> 8) & 255, paper & 255].map((v) => Math.round(v * shade));
    const bg = `#${ch.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    expect(cr(light['contour-2'], bg)).toBeGreaterThanOrEqual(3);
  });
});
