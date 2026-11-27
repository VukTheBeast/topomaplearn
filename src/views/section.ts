// Practice, Explore and Library: real destinations in the five-section navigation (D-P3),
// built in later milestones. Each page says what it will hold and offers the next useful step.
import { t, type StrKey } from '../i18n/index.ts';
import { href } from '../paths.ts';
import { icon } from '../ui/icons.ts';
import type { View } from './types.ts';

export type SectionPage = 'practice' | 'explore' | 'library';
export const SECTION_PAGES: SectionPage[] = ['practice', 'explore', 'library'];
const COPY: Record<SectionPage, { h: StrKey; lede: StrKey; note: StrKey }> = {
  practice: { h: 'navPractice', lede: 'practiceLede', note: 'practiceNote' },
  explore: { h: 'navExplore', lede: 'exploreLede2', note: 'exploreNote' },
  library: { h: 'navLibrary', lede: 'libraryLede', note: 'libraryNote' },
};

const view: View<SectionPage> = {
  title: (s) => `${t(COPY[s].h)} · ${t('brand')}`,
  section: (s) => s,
  render(s) {
    const c = COPY[s];
    return `<div class="wrap section-page">
      <header class="page-head">${icon(s)}<h1 tabindex="-1">${t(c.h)}</h1><p>${t(c.lede)}</p></header>
      <div class="callout callout-pending"><div class="callout-label">${icon('info', 'icon-sm')} ${t('laterMilestone')}</div><p class="small">${t(c.note)}</p></div>
      <p><a class="btn btn-primary" href="${href('learn/contour-lines')}">${t('heroCta')} ${icon('arrowR', 'icon-sm')}</a></p>
    </div>`;
  },
};
export default view;
