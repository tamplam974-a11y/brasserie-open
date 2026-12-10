import { describe, expect, it } from 'vitest';
import { compute, computeWater, defaultRecipe, recipeToHtml, sanitize } from './library';

describe('bibliothèque', () => {
  it('répare une recette incomplète ou inconnue', () => {
    const d = sanitize({ styleId: 'XX', mrows: [{ id: 'inconnu', kg: '2' }], water: { ratio: 5 } });
    expect(d.styleId).toBe('21A');
    expect(d.mrows).toEqual([]);
    expect(d.water.ratio).toBe('3');
  });
  it('calcule la recette par défaut', () => {
    const r = compute(defaultRecipe());
    expect(r?.og).toBeGreaterThan(1.05);
    expect(r?.hopIbu).toHaveLength(2);
  });
  it('calcule les volumes d’eau par défaut', () => {
    const { water, strikeC } = computeWater(defaultRecipe());
    expect(water?.strikeL).toBeCloseTo(16.5, 6);
    expect(strikeC).toBeGreaterThan(66);
  });
  it('exporte en HTML échappé, avec des données réimportables', () => {
    const d = defaultRecipe('Test <b>x</b>');
    const html = recipeToHtml(d);
    expect(html).not.toContain('<b>x</b>');
    expect(html).toContain('&lt;b&gt;');
    const m = html.match(/id="brasserie-open-recette">([\s\S]*?)<\/script>/);
    expect(sanitize(JSON.parse(m![1]))).toEqual(d);
  });
});

describe('anciens styles', () => {
  it('convertit les anciens identifiants', () => {
    expect(sanitize({ styleId: '15A' }).styleId).toBe('15A'); // désormais Irish Red Ale
    expect(sanitize({ styleId: '27' }).styleId).toBe('17D');
    expect(sanitize({ styleId: '27L' }).styleId).toBe('21A'); // Lichtenhainer : retirée de la liste de départ, retombe sur le style par défaut
  });
});

import { YEASTS } from './data/ingredients';
import { blankRecipe, brewDateKey, yeastIds, currentBrewDate, normalizeBrewDate, compute as compute2, notesFromText, notesToText, preBoilGravity, recipeNumber, scaleRecipe } from './library';
describe('redimensionnement et notes', () => {
  it('passe de 20 à 30 L en gardant densité et IBU', () => {
    const d = defaultRecipe();
    const s = scaleRecipe(d, 30);
    expect(s.vol).toBe('30');
    expect(s.mrows.map((m) => m.kg)).toEqual(['7,5', '0,75']);
    expect(s.hrows.map((h) => h.grams)).toEqual(['22,5', '75']);
    expect(compute2(s)!.og).toBeCloseTo(compute2(d)!.og, 4);
    expect(compute2(s)!.ibu).toBeCloseTo(compute2(d)!.ibu, 3);
  });
  it('ignore un volume invalide', () => {
    const d = defaultRecipe();
    expect(scaleRecipe(d, 0)).toBe(d);
    expect(scaleRecipe(d, NaN)).toBe(d);
  });
  it('relit les notes écrites en texte unique', () => {
    const n = { before: 'a\nb', during: '', after: 'c' };
    expect(notesFromText(notesToText(n))).toEqual(n);
    expect(notesToText({ before: '', during: ' ', after: '' })).toBe('');
    expect(notesFromText('simple remarque')).toEqual({ before: 'simple remarque', during: '', after: '' });
  });
  it('place les notes dans la fiche HTML, échappées', () => {
    const d = { ...defaultRecipe(), notes: { before: 'Penser à <acheter> du houblon', during: '', after: 'Très bon' } };
    const html = recipeToHtml(d);
    expect(html).toContain('Avant le brassage');
    expect(html).toContain('&lt;acheter&gt;');
    expect(html).not.toContain('Pendant le brassage');
  });
});

describe('EBC modifiable par malt', () => {
  it('prend en compte un EBC propre à la recette', () => {
    const d = defaultRecipe();
    const base = compute2(d)!.ebc;
    d.mrows[0] = { ...d.mrows[0], ebc: '120' };
    expect(compute2(d)!.ebc).toBeGreaterThan(base * 2);
    expect(scaleRecipe(d, 30).mrows[0].ebc).toBe('120');
  });
  it('ignore un EBC vide ou invalide', () => {
    const d = defaultRecipe();
    const base = compute2(d)!.ebc;
    d.mrows[0] = { ...d.mrows[0], ebc: ' ' };
    expect(compute2(d)!.ebc).toBeCloseTo(base, 10);
    expect(sanitize({ mrows: [{ id: 'best-malz-best-pale-ale', kg: '5', ebc: ' ' }] }).mrows[0]).toEqual({ id: 'best-malz-best-pale-ale', kg: '5' });
    expect(sanitize({ mrows: [{ id: 'best-malz-best-pale-ale', kg: '5', ebc: '30' }] }).mrows[0]).toEqual({ id: 'best-malz-best-pale-ale', kg: '5', ebc: '30' });
  });
});

