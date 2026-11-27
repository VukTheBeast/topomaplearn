// Me: what this device remembers (D7 approved: local progress only, no account).
// Progress lives in the browser, so the page is prerendered empty and filled in by src/islands/me.ts.
import { t, L, type LText } from '../i18n/index.ts';
import { href } from '../paths.ts';
import { icon } from '../ui/icons.ts';
import type { ProgressData } from '../progress.ts';
import type { View } from './types.ts';

/** The progress list. Lesson titles come from the built lessons. */
export function meProgress(all: ProgressData, titles: Record<string, LText>): string {
  const rows = Object.entries(all.lessons);
  return rows.length ? `<ul class="me-list">${rows.map(([id, r]) => `<li><a href="${href('learn/contour-lines')}">${L(titles[id] ?? id)}</a><span class="small muted">${r.completedAt ? t('statusComplete') : t('statusInProgress')}</span></li>`).join('')}</ul>
          <p><button class="btn btn-secondary btn-sm" type="button" id="clear">${icon('close', 'icon-sm')} ${t('meClear')}</button></p>`
    : `<p class="muted">${t('meEmpty')}</p><p><a class="btn btn-primary" href="${href('learn/contour-lines')}">${t('heroCta')} ${icon('arrowR', 'icon-sm')}</a></p>`;
}

const view: View = {
  title: () => `${t('navMe')} · ${t('brand')}`,
  section: () => 'me',
  render: () => `<div class="wrap section-page">
        <header class="page-head"><h1 tabindex="-1">${t('meH1')}</h1><p>${t('meLede')}</p></header>
        <section aria-labelledby="me-p"><h2 id="me-p" class="h3">${t('meProgress')}</h2>
        <div id="me-list">${meProgress({ version: 1, lessons: {} }, {})}</div>
        </section>
        <div class="callout callout-safety"><div class="callout-label">${icon('info', 'icon-sm')} ${t('mePrivacyT')}</div><p class="small">${t('mePrivacy')}</p></div>
        <p class="small muted" id="me-status" aria-live="polite"></p>
      </div>`,
};
export default view;
