// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fresh = async () => {
  vi.resetModules();
  const ing = await import('./data/ingredients');
  const lib = await import('./library');
  return { ing, lib };
};

describe('remplacement du catalogue de levures : utilisateur existant', () => {
  beforeEach(() => localStorage.clear());
  const prepare = () => {
    localStorage.setItem('brasserie-open:ingredients', JSON.stringify({
      malts: [], hops: [],
      yeasts: [
        { id: 'c-y1', name: 'SafAle US-05', brand: 'Fermentis', attenuationPct: 80, tempC: '18–26' },
        { id: 'c-y2', name: 'Ma levure maison', brand: 'Personnalisés', attenuationPct: 77, tempC: '18–22' },
      ],
      replaced: { malts: [], hops: [], yeasts: ['Wyeast'] },
      overrides: { malts: {}, hops: {}, yeasts: { us05: { attenuationPct: 99 } } },
    }));
    localStorage.setItem('brasserie-open:bibliotheque', JSON.stringify({ current: 'r1', items: [
      { id: 'r1', data: { name: 'Avec anciennes levures', yeastId: 'us05', extraYeasts: ['c-y2', 'k97'] } },
      { id: 'r2', data: { name: 'Avec levure fusionnée', yeastId: 'c-y1', extraYeasts: [] } },
      { id: 'r3', data: { name: 'Ancienne Wyeast', yeastId: 'wyeast-1056-american-ale' } },
    ] }));
  };

  it('garde les 257 levures de départ, fusionne les doublons et garde les levures personnelles', async () => {
    prepare();
    const { ing } = await fresh();
    expect(ing.YEASTS.filter((y) => !y.custom)).toHaveLength(257);
    expect(ing.YEASTS.filter((y) => y.custom).map((y) => y.name)).toEqual(['Ma levure maison']);
    expect(ing.yeastId('c-y1')).toBe('fermentis-safale-us-05');
    expect(ing.yeastId('c-y2')).toBe('c-y2');
    expect(ing.YEASTS.filter((y) => y.brand === 'Wyeast').length).toBeGreaterThan(70); // la marque « remplacée » de l'ancien catalogue n'efface rien
    expect(ing.YEASTS.find((y) => y.id === 'fermentis-safale-us-05')!.attenuationPct).toBe(80); // modification de l'ancien catalogue ignorée
    expect(localStorage.getItem('brasserie-open:yeasts-v2')).toBe('1');
  });

  it('retrouve les levures des recettes enregistrées, anciens identifiants compris', async () => {
    prepare();
    const { lib } = await fresh();
    const [a, b, c] = lib.loadLibrary().items.map((x) => x.data);
    expect([a.yeastId, a.extraYeasts]).toEqual(['fermentis-safale-us-05', ['c-y2', 'fermentis-safale-k-97']]);
    expect(b.yeastId).toBe('fermentis-safale-us-05');
    expect(c.yeastId).toBe('wyeast-wyeast-1056-american-ale');
  });

  it('ne recommence pas au chargement suivant', async () => {
    prepare();
    await fresh();
    const { ing } = await fresh();
    expect(ing.YEASTS.filter((y) => y.custom)).toHaveLength(1);
    expect(ing.yeastId('c-y1')).toBe('fermentis-safale-us-05');
  });
});

describe('levure sans atténuation précisée', () => {
  beforeEach(() => localStorage.clear());
  it('compte pour 75 % dans le calcul et n’invente aucune valeur', async () => {
    const { ing, lib } = await fresh();
    const sans = ing.YEASTS.find((y) => y.id === 'wyeast-wyeast-1007-german-ale')!;
    expect(sans.attenuationPct).toBeUndefined();
    const r = lib.compute({ ...lib.defaultRecipe(), yeastId: sans.id })!;
    expect(r.attenuationPct).toBeCloseTo(75, 6);
    const connue = lib.compute({ ...lib.defaultRecipe(), yeastId: 'fermentis-safale-us-05' })!;
    expect(connue.fg).toBeLessThan(r.fg);
    const mixte = lib.compute({ ...lib.defaultRecipe(), yeastId: sans.id, extraYeasts: ['fermentis-safale-us-05'] })!;
    expect(mixte.fg).toBeCloseTo(connue.fg, 10); // la levure à l'atténuation connue l'emporte
  });
  it('s’importe depuis un CSV sans atténuation', async () => {
    const { ing } = await fresh();
    const csv = await import('./csv');
    const { rows, errors } = csv.parseYeasts('nom;marque;attenuation;temperature;type\nMa levure;Labo;;18-22;ale\nAutre;Labo;75-80;;lager\nTrop basse;Labo;5;;ale');
    expect(rows.map((r) => r.attenuationPct)).toEqual([undefined, 77.5]);
    expect(errors).toHaveLength(1);
    const res = ing.importYeasts(rows);
    expect(res.added).toBe(2);
    expect(ing.YEASTS.find((y) => y.name === 'Ma levure')!.attenuationPct).toBeUndefined();
    expect(csv.yeastsToCsv(ing.YEASTS.filter((y) => y.custom)).split('\n')[1]).toBe('Ma levure;Labo;;18-22;ale');
  });
});
