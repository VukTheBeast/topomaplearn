// Safety, accessibility and credits. Safety copy depends on D9 (open) and is marked so.
import { t, type StrKey } from '../i18n/index.ts';
import { icon } from '../ui/icons.ts';
import type { View } from './types.ts';

export type InfoTopic = 'safety' | 'accessibility' | 'credits';
export const INFO_TOPICS: InfoTopic[] = ['safety', 'accessibility', 'credits'];
const TOPICS: Record<InfoTopic, { h: StrKey; body: StrKey[]; decision?: string }> = {
  safety: { h: 'footerSafety', body: ['honestBody', 'safetyP2', 'safetyP3'], decision: 'D9' },
  accessibility: { h: 'footerAccess', body: ['accessP1', 'accessP2', 'accessP3'] },
  credits: { h: 'footerCredits', body: ['creditsP1', 'creditsP2', 'creditsP3', 'creditsP4'] },
};

const view: View<InfoTopic> = {
  title: (p) => `${t(TOPICS[p].h)} · ${t('brand')}`,
  section: () => null,
  render(p) {
    const c = TOPICS[p];
    return `<div class="wrap section-page prose-page">
      <header class="page-head"><h1 tabindex="-1">${t(c.h)}</h1></header>
      ${c.body.map((k) => `<p class="prose">${t(k)}</p>`).join('')}
      ${c.decision ? `<div class="callout callout-pending" data-open-decision="${c.decision}"><div class="callout-label">${icon('info', 'icon-sm')} ${t('openDecision', { id: c.decision })}</div><p class="small">${t('safetyPending')}</p></div>` : ''}
    </div>`;
  },
};
export default view;
