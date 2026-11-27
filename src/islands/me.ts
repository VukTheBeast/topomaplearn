// Me: fills in what this device remembers.
import { t, type LText } from '../i18n/index.ts';
import { readAll, clearAll } from '../progress.ts';
import { meProgress } from '../views/me.ts';

export function hydrateMe(main: HTMLElement, titles: Record<string, LText>): void {
  const list = main.querySelector<HTMLElement>('#me-list')!;
  const draw = () => {
    list.innerHTML = meProgress(readAll(), titles);
    list.querySelector('#clear')?.addEventListener('click', () => {
      clearAll(); draw();
      main.querySelector('#me-status')!.textContent = t('meCleared');
    });
  };
  draw();
}
