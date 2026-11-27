# Topo

A visual-first platform for learning to read topographic maps: contour lines, landforms, scale and the compass, taught with an interactive terrain that is always shown as a 3D hill and a map at the same time. For hikers, outdoor beginners, students and geography fans, on phones and desktops, in English, Serbian Cyrillic and Serbian Latin.

**Status: milestone 1 of the production frontend, on a feature branch. Not published, not deployed.** It contains the app shell, the homepage hero and the pilot lesson 2.1 "Understanding contour lines". Content is a draft: Serbian is unreviewed and several facts still need sources (see `docs/DECISIONS.md`).

## Run it

Node 22.23.4 or later (Astro 7 requires it).

```
npm install
npm run dev          # http://localhost:4321
npm run build        # 32 prerendered pages in dist/
npm run preview      # serve dist/ on http://localhost:4173
```

URLs carry the language: `/en/…`, `/sr/…` (Serbian Cyrillic), `/sr-latn/…` (Serbian Latin). `/` sends the reader to their saved or browser language. Lesson steps have deep links, for example `/en/learn/contour-lines#raise`.

The build is plain static files. A host needs no rewrite rules; it should serve `dist/404.html` for unknown paths (it redirects `/learn` to `/en/learn` and shows "not found" in the URL's language). No hosting is set up.

## Tests

```
npm run check        # TypeScript, strict, over every .astro and .ts file
npm test             # unit tests (Vitest): terrain, transliteration, tokens and contrast, progress, content
npm run test:content # every content file against its Zod schema, plus consistency checks
npm run build && npm run test:e2e   # end-to-end in Chromium (Playwright), about 5 minutes
SKIP_MATRIX=1 npm run test:e2e      # without the 120-page route × viewport × language matrix
npm run test:weight  # page weight on a first visit, phone and desktop
npm run content:schema   # regenerate content/schema/*.json from the Zod schemas (a unit test checks they match)
npm run i18n:latin   # every Serbian string with its generated Latin form, for the Serbian reviewer
```

The end-to-end suite needs Playwright with Chromium. It is pre-installed in the build container and is not a project dependency.

## How it is built

| Part | Where | Notes |
|---|---|---|
| Build | Astro 7, `output: 'static'`, TypeScript strict | Every page is prerendered HTML in each language; no UI framework |
| Pages | `src/pages/[lang]/…` | One `.astro` file per route; `getStaticPaths` makes the three language versions |
| Views | `src/views/` | Pure functions that render a page's markup; run at build time |
| Islands | `src/islands/` | Plain TypeScript that hydrates a view in the browser: figures, progress, the lesson player |
| Shell | `src/ui/shell.ts`, `src/layouts/Base.astro` | Five sections (Learn, Practice, Explore, Library, Me): bottom bar on phones, top bar from 600 px |
| Terrain | `src/terrain/` | One synthetic elevation grid (`engine.ts`) shared by the 2D map (Canvas + SVG), the 3D view (three.js) and the profiles |
| 3D | `src/terrain/terrain3d.ts` | Only ever imported dynamically. Phones load it when the reader asks; without WebGL every task works on the map |
| Lessons | `content/lessons/*.json` | Structured data (D11), an Astro content collection validated by the Zod schema in `src/content/lesson-schema.ts` |
| Lesson player | `src/islands/lesson.ts` | Knows step types, item kinds and task kinds, not lesson content |
| Languages | `src/i18n/` | Serbian is written in Cyrillic; Latin is generated (`translit.ts`); `[[…]]` marks text that is never transliterated |
| Progress | `src/progress.ts` | One versioned record in `localStorage` (D7). Mastery, no streaks or points (D8) |
| Design tokens | `src/styles/tokens.css` | The approved Field Atlas tokens (P3-1, P3-3) |

More detail: `docs/ARCHITECTURE.md`. Decisions this build relies on, and the ones still open: `docs/DECISIONS.md`.

## Licences of included work

- Source Serif 4, Source Sans 3, Source Code Pro (Adobe), SIL Open Font License 1.1: `src/assets/fonts/*.OFL.txt`
- three.js 0.170.0, MIT: `licenses/three.LICENSE`