describe('numéro de recette', () => {
  it('lit le nombre au début du nom', () => {
    expect(recipeNumber('113 Grape ale Cilantro')).toBe(113);
    expect(recipeNumber('#7 IPA')).toBe(7);
    expect(recipeNumber('N° 12 Stout')).toBe(12);
    expect(recipeNumber('  042 Blonde')).toBe(42);
  });
  it('ne prend pas un nombre qui n’est pas au début', () => {
    expect(recipeNumber('IPA 113')).toBeNull();
    expect(recipeNumber('Blonde')).toBeNull();
    expect(recipeNumber('')).toBeNull();
  });
});


describe('houblon à l’empâtage', () => {
  it('est compté à 20 % dans les IBU de la recette', () => {
    const d = defaultRecipe();
    d.hrows = [{ id: 'allemagne-magnum', grams: '30', aa: '13', use: 'boil', min: '60', temp: '100' }];
    const boil = compute(d)!.ibu;
    d.hrows = [{ id: 'allemagne-magnum', grams: '30', aa: '13', use: 'mash', min: '60', temp: '66' }];
    expect(compute(d)!.ibu / boil).toBeCloseTo(0.2, 10);
    expect(sanitize({ hrows: [{ id: 'allemagne-magnum', use: 'mash' }] }).hrows[0].use).toBe('mash');
  });
});

describe('nouvelle recette vierge', () => {
  it('a une seule ligne vide de malt, de houblon et de levure', () => {
    const d = blankRecipe();
    expect(d.mrows).toEqual([{ id: '', kg: '' }]);
    expect(d.hrows).toHaveLength(1);
    expect(d.hrows[0]).toMatchObject({ id: '', grams: '', aa: '' });
    expect(d.yeastId).toBe('');
  });
  it('garde ces lignes vides après relecture et se calcule sans erreur', () => {
    const d = blankRecipe('Vide');
    const back = sanitize(JSON.parse(JSON.stringify(d)));
    expect(back.mrows).toEqual(d.mrows);
    expect(back.hrows).toEqual(d.hrows);
    expect(back.yeastId).toBe('');
    const r = compute2(d)!;
    expect(r.og).toBe(1);
    expect(r.ibu).toBe(0);
    expect(r.abv).toBe(0);
  });
  it('suppose 75 % d’atténuation sans levure choisie', () => {
    const d = { ...defaultRecipe(), yeastId: '' };
    const r = compute2(d)!;
    expect(r.attenuationPct).toBeCloseTo(75, 6);
  });
  it('n’imprime pas les lignes vides dans la fiche HTML', () => {
    const html = recipeToHtml(blankRecipe('Fiche vide'));
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('<td></td><td>0,00 kg');
  });
});

describe('densité avant ébullition', () => {
  it('dilue la densité initiale par le volume évaporé', () => {
    const d = defaultRecipe();
    const og = compute2(d)!.og;
    const pre = preBoilGravity(d)!;
    expect(pre).toBeLessThan(og);
    expect((pre - 1) / (og - 1)).toBeCloseTo(21.5 / 24.5, 6);
  });
  it('est absente quand le calcul est impossible', () => {
    expect(preBoilGravity({ ...defaultRecipe(), vol: '' })).toBeNull();
  });
});

