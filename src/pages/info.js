// Safety, accessibility and credits. Safety copy depends on D9 (open) and is marked so.
import { t } from '../i18n/index.js';
import { icon } from '../ui/icons.js';

const TOPICS = {
  safety: { h: 'footerSafety', body: ['honestBody', 'safetyP2', 'safetyP3'], decision: 'D9' },
  access: { h: 'footerAccess', body: ['accessP1', 'accessP2', 'accessP3'] },
  credits: { h: 'footerCredits', body: ['creditsP1', 'creditsP2', 'creditsP3', 'creditsP4'] },
};

export default {
  title: (p) => `${t(TOPICS[p.topic].h)} · ${t('brand')}`,
  section: () => null,
  mount(main, { params }) {
    const c = TOPICS[params.topic];
    main.innerHTML = `<div class="wrap section-page prose-page">
      <header class="page-head"><h1 tabindex="-1">${t(c.h)}</h1></header>
      ${c.body.map((k) => `<p class="prose">${t(k)}</p>`).join('')}
      ${c.decision ? `<div class="callout callout-pending" data-open-decision="${c.decision}"><div class="callout-label">${icon('info', 'icon-sm')} ${t('openDecision', { id: c.decision })}</div><p class="small">${t('safetyPending')}</p></div>` : ''}
    </div>`;
  },
};
