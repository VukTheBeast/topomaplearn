// Me: what this device remembers (D7 approved: local progress only, no account).
import { t, L } from '../i18n/index.js';
import { href } from '../router.js';
import { icon } from '../ui/icons.js';
import { readAll, clearAll } from '../progress.js';
import LESSON from '../../content/lessons/contour-lines.json';

const TITLES = { [LESSON.id]: LESSON.title };

export default {
  title: () => `${t('navMe')} · ${t('brand')}`,
  section: () => 'me',
  mount(main) {
    const draw = () => {
      const all = readAll();
      const rows = Object.entries(all.lessons);
      main.innerHTML = `<div class="wrap section-page">
        <header class="page-head"><h1 tabindex="-1">${t('meH1')}</h1><p>${t('meLede')}</p></header>
        <section aria-labelledby="me-p"><h2 id="me-p" class="h3">${t('meProgress')}</h2>
        ${rows.length ? `<ul class="me-list">${rows.map(([id, r]) => `<li><a href="${href('learn/contour-lines')}">${L(TITLES[id] ?? id)}</a><span class="small muted">${r.completedAt ? t('statusComplete') : t('statusInProgress')}</span></li>`).join('')}</ul>
          <p><button class="btn btn-secondary btn-sm" type="button" id="clear">${icon('close', 'icon-sm')} ${t('meClear')}</button></p>`
        : `<p class="muted">${t('meEmpty')}</p><p><a class="btn btn-primary" href="${href('learn/contour-lines')}">${t('heroCta')} ${icon('arrowR', 'icon-sm')}</a></p>`}
        </section>
        <div class="callout callout-safety"><div class="callout-label">${icon('info', 'icon-sm')} ${t('mePrivacyT')}</div><p class="small">${t('mePrivacy')}</p></div>
        <p class="small muted" id="me-status" aria-live="polite"></p>
      </div>`;
      main.querySelector('#clear')?.addEventListener('click', () => { clearAll(); draw(); main.querySelector('#me-status').textContent = t('meCleared'); });
    };
    draw();
  },
};
