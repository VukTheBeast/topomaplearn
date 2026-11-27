// Homepage. The hero is the flooding island: raise the water and every shoreline it leaves
// behind is a contour line (screen-specifications.md, Home). The markup is prerendered;
// src/islands/home.ts draws the figures. 2D always works; 3D is lazy.
import { t, L } from '../i18n/index.ts';
import { href } from '../paths.ts';
import { icon } from '../ui/icons.ts';
import CURRICULUM from '../../content/curriculum.json' with { type: 'json' };
import type { View } from './types.ts';

const view: View = {
  title: () => `${t('brand')} · ${t('heroTitle').replace(/\.$/, '')}`,
  section: () => null,
  render: () => `
<section class="hero"><div class="wrap"><div class="hero-grid">
  <div class="hero-text">
    <p class="eyebrow">${t('heroEyebrow')}</p>
    <h1 class="display" tabindex="-1">${t('heroTitle')}</h1>
    <p class="lede">${t('heroLede')}</p>
    <div class="hero-actions">
      <a class="btn btn-primary" href="${href('learn/contour-lines')}">${t('heroCta')} ${icon('arrowR', 'icon-sm')}</a>
      <a class="link-arrow" href="${href('learn')}">${t('heroAll')}</a>
    </div>
  </div>
  <figure class="hero-figure figure" aria-labelledby="hero-cap">
    <div id="hero-twin"></div>
    <div class="hero-water control">
      ${icon('water')}
      <input id="water" class="range water" type="range" min="0" max="420" step="20" value="120" aria-label="${t('waterLevel')}" aria-describedby="hero-cap">
      <span class="control-value" id="water-v" aria-hidden="true">120 m</span>
    </div>
    <div class="hero-toggle"><button class="btn btn-quiet btn-sm" id="toggle3d" type="button" aria-pressed="false" hidden></button></div>
    <div id="hero-margin"></div>
    <figcaption class="hero-caption" id="hero-cap"></figcaption>
    <p class="visually-hidden" aria-live="polite" id="hero-live"></p>
  </figure>
</div></div></section>

<section class="section rule-top" aria-labelledby="ab-t"><div class="wrap spread">
  <div class="spread-head"><h2 id="ab-t">${t('abilitiesTitle')}</h2></div>
  <div class="spread-body abilities">
    ${([['ab1', 'fig-contours', 1], ['ab2', 'fig-bearing', 2], ['ab3', 'fig-dem', 3]] as const).map(([k, id, n]) => `
      <article class="ability"><figure><div id="${id}"></div><figcaption id="${id}-cap"></figcaption></figure>
      <p class="eyebrow">${t('levelN', { n })}</p><h3>${t(`${k}t`)}</h3><p>${t(`${k}d`)}</p></article>`).join('')}
  </div>
</div></section>

<section class="section rule-top" aria-labelledby="paths-t"><div class="wrap spread">
  <div class="spread-head"><h2 id="paths-t">${t('pathsTitle')}</h2><p class="muted small">${t('pathsLede')}</p></div>
  <div class="spread-body"><div class="paths">
    ${CURRICULUM.paths.map((p) => `<article class="card path-card"><div class="pc-fig" data-fig="${p.fig}"></div><div class="pc-body"><h3><a class="stretched" href="${href('learn')}#path-${p.id}">${L(p.title)}</a></h3><p class="small muted" style="margin:0">${L(p.for)}</p><div class="meta"><span class="chip chip-lens">${icon(p.lens === 'why' ? 'deeper' : 'field')}${t(p.lens === 'why' ? 'lensWhy' : 'lensField')}</span><span class="small muted">${L(p.time)}</span></div></div></article>`).join('')}
  </div><p style="margin-top:var(--s-5)"><a class="link-arrow" href="${href('learn')}">${t('fullCurriculum')} ${icon('arrowR')}</a></p></div>
</div></section>

<section class="section rule-top" aria-labelledby="how-t"><div class="wrap spread">
  <div class="spread-head"><h2 id="how-t">${t('howTitle')}</h2></div>
  <div class="spread-body how">
    <div><h3>${t('how1t')}</h3><p class="muted">${t('how1d')}</p><div class="mini" id="mini-predict"></div></div>
    <div><h3>${t('how2t')}</h3><p class="muted">${t('how2d')}</p><div class="mini" id="mini-linked"></div></div>
    <div><h3>${t('how3t')}</h3><p class="muted">${t('how3d')}</p>
      <div class="mini callout-pending" style="margin:0" data-open-decision="D-P10"><p class="small" style="margin:0"><b>${t('realMapPendingT')}</b><br>${t('realMapPendingD')}</p></div></div>
  </div>
</div></section>

<section class="section rule-top" aria-labelledby="ex-t"><div class="wrap teaser">
  <div><h2 id="ex-t" style="margin:0 0 10px">${t('exploreTeaserT')}</h2><p class="muted">${t('exploreTeaserD')}</p><a class="btn btn-secondary" href="${href('explore')}">${t('openExplore')} ${icon('arrowR', 'icon-sm')}</a></div>
  <div class="figure"><div id="fig-teaser" style="border:1px solid var(--rule)"></div></div>
</div></section>

<section class="section honest" aria-labelledby="hon-t"><div class="wrap spread">
  <div class="spread-head">${icon('info')}</div>
  <div class="spread-body" data-open-decision="D9"><h2 id="hon-t" style="margin-bottom:10px">${t('honestTitle')}</h2><p class="prose">${t('honestBody')}</p><a class="link-arrow" href="${href('about/safety')}">${t('honestLink')} ${icon('arrowR')}</a></div>
</div></section>`,
};
export default view;
