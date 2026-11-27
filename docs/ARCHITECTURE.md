# Architecture

Milestone 1 · 2026-11-27. Started from the approved Phase 3 prototype: the terrain engine, 2D map, 3D view, profile chart and styles are carried over, with the fixes listed in `DECISIONS.md`. First built on Vite and plain JavaScript, then moved to Astro and TypeScript the same day, before milestone 2 (Vuk's decision, 2026-11-27), to match `production-build-plan.md`.

## Why this stack

| Choice | Why |
|---|---|
| Astro 7, static output | Every page is prerendered HTML in each language, so text, navigation and the lesson's start step are there before any script runs, and without one. Astro adds what production needs: hashed files, code splitting, a content layer with schema validation, a dev server |
| Astro 7.4.12, not 5 | The build plan named Astro 5. Astro 5.18 has open security advisories (one critical, several XSS); 7.4.12 has none (`npm audit`: 0 vulnerabilities). 7.4.12 was the newest release at least two weeks old |
| TypeScript, `strict` | `npm run check` (astro check) runs in CI over every `.astro`, `.ts`, script and test file: 0 errors |
| No UI framework | The heavy work is canvas, SVG and WebGL, which a framework would not help with. Pages are plain TypeScript "islands" over prerendered markup |
| Zod content schema | D11. One schema (`src/content/lesson-schema.ts`) validates lessons in the content collection at build time, drives the content checker and the lesson types, and generates the JSON Schemas in `content/schema/` for editors |
| three.js 0.170.0 from npm | Imported dynamically only; its own chunk, 126 KB gzipped. Same version as the tested prototype |
| No backend | D7: progress is local only |

Not adopted from the build plan yet: per-language YAML lesson files, `tokens.json` with generated CSS, cascade layers, pnpm, ESLint and Prettier. Each is a separate change that does not depend on this one; lessons stay one JSON file with `{en, sr}` text until content authoring starts in earnest.

## Source layout

```
astro.config.mjs        static output, directory URLs
src/pages/              index.astro (language redirect), 404.astro, [lang]/… (one file per route)
src/layouts/Base.astro  <head>, hreflang links, the shell around a view
src/views/              pure page renderers: home, learn, lesson, section, info, me, not-found
src/islands/            browser code per page: boot (shell), home, learn, lesson (the player), me, not-found
src/content.config.ts   the lessons content collection
src/content/            lesson-schema.ts, data-schema.ts (Zod), check.ts (consistency rules), json-schemas.ts
src/paths.ts            /{lang}/{path} URLs, the list of page paths
src/config.ts           languages (D4 open), breakpoints, progress settings, open decisions
src/i18n/               translit.ts (Cyrillic → Latin), strings.ts (UI catalogue), index.ts (L, t, num, withLang)
src/ui/                 shell, icons, glossary term cards, map margin, search, wordmark
src/terrain/            engine (grid maths), island (shared grid), store, map2d, terrain3d (lazy), twin, profile, minis
src/progress.ts         local progress record
src/styles/             tokens.css (approved), base, components, pages (from the prototype), app.css (additions)
content/                curriculum.json, glossary.json, sources.json, lessons/*.json, schema/ (generated)
scripts/                validate-content.ts, build-schemas.ts, export-latin.ts (run with Node's built-in TypeScript)
tests/unit/             Vitest
tests/e2e/              run.cjs (Playwright end-to-end), weight.cjs (page weight)
```

## A page

Each route is an `.astro` file that renders a view inside `withLang(lang, …)` and hands the HTML to `Base.astro`:

```astro
const { title, html } = withLang(code, () => ({ title: view.title(), html: view.render() }));
<Base lang={code} path="learn" title={title} html={html}>
  <script> import { boot } from '…/islands/boot.ts'; boot(); hydrateLearn(…); </script>
</Base>
```

- **Views** (`src/views/*.ts`) export `{ chrome, title(p), section(p), render(p) }`. `render` is pure and synchronous, so it can run at build time, and the same template functions are reused in the browser where a page redraws part of itself (the lesson panel, the Learn status chips, the Me list).
- **Islands** (`src/islands/*.ts`) take over the prerendered markup: figures, progress from `localStorage`, the lesson player. `boot()` runs first on every page: it sets the language from `<html lang>` and wires the shell (language switch, skip link, search, glossary terms).
- **Data for an island** is embedded in the page as `<script type="application/json">` (the lesson and the source register on the lesson page), so the player does not bundle lesson content and works for any lesson in the collection.
- Navigation is ordinary page loads. The language switch goes to the same page in the other language and remembers the choice.
- `chrome: 'lesson'` gives a page the whole screen without the app navigation (lesson-experience.md: a lesson is a focused space).

## The lesson player

`content/lessons/contour-lines.json` holds the lesson; `src/pages/[lang]/learn/[slug].astro` makes one page per lesson and language from the content collection. Each step has a type (`start`, `predict`, `explore`, `explain`, `worked`, `practice`, `misconception`, `deeper`, `transfer`, `check`, `summary`), a figure (`view`, `state`, `controls`, `profile`) and optionally a task or an item.

- **Figure state** is merged over the lesson's `figureDefaults` and written to the shared store; the 2D map, the 3D view and the profile all redraw from it.
- **Tasks** (`water-levels`, `tilt-zero`, `intervals-tried`, `walk-both`, `rain-zones`, `slice-min`) block Next until done. `tilt-zero` falls back to a map explanation when there is no 3D.
- **Items** (`choice`, `numeric`, `hotspot`, `profile-match`) give feedback per wrong answer and record whether the first try was right.
- **Text** uses `{{t:term}}` for glossary terms, `[S01]` for sources and `[[…]]` for text that must not be transliterated.

Adding a lesson means writing a JSON file; the page and its three language versions follow from the collection. A new interaction means a new task or item kind in the player and the schema.

## Content checks

`src/content/lesson-schema.ts` and `data-schema.ts` are strict Zod schemas: unknown fields fail. Cross-field rules a schema cannot express live in `src/content/check.ts`: unique step ids, start and summary steps, every objective practised by at least one item, glossary terms and sources that resolve, hotspot and choice answers that exist, route references, only `<b>`, `<i>` and `<span class="data">` inside text. They run in `npm run test:content`, in the unit tests and in CI. The JSON Schemas in `content/schema/` are generated from the Zod schemas; a unit test fails if they are out of date.

## Languages

Serbian strings are written once, in Cyrillic. `localize()` returns English, Cyrillic (with `[[ ]]` marks removed) or Latin (generated by `cyrToLat`, marks kept verbatim). At build time each page renders inside `withLang()`; in the browser the language comes from `<html lang>`. Unit tests check that every string has both languages, that the Latin output has no Cyrillic left, that `{variables}` match, and that marks are balanced. `npm run i18n:latin` writes all Serbian strings with their Latin forms to a table for the reviewer. Each page links its other language versions with `hreflang`.

## 3D loading

- Desktop (≥ 1024 px): the hero and lessons load 3D straight away, beside the map.
- Phones and tablets: the map only. "See in 3D" or "Load 3D view" loads it.
- No WebGL: 3D is never requested; the view says it is not available and every task works on the map.

The end-to-end suite checks all three by watching network requests.

## Performance (measured 2026-11-27, Chromium, production build)

First visit, empty cache, every requested file gzip-compressed as a static host would serve it (`npm run test:weight`):

| Page | Phone 390 px | Desktop 1440 px |
|---|---|---|
| Home | 266 KB (35 KB JS, no 3D) | 391 KB (161 KB JS, 3D 126 KB) |
| Lesson 2.1 | 283 KB (41 KB JS, no 3D) | 409 KB (167 KB JS, 3D 126 KB) |

About the same as the Vite build (269, 396, 287 and 415 KB). Fonts are the largest part of every page. The build plan's budget of 250 KB for a phone lesson before 3D is not met yet (283 KB); subsetting or deferring the italic and Cyrillic font files is the obvious next step.

Not yet measured: frame rate and memory on real phones (the condition on P3-4), and load times on a throttled connection.
