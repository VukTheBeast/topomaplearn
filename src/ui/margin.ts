// Map margin: the signature element. Every figure states what it is: synthetic, interval, index, scale, north, datum.
import { t } from '../i18n/index.ts';
import { icon } from './icons.ts';
import type { ViewState } from '../terrain/store.ts';

export function mapMargin(st: ViewState, { compact = false, ve, maxZ = 412 }: { compact?: boolean; ve?: number | null; maxZ?: number } = {}): string {
  const idx = st.indexEvery ? st.interval * st.indexEvery : null;
  return `<div class="map-margin ${compact ? 'collapsible' : ''}" role="note" aria-label="${t('marginMore')}">
    <span class="mm-item"><span class="mm-synthetic">${t('synthetic')}</span> ${t('marginScene')}</span>
    <span class="mm-sep" aria-hidden="true"></span>
    <span class="mm-item"><b>${t('marginCI', { v: st.interval })}</b></span>
    <span class="mm-extra">
      <span class="mm-sep" aria-hidden="true"></span>
      <span class="mm-item">${idx && idx <= maxZ ? t('marginIndex', { v: idx }) : t('noIndex')}</span>
      <span class="mm-sep" aria-hidden="true"></span>
      <span class="mm-item">${t('marginNTS')}</span>
      <span class="mm-sep" aria-hidden="true"></span>
      <span class="mm-item"><span class="scale-bar" aria-hidden="true"><span class="bar"><i></i><i></i><i></i><i></i></span></span>&nbsp;<span class="mm-scale">1 km</span></span>
      <span class="mm-sep" aria-hidden="true"></span>
      <span class="mm-item">${t('marginNorth')}</span>
      <span class="mm-sep" aria-hidden="true"></span>
      <span class="mm-item">${t('marginDatum')}</span>
      ${st.hillshade ? `<span class="mm-sep" aria-hidden="true"></span><span class="mm-item">${t('marginLight')}</span>` : ''}
      ${ve ? `<span class="mm-sep" aria-hidden="true"></span><span class="mm-item">${t('vex', { v: ve })}</span>` : ''}
    </span>
    ${compact ? `<button type="button" class="icon-btn mm-more" style="height:28px;min-width:28px" aria-expanded="false" aria-label="${t('marginMore')}">${icon('info', 'icon-sm')}</button>` : ''}
  </div>`;
}
export function bindMargin(el: HTMLElement): void {
  el.addEventListener('click', (e) => {
    const b = (e.target as Element).closest('.mm-more'); if (!b) return;
    const m = b.closest('.map-margin')!; m.classList.toggle('open'); b.setAttribute('aria-expanded', String(m.classList.contains('open')));
  });
}
/** Size the scale bar to exactly 1 km (or 500 m) at the map's current scale (px per metre). */
export function sizeScaleBar(root: ParentNode, pxPerM: number): void {
  const bar = root.querySelector<HTMLElement>('.scale-bar .bar'); if (!bar || !pxPerM) return;
  let m = 1000; if (pxPerM * 1000 > 180) m = 500; if (pxPerM * 1000 < 60) m = 2000;
  bar.style.width = Math.round(pxPerM * m) + 'px';
  const lab = root.querySelector('.mm-scale'); if (lab) lab.textContent = m >= 1000 ? `${m / 1000} km` : `${m} m`;
}
