// Runs first on every page: language from <html lang>, then the shell (language switch,
// skip link, search, glossary terms). Each page's own island runs after it.
import { setLang } from '../i18n/index.ts';
import { bindShell } from '../ui/shell.ts';

export function boot(): void {
  setLang(document.documentElement.lang);
  bindShell(document.body);
}

/** Read data a page embedded with <script type="application/json" id="…">. */
export function pageData<T>(id: string): T {
  return JSON.parse(document.getElementById(id)!.textContent!) as T;
}
