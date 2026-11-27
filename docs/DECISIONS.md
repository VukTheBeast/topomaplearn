# Decisions this build relies on

Milestone 1 · 2026-11-27, moved to Astro and TypeScript the same day. The full register is in the project's `phase-3-decisions.md`. This file says how each decision shows up in the code, and marks what depends on decisions that are still open.

## Approved, and how the code follows them

| Decision | Approved | In the code |
|---|---|---|
| D1 MVP scope | 28 lessons (Vuk, 2026-11-27) | `content/curriculum.json` lists all 28. Only 2.1 is built; the others are marked "Later" |
| D3 Device strategy | Phone-complete, desktop-rich | Every lesson task works at 360 px (end-to-end walk-through on a phone). Desktop shows 3D beside the map |
| D7 Accounts | Local progress only | `src/progress.ts`: one versioned record (`topo.progress.v1`) in `localStorage`. Me shows it and deletes it |
| D8 Gamification | Mastery, no streaks, points or leaderboards | Nothing of the kind is stored (unit test). The summary reports first-try results per objective |
| D11 Content format | Structured data with a schema | Zod schema `src/content/lesson-schema.ts` (content collection, checked at build time), consistency rules `src/content/check.ts`; JSON Schemas in `content/schema/` are generated from it |
| P3-1 Contour colour | `--contour-2` #9E6C3F, hillshade 0.20, floor 0.6 | `tokens.css`, `map2d.ts`, `terrain3d.ts`; unit-tested |
| P3-2 Primary button | Ink | `components.css` |
| P3-3 New tokens | The §3.1 set | `tokens.css`; every value unit-tested |
| P3-4 3D library | three.js, subject to real-device testing | three.js 0.170.0 from npm, own chunk, lazy |
| Stack | Astro + TypeScript from milestone 2 (Vuk, 2026-11-27) | Astro 7.4.12 static output, TypeScript strict, Zod. Astro 7 rather than the plan's 5 because of open security advisories in 5 (see `ARCHITECTURE.md`) |
| D-P3 Navigation | Five sections + Search | `src/ui/shell.ts`, `src/ui/search.ts` |
| D-P6 Serbian | Cyrillic canonical, Latin generated with exceptions | `src/i18n/translit.ts`; `[[…]]` exceptions; unit tests check every string |
| D-P11 Terrain | One grid; 2D independent; 3D lazy | `src/terrain/island.ts`; 3D never requested on phones until asked, never without WebGL (end-to-end) |

## Changes from the prototype

1. **P3-1 was only partly applied in the prototype.** The lesson data and the homepage hero set `hillshadeOpacity: 0.3`, which overrode the approved 0.20, and the 3D surface had no shading floor. Production removes the override (content cannot set it any more) and applies the floor in 3D. At tilt 0 the 3D surface is shaded exactly like the map; tilting adds shading for depth.
2. **Two practice items from the pilot design were added**, because objectives O4 and O5 had no practice item in the prototype and the content validator now requires every objective to be practised: P10 "Tap the valley" (O4) and K7 "Which cross-section?" (O5), both from `pilot-lesson-contour-lines.md` §6–7, built on the teaching island. On the valley question the stream is hidden so it does not give the answer away. The lesson now has 31 steps.
3. **Resume and finish.** A returning learner sees "Welcome back" with Resume or Start over. The last step has "Finish lesson", which marks the lesson complete.
4. **Glossary and sources drawers** replace the prototype's placeholders. Source numbers in the text, such as [S01], open the source with its title, publisher and link (`content/sources.json`, generated from the project source register).
5. **Accessibility fixes from the Phase 3 risk list:** segmented controls follow the ARIA radio pattern (one tab stop, arrow keys); hotspot results carry a ✓ or ✕ mark as well as colour; live announcements are debounced so a slider does not flood a screen reader.
6. **Prerendered pages.** Every page, in every language, is static HTML: text, navigation, the curriculum and the lesson's start step read without JavaScript. Progress-dependent parts (status chips, Resume) are filled in by the browser.
7. **Homepage:** the "Already confident? Test out" link was replaced by "See all 28 lessons", since there is no placement test yet. Section numbers ("01, 02, 03") above homepage headings were removed: the sections are not a sequence.

## Provisional choices on open items

These are reversible and labelled in the code.

| Item | Status | What the build does |
|---|---|---|
| P3-8 Dark theme | Open | Off: `<html data-theme="light">`. Dark tokens exist and pass contrast, but relief shading still reads flat on dark paper |
| P3-10 Magenta on navigation | Open (proposal) | Not applied: as in the prototype. Applying it is four lines, listed in `src/styles/app.css` |
| P3-5 2D/3D layout rule | Open | As the prototype: side by side at ratio ≥ 1.7, stacked below; one view with a toggle on phones |
| D-P5 Mastery threshold | Provisional | 80 % in `src/config.ts`; reported only, never locks anything |
| Language URLs | – | `/en/`, `/sr/` (Cyrillic), `/sr-latn/`. The build plan proposes `/sr-cyrl/`; changing the slug is one line in `src/config.ts` |

## Still open, and what depends on them

| Decision | What waits | Marked in the UI |
|---|---|---|
| D2 Audience | Homepage emphasis and copy | – |
| D4 Launch languages | The language list is configuration (`src/config.ts`); pages are generated per language | – |
| D5 Data sources, D-P10 real map crop | Lesson step "Transfer: a real map", the "In the field" extension, "Tested on real maps" on the homepage, real places in Explore | Yes: "Waiting on decision D-P10" callouts; no placeholder map is shown as real |
| D6 Regional focus | Content only | – |
| D9 Safety positioning | Safety page and the "Simulation, not training" callouts | Yes: the safety page says its wording waits for D9 and D10 |
| D10 Expert and Serbian review | Publishing any lesson; Serbian terms (главна изохипса, основна изохипса, коса) | Footer on Serbian pages; every glossary card says "proposed, not yet reviewed" |
| P3-4 condition | Real-device frame rate and memory | Not measured (see the report) |
| P3-6, P3-7, P3-9 | Practice vs Explore, wordmark, uppercase Cyrillic labels | Placeholders as in the prototype |

## Content items still needing sources

From `phase-3-decisions.md` §6, unchanged: the cross-section definition, contours crossing streams at right angles, and the profile-construction method. They are shown in the lesson as "Open item" callouts or as "source still needed" on the glossary card.