describe('date de brassage', () => {
  it('se normalise en mois/année sur deux chiffres', () => {
    for (const [saisie, attendu] of [['11/26', '11/26'], ['11/2026', '11/26'], ['1/26', '01/26'], ['1 26', '01/26'], ['11.26', '11/26'], ['11-26', '11/26'], ['1126', '11/26'], ['112026', '11/26'], ['2026-11', '11/26'], ['2026-11-19', '11/26'], ['  03 / 25 ', '03/25'], ['', ''], ['   ', '']] as const) {
      expect(normalizeBrewDate(saisie), saisie).toBe(attendu);
    }
    for (const mauvais of ['13/26', '00/26', 'abc', '11/2', '11/26/1', '2026-13', '1/2/3']) expect(normalizeBrewDate(mauvais), mauvais).toBeNull();
  });
  it('se trie par année puis par mois, les recettes sans date comptant pour rien', () => {
    expect(brewDateKey('11/26')).toBe(202611);
    expect(brewDateKey('03/25')).toBeLessThan(brewDateKey('11/26'));
    expect(brewDateKey('12/25')).toBeLessThan(brewDateKey('01/26'));
    expect(brewDateKey('06/99')).toBe(199906);
    expect(brewDateKey('')).toBe(-1);
  });
  it('est conservée par sanitize, effacée si elle est invalide, et vide par défaut', () => {
    expect(sanitize({ brewDate: '11/2026' }).brewDate).toBe('11/26');
    expect(sanitize({ brewDate: 'n’importe quoi' }).brewDate).toBe('');
    expect(sanitize({}).brewDate).toBe('');
    expect(defaultRecipe().brewDate).toBe('');
  });
  it('prend le mois en cours pour une nouvelle recette', () => {
    expect(currentBrewDate(new Date(2026, 10, 19))).toBe('11/26');
    expect(currentBrewDate(new Date(2027, 0, 5))).toBe('01/27');
    expect(blankRecipe().brewDate).toBe(currentBrewDate());
  });
  it('figure dans la fiche HTML', () => {
    expect(recipeToHtml({ ...defaultRecipe('Datée'), brewDate: '11/26' })).toContain('Brassage 11/26');
    expect(recipeToHtml(defaultRecipe('Sans date'))).not.toContain('Brassage');
  });
});

describe('plusieurs levures', () => {
  const sorted = YEASTS.filter((y) => y.attenuationPct !== undefined).sort((a, b) => a.attenuationPct! - b.attenuationPct!);
  const low = sorted[0], high = sorted[sorted.length - 1];
  it('liste la levure principale puis les autres, sans les lignes vides', () => {
    expect(yeastIds({ yeastId: 'fermentis-safale-us-05', extraYeasts: [low.id, '', high.id] })).toEqual(['fermentis-safale-us-05', low.id, high.id]);
    expect(yeastIds({ yeastId: '', extraYeasts: [] })).toEqual([]);
    expect(defaultRecipe().extraYeasts).toEqual([]);
    expect(blankRecipe().extraYeasts).toEqual([]);
  });
  it('nettoie les levures supplémentaires à la lecture', () => {
    expect(sanitize({ yeastId: 'fermentis-safale-us-05', extraYeasts: [low.id, low.id, 'inconnue', 'fermentis-safale-us-05', 5] }).extraYeasts).toEqual([low.id]);
    expect(sanitize({ yeastId: 'fermentis-safale-us-05' }).extraYeasts).toEqual([]);
    expect(sanitize({ yeastId: 'fermentis-safale-us-05', extraYeasts: 'oups' }).extraYeasts).toEqual([]);
    const promue = sanitize({ yeastId: '', extraYeasts: [low.id, high.id] });
    expect(promue.yeastId).toBe(low.id);
    expect(promue.extraYeasts).toEqual([high.id]);
    expect(sanitize({ yeastId: '', extraYeasts: [] }).yeastId).toBe('');
  });
  it('retient l’atténuation la plus élevée pour la densité finale', () => {
    const seul = { ...defaultRecipe(), yeastId: low.id };
    const duo = { ...seul, extraYeasts: [high.id] };
    const solo = compute2({ ...defaultRecipe(), yeastId: high.id })!;
    expect(compute2(duo)!.fg).toBeCloseTo(solo.fg, 10);
    if ((high.attenuationPct ?? 0) > (low.attenuationPct ?? 0)) expect(compute2(duo)!.fg).toBeLessThan(compute2(seul)!.fg);
    expect(compute2({ ...defaultRecipe(), yeastId: high.id, extraYeasts: [low.id] })!.fg).toBeCloseTo(solo.fg, 10);
    expect(compute2({ ...defaultRecipe(), yeastId: '', extraYeasts: [] })!.attenuationPct).toBeCloseTo(75, 6);
  });
  it('apparaissent toutes dans la fiche HTML', () => {
    const html = recipeToHtml({ ...defaultRecipe('Mixte'), yeastId: low.id, extraYeasts: [high.id] });
    expect(html).toContain('levures :');
    expect(html).toContain(low.name.replace(/&/g, '&amp;'));
    expect(html).toContain(high.name.replace(/&/g, '&amp;'));
  });
});

