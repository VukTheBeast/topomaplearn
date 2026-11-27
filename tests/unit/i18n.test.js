// D-P6: Serbian Cyrillic is canonical; Latin is generated with explicit exceptions.
import { describe, it, expect } from 'vitest';
import { cyrToLat, stripMarks } from '../../src/i18n/translit.js';
import { localize } from '../../src/i18n/index.js';
import { STR } from '../../src/i18n/strings.js';
import LESSON from '../../content/lessons/contour-lines.json';
import GLOSSARY from '../../content/glossary.json';
import CURRICULUM from '../../content/curriculum.json';

const CYR = /[Ѐ-ӿ]/;
const texts = [];
const walk = (v, where) => {
  if (v && typeof v === 'object' && typeof v.en === 'string' && typeof v.sr === 'string') { texts.push([where, v]); return; }
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${where}.${k}`);
};
walk(STR, 'ui'); walk(LESSON, 'lesson'); walk(GLOSSARY, 'glossary'); walk(CURRICULUM, 'curriculum');

describe('transliteration', () => {
  it.each([
    ['изохипса', 'izohipsa'], ['Љубав', 'Ljubav'], ['ЉУБАВ', 'LJUBAV'], ['Њива', 'Njiva'], ['ЏЕП', 'DŽEP'],
    ['ђак ћуприја чаша жаба шума', 'đak ćuprija čaša žaba šuma'], ['Северни врх', 'Severni vrh'],
    ['карте [[USGS]] и [[swisstopo]]', 'karte USGS i swisstopo'], ['[[d = CI ÷ tan θ]]', 'd = CI ÷ tan θ'],
  ])('%s → %s', (c, l) => expect(cyrToLat(c)).toBe(l));
  it('strips exception marks without transliterating', () => expect(stripMarks('карте [[USGS]]')).toBe('карте USGS'));
});

describe('localize', () => {
  const v = { en: 'Contour interval', sr: 'Еквидистанца [[CI]]' };
  it('English', () => expect(localize(v, 'en')).toBe('Contour interval'));
  it('Serbian Cyrillic keeps the source and drops marks', () => expect(localize(v, 'sr-Cyrl')).toBe('Еквидистанца CI'));
  it('Serbian Latin is generated', () => expect(localize(v, 'sr-Latn')).toBe('Ekvidistanca CI'));
  it('fills variables', () => expect(localize({ en: '{n} min', sr: '{n} мин' }, 'sr-Latn', { n: 5 })).toBe('5 min'));
});

describe('every string in UI and content', () => {
  it(`has English and Cyrillic Serbian (${texts.length} strings)`, () => {
    const bad = texts.filter(([, v]) => !v.en.trim() || !v.sr.trim()).map(([w]) => w);
    expect(bad).toEqual([]);
  });
  it('produces Serbian Latin with no Cyrillic left', () => {
    const bad = texts.filter(([, v]) => CYR.test(localize(v, 'sr-Latn'))).map(([w]) => w);
    expect(bad).toEqual([]);
  });
  it('keeps English free of Cyrillic', () => {
    const bad = texts.filter(([, v]) => CYR.test(v.en)).map(([w]) => w);
    expect(bad).toEqual([]);
  });
  it('uses the same {variables} in English and Serbian', () => {
    const vars = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
    const bad = texts.filter(([, v]) => vars(v.en) !== vars(v.sr)).map(([w]) => w);
    expect(bad).toEqual([]);
  });
  it('has balanced [[ ]] exception marks', () => {
    const bad = texts.filter(([, v]) => (v.sr.match(/\[\[/g) || []).length !== (v.sr.match(/\]\]/g) || []).length).map(([w]) => w);
    expect(bad).toEqual([]);
  });
});
