# Topo

A visual-first platform for learning to read topographic maps: contour lines, landforms, scale and the compass, taught with an interactive terrain that is always shown as a 3D hill and a map at the same time. For hikers, outdoor beginners, students and geography fans, on phones and desktops, in English, Serbian Cyrillic and Serbian Latin.

**Status: milestone 1 of the production frontend, on a feature branch. Not published, not deployed.** It contains the app shell, the homepage hero and the pilot lesson 2.1 "Understanding contour lines". Content is a draft: Serbian is unreviewed and several facts still need sources (see `docs/DECISIONS.md`).

## Run it

Node 22 or later.

```
npm install
npm run dev          # http://localhost:5173
npm run build        # production build in dist/
npm run preview      # serve dist/ on http://localhost:4173
```

URLs carry the language: `/en/…`, `/sr/…` (Serbian Cyrillic), `/sr-latn/…` (Serbian Latin). `/` sends the reader to their saved or browser language. Lesson steps have deep links, for example `/en/learn/contour-lines#raise`.

Hosting needs one rule: rewrite unknown paths to `/index.html` (single-page app). No hosting is set up.

## Tests

```
npm test             # unit tests (Vitest): terrain, transliteration, tokens and contrast, progress, content
npm run test:content # lesson content against the schema, plus consistency checks
npm run build && npm run test:e2e   # end-to-end in Chromium (Playwright), about 6 minutes
SKIP_MATRIX=1 npm run test:e2e      # without the 120-page route × viewport × language matrix
npm run i18n:latin   # every Serbian string with its generated Latin form, for the Serbian reviewer
```

The end-to-end suite needs Playwright with Chromium. It is pre-installed in the build container and is not a project dependency.

## How it is built

| Part | Where | Notes |
|---|---|---|
| Build | Vite 6, plain JavaScript ES modules | Pages and three.js are separate chunks loaded on demand |
| Routing | `src/router.js` | `/{lang}/{section}`; links work without page reloads |
| Shell | `src/ui/shell.js` | Five sections (Learn, Practice, Explore, Library, Me): bottom bar on phones, top bar from 600 px |
| Terrain | `src/terrain/` | One synthetic elevation grid (`engine.js`) shared by the 2D map (Canvas + SVG), the 3D view (three.js) and the profiles |
| 3D | `src/terrain/terrain3d.js` | Only ever imported dynamically. Phones load it when the reader asks; without WebGL every task works on the map |
| Lessons | `content/lessons/*.json` | Structured data (D11), validated by `content/schema/lesson.schema.json` |
| Lesson player | `src/pages/lesson.js` | Knows step types, item kinds and task kinds, not lesson content |
| Languages | `src/i18n/` | Serbian is written in Cyrillic; Latin is generated (`translit.js`); `[[…]]` marks text that is never transliterated |
| Progress | `src/progress.js` | One versioned record in `localStorage` (D7). Mastery, no streaks or points (D8) |
| Design tokens | `src/styles/tokens.css` | The approved Field Atlas tokens (P3-1, P3-3) |

More detail: `docs/ARCHITECTURE.md`. Decisions this build relies on, and the ones still open: `docs/DECISIONS.md`.

## Licences of included work

- Source Serif 4, Source Sans 3, Source Code Pro (Adobe), SIL Open Font License 1.1: `src/assets/fonts/*.OFL.txt`
- three.js 0.170.0, MIT: `licenses/three.LICENSE`
