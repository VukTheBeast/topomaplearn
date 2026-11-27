// Product configuration. Items that depend on open decisions are marked and kept here,
// so they can change without touching components.

/**
 * Launch languages. D4 (launch languages) is OPEN: the list is configuration, not a decision.
 * slug: the URL prefix. html: the BCP 47 tag for <html lang>. short: header code.
 * Serbian Cyrillic is canonical; Serbian Latin is generated from it (D-P6).
 */
export type LangCode = 'en' | 'sr-Cyrl' | 'sr-Latn';
export type Language = { code: LangCode; slug: string; html: string; short: string; label: string };
export const LANGUAGES: readonly Language[] = [
  { code: 'en', slug: 'en', html: 'en', short: 'EN', label: 'English' },
  { code: 'sr-Cyrl', slug: 'sr', html: 'sr-Cyrl', short: 'СР', label: 'Српски (ћирилица)' },
  { code: 'sr-Latn', slug: 'sr-latn', html: 'sr-Latn', short: 'SR', label: 'Srpski (latinica)' },
];
export const DEFAULT_LANGUAGE: LangCode = 'en';

/** Breakpoints from design-system.md (D3 approved: phone-complete, desktop-rich). */
export const BP = { tablet: 600, desktop: 1024 } as const;

/**
 * Local progress (D7 approved: local only for now; D8 approved: mastery, no streaks or points).
 * The mastery threshold is D-P5 (provisional, configurable): never claim it is optimal.
 */
export const PROGRESS = { storageKey: 'topo.progress', version: 1, masteryThreshold: 0.8 };

/** Open decisions this build depends on. Rendered on screens that rely on them. */
export const OPEN: Record<string, string> = {
  D2: 'Primary audience',
  D4: 'Launch languages',
  D5: 'Data and map sources',
  D6: 'Regional focus',
  D9: 'Safety positioning (copy)',
  D10: 'Expert and Serbian editorial review',
  'D-P10': 'Real map crop (source, licence, attribution, CRS)',
};
