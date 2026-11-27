// Lesson content schema (D11). This Zod schema is the single source of truth: Astro validates
// every lesson in the content collection against it at build time, the content checker
// (scripts/validate-content.ts) uses it, and content/schema/lesson.schema.json is generated
// from it for editors (npm run content:schema). Lesson types are inferred from it.
import { z } from 'zod';

/** A localised text. Serbian is authored in Cyrillic (canonical); Latin is generated (D-P6). */
export const Text = z.strictObject({
  en: z.string().min(1),
  sr: z.string().min(1).describe('Serbian, Cyrillic (canonical)'),
});

export const Point = z.object({ x: z.number(), y: z.number() }).describe('Metres on the terrain grid, origin south-west.');
const Segment = z.object({ a: Point, b: Point });

export const FigureState = z.strictObject({
  interval: z.union([z.literal(10), z.literal(20), z.literal(50), z.literal(100)]),
  indexEvery: z.number().int().min(0),
  water: z.number().min(0),
  contourMode: z.enum(['all', 'history', 'none']),
  hillshade: z.boolean(),
  labels: z.boolean(),
  names: z.boolean(),
  waterName: z.boolean(),
  showShoreline: z.boolean(),
  tilt: z.number().min(0).max(60),
  azimuth: z.number(),
  ve: z.number().min(1),
  tool: z.enum(['pin', 'slice', 'rain', 'none']),
  pin: Point.nullable(),
  slice: Segment.nullable(),
  drops: z.array(z.never()).max(0),
  highlightLevels: z.array(z.number()),
  dimOthers: z.boolean(),
  routes: z.array(z.strictObject({ ref: z.string(), active: z.boolean().optional() })),
  hotspots: z.array(z.strictObject({ id: z.string(), label: z.string(), x: z.number(), y: z.number() })),
  annotations: z.array(z.strictObject({
    x: z.number(), y: z.number(), dx: z.number().optional(), dy: z.number().optional(), text: Text, signal: z.boolean().optional(),
  })),
  stream: z.boolean().describe('Draw the stream. Off when it would give away a valley question.'),
}).partial().describe("Initial state of the linked 2D/3D figure. A step's state is merged over figureDefaults.");

export const Figure = z.strictObject({
  view: z.enum(['auto', 'map', '3d', 'map-inset', 'both'])
    .describe('auto: 3D beside the map on desktop, 3D on phones once loaded. map-inset: map on phones, both on desktop.'),
  state: FigureState.optional(),
  controls: z.array(z.enum(['water', 'tilt', 'interval', 'walk'])).optional(),
  profile: z.enum(['slice', 'routes', 'routes-full']).optional(),
  countLevels: z.boolean().optional(),
  pulseMargin: z.boolean().optional(),
});

const Zone = z.strictObject({ id: z.string(), label: Text, ax: z.number(), ay: z.number(), bx: z.number(), by: z.number(), r: z.number() });
const taskBase = { text: Text, keys: Text.optional() };
export const Task = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('water-levels'), ...taskBase, levels: z.array(z.number()) }),
  z.strictObject({ kind: z.literal('tilt-zero'), ...taskBase, fallback: Text }),
  z.strictObject({ kind: z.literal('intervals-tried'), ...taskBase, n: z.number().int() }),
  z.strictObject({ kind: z.literal('walk-both'), ...taskBase }),
  z.strictObject({ kind: z.literal('rain-zones'), ...taskBase, zones: z.array(Zone) }),
  z.strictObject({ kind: z.literal('slice-min'), ...taskBase, crossings: z.number().int() }),
]);

const ByOption = z.record(z.string(), Text);

export const ChoiceItem = z.strictObject({
  kind: z.literal('choice'),
  objective: z.string().optional(),
  unscored: z.boolean().optional(),
  saveAs: z.string().optional(),
  answer: z.string().optional(),
  options: z.array(z.strictObject({ k: z.string(), label: Text })).min(2),
  after: Text.optional(),
  correct: Text.optional(),
  byOption: ByOption.optional(),
  misconception: z.strictObject({ ifSelf: z.string(), ifSaved: z.record(z.string(), z.string()).optional(), text: Text }).optional(),
}).superRefine((it, ctx) => {
  // An unscored choice (a prediction) needs a follow-up; a scored one needs an answer.
  const need = it.unscored ? (['after'] as const) : (['answer', 'correct', 'objective'] as const);
  for (const k of need) if (it[k] === undefined) ctx.addIssue({ code: 'custom', path: [k], message: `required when unscored is ${!!it.unscored}` });
});

