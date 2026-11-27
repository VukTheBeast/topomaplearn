// A page view. render() is pure: it runs at build time inside withLang() to produce the page's
// prerendered HTML. Pages that need the browser (figures, progress, the lesson player) have a
// matching module in src/islands/ that hydrates that markup.
import type { SectionId } from '../ui/shell.ts';

export type View<P = void> = {
  /** 'lesson' gives the page the whole screen, without the app navigation (lesson-experience.md). */
  chrome?: 'app' | 'lesson';
  title(p: P): string;
  section(p: P): SectionId | null;
  render(p: P): string;
};
