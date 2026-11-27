// Practice, Explore and Library: real destinations in the five-section navigation (D-P3),
// built in later milestones. Each page says what it will hold and offers the next useful step.
import { t } from '../i18n/index.js';
import { href } from '../router.js';
import { icon } from '../ui/icons.js';

const COPY = {
  practice: { h: 'navPractice', lede: 'practiceLede', note: 'practiceNote' },
  explore: { h: 'navExplore', lede: 'exploreLede2', note: 'exploreNote' },
  library: { h: 'navLibrary', lede: 'libraryLede', note: 'libraryNote' },
};

export default {
  title: (p) => `${t(COPY[p.section].h)} · ${t('brand')}`,
  section: (p) => p.section,
  mount(main, { params }) {
    const c = COPY[params.section];
    main.innerHTML = `<div class="wrap section-page">
      <header class="page-head">${icon(params.section)}<h1 tabindex="-1">${t(c.h)}</h1><p>${t(c.lede)}</p></header>
      <div class="callout callout-pending"><div class="callout-label">${icon('info', 'icon-sm')} ${t('laterMilestone')}</div><p class="small">${t(c.note)}</p></div>
      <p><a class="btn btn-primary" href="${href('learn/contour-lines')}">${t('heroCta')} ${icon('arrowR', 'icon-sm')}</a></p>
    </div>`;
  },
};
