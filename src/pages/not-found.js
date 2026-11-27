import { t } from '../i18n/index.js';
import { href } from '../router.js';

export default {
  title: () => `${t('nfH1')} · ${t('brand')}`,
  section: () => null,
  mount(main) {
    main.innerHTML = `<div class="wrap section-page"><header class="page-head"><h1 tabindex="-1">${t('nfH1')}</h1><p>${t('nfBody')}</p></header>
      <p><a class="btn btn-primary" href="${href('learn')}">${t('nfLearn')}</a> <a class="btn btn-secondary" href="${href('')}">${t('home')}</a></p></div>`;
  },
};
