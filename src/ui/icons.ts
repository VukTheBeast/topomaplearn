// Icons: 24 px grid, 1.5 px stroke, square caps. No triangles, dashed lines or dotted circles (reserved for map symbols).
const ICON_PATHS = {
  learn: 'M3 5.5h6.5A2.5 2.5 0 0 1 12 8v11a2 2 0 0 0-2-2H3zM21 5.5h-6.5A2.5 2.5 0 0 0 12 8v11a2 2 0 0 1 2-2h7z',
  practice: 'M5 12a7 7 0 0 1 12.2-4.7M17.5 4v3.6h-3.6M19 12a7 7 0 0 1-12.2 4.7M6.5 20v-3.6h3.6',
  explore: 'M4.5 12c0-4.5 3.4-7.5 7.8-7.5 4.6 0 7.2 3.2 7.2 7 0 4.4-3.3 8-7.6 8-4.4 0-7.4-3.2-7.4-7.5zM8.5 12.2c0-2.3 1.7-3.8 3.9-3.8 2.2 0 3.6 1.6 3.6 3.6 0 2.2-1.6 4-3.8 4-2.2 0-3.7-1.6-3.7-3.8z',
  library: 'M4 4.5h4v15H4zM10 4.5h4v15h-4zM16.2 5.6l3.8 1-3.4 13.5-3.8-1',
  me: 'M12 11.5a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5zM4.5 20.5c.8-3.8 3.6-6 7.5-6s6.7 2.2 7.5 6',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.3 15.3 20 20',
  close: 'M6 6l12 12M18 6 6 18',
  arrowR: 'M4 12h15M13 6l6 6-6 6',
  arrowL: 'M20 12H5M11 6l-6 6 6 6',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  cross: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5v.5',
  glossary: 'M5 4h11.5A2.5 2.5 0 0 1 19 6.5V20H7.5A2.5 2.5 0 0 1 5 17.5zM5 17.5A2.5 2.5 0 0 1 7.5 15H19M9 8h6',
  sources: 'M6 3.5h9l4 4v13H6zM14.5 3.5v4.5H19M9 12h7M9 15.5h7',
  task: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  water: 'M3 9c2 0 2.5-1.5 4.5-1.5S10 9 12 9s2.5-1.5 4.5-1.5S19 9 21 9M3 14c2 0 2.5-1.5 4.5-1.5S10 14 12 14s2.5-1.5 4.5-1.5S19 14 21 14M3 19c2 0 2.5-1.5 4.5-1.5S10 19 12 19s2.5-1.5 4.5-1.5S19 19 21 19',
  pin: 'M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 2v4M12 18v4M2 12h4M18 12h4',
  slice: 'M3 20 21 4M3 15.5l3-2.5 3 1.5 4-5 3 1 5-4.5',
  rain: 'M12 3.5c3 4 5.5 7 5.5 10.2A5.5 5.5 0 0 1 12 19.2a5.5 5.5 0 0 1-5.5-5.5C6.5 10.5 9 7.5 12 3.5z',
  layers: 'M12 4l9 4.5-9 4.5-9-4.5zM3 13l9 4.5 9-4.5',
  walk: 'M4 20c3-1 4.5-4 7-8s4-6.5 9-8M14 4h6v6',
  misconception: 'M12 3.5l9 16H3zM12 10v4.5M12 17v.5',
  field: 'M3 20h18M5 20l5-9 3 4 2-3 4 8M15.5 7.5a1.75 1.75 0 1 0 0-3.5 1.75 1.75 0 0 0 0 3.5z',
  deeper: 'M4 19h16M6 19V9M10 19V5M14 19v-7M18 19v-4',
  keyboard: 'M3 6.5h18v11H3zM6.5 10h1M10 10h1M13.5 10h1M17 10h.5M7.5 14h9',
  expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
};
export type IconName = keyof typeof ICON_PATHS;
export function icon(name: IconName, cls = ''): string {
  return `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${ICON_PATHS[name]}"/></svg>`;
}
export const ICON_NAMES = Object.keys(ICON_PATHS) as IconName[];
