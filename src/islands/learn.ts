// Learn: this device's progress and the figures, over the prerendered curriculum.
import { getIsland } from '../terrain/island.ts';
import { miniContours, miniBearing, miniDEM, miniRoute } from '../terrain/minis.ts';
import { lessonStatus } from '../progress.ts';
import { statusChip, ctaFor, eyebrowFor, drawMap } from '../views/learn.ts';
import { BP } from '../config.ts';

const MINIS = { route: miniRoute, contours: miniContours, bearing: miniBearing, dem: miniDEM };

export function hydrateLearn(main: HTMLElement, lessonId: string): void {
  const status = lessonStatus(lessonId);
  main.querySelectorAll<HTMLElement>(`[data-status-for="${lessonId}"]`).forEach((el) => { el.innerHTML = statusChip(status); });
  main.querySelector('#cc-cta')!.textContent = ctaFor(status);
  main.querySelector('#cc-eyebrow')!.textContent = eyebrowFor(status);
  const grid = getIsland();
  if (matchMedia(`(min-width: ${BP.desktop}px)`).matches) drawMap(main.querySelector<HTMLElement>('#cmap')!);
  for (const el of main.querySelectorAll<HTMLElement>('[data-fig]')) MINIS[el.dataset.fig as keyof typeof MINIS](el, grid, { w: 300, h: 150 });
  miniContours(main.querySelector<HTMLElement>('#cc-fig')!, grid, { w: 420, h: 260 });
}