export const NumericItem = z.strictObject({
  kind: z.literal('numeric'),
  objective: z.string(),
  answer: z.number(),
  tol: z.number().min(0),
  unit: z.string(),
  correct: Text,
  wrong: z.array(z.strictObject({ v: z.number(), fb: Text })).optional(),
  generic: Text,
});

export const HotspotItem = z.strictObject({
  kind: z.literal('hotspot'),
  objective: z.string(),
  answer: z.array(z.string()).min(1),
  select: z.number().int().min(1),
  correct: Text,
  byOption: ByOption.optional(),
});

export const ProfileMatchItem = z.strictObject({
  kind: z.literal('profile-match'),
  objective: z.string(),
  line: Segment,
  order: z.array(z.enum(['true', 'mirror', 'uniform'])).length(3)
    .refine((o) => new Set(o).size === 3, 'order must list each option once'),
  answer: z.literal('true'),
  correct: Text,
  byOption: ByOption,
}).describe('Match a line on the map to its cross-section (pilot K7). Options are the true section, its mirror image and an even-slope version with the same heights.');

export const Item = z.discriminatedUnion('kind', [ChoiceItem, NumericItem, HotspotItem, ProfileMatchItem]);

export const STEP_TYPES = ['start', 'predict', 'explain', 'explore', 'worked', 'practice', 'misconception', 'deeper', 'transfer', 'check', 'summary'] as const;

export const Step = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  part: z.number().int().min(1),
  type: z.enum(STEP_TYPES),
  step: z.number().int().min(1).optional().describe('Position inside a worked example'),
  title: Text.optional(),
  body: Text.optional(),
  note: Text.optional().describe('An open content item (e.g. a missing source), shown to reviewers and learners'),
  pending: Text.optional().describe('Content blocked by an open decision'),
  optional: z.boolean().optional(),
  calc: z.boolean().optional(),
  takeaways: z.array(Text).optional(),
  task: Task.optional(),
  item: Item.optional(),
  figure: Figure,
}).superRefine((s, ctx) => {
  if (s.type !== 'start' && !s.title) ctx.addIssue({ code: 'custom', path: ['title'], message: 'every step except start needs a title' });
  if (['practice', 'check', 'predict'].includes(s.type) && !s.item) ctx.addIssue({ code: 'custom', path: ['item'], message: `a ${s.type} step needs an item` });
  if (s.type === 'summary' && !s.takeaways) ctx.addIssue({ code: 'custom', path: ['takeaways'], message: 'a summary needs takeaways' });
});

export const Route = z.strictObject({ pts: z.array(Point).min(2), label: Text, name: Text });

export const Lesson = z.strictObject({
  $schema: z.string().optional(),
  schemaVersion: z.literal(1),
  id: z.string().regex(/^lesson\.[a-z0-9.-]+$/),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  number: z.string(),
  level: z.number().int().min(1).max(3).optional(),
  module: z.string().optional(),
  status: z.strictObject({
    content: z.enum(['draft', 'reviewed', 'published']).optional(),
    serbian: z.enum(['unreviewed', 'reviewed']).optional(),
    note: z.string().optional(),
  }).optional(),
  title: Text,
  summary: Text,
  minutes: z.number().int().min(1),
  terrain: z.literal('island').describe('Which elevation grid the figures use. Only the synthetic island exists (D-P10).'),
  objectives: z.array(z.strictObject({ id: z.string().regex(/^O\d+$/), text: Text })).min(1),
  parts: z.array(z.strictObject({ n: z.number().int().min(1), name: Text })).min(1),
  figureDefaults: FigureState,
  routes: z.record(z.string(), Route).optional(),
  steps: z.array(Step).min(1),
});

export type LText = z.infer<typeof Text>;
export type PointT = z.infer<typeof Point>;
export type FigureStateT = z.infer<typeof FigureState>;
export type TaskT = z.infer<typeof Task>;
export type ItemT = z.infer<typeof Item>;
export type StepT = z.infer<typeof Step>;
export type LessonT = z.infer<typeof Lesson>;
