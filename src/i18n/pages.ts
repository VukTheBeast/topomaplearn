// Static paths: one prerendered page per language (D4 open: the list is configuration).
import { LANGUAGES, type LangCode } from '../config.ts';

export const langPaths = () => LANGUAGES.map((l) => ({ params: { lang: l.slug }, props: { code: l.code as LangCode } }));

/** Safe JSON inside <script type="application/json">: no "</script>" or "<!--" can close it. */
export const jsonForScript = (v: unknown): string => JSON.stringify(v).replace(/</g, '\\u003c');
