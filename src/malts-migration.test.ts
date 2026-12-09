// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fresh = async () => {
  vi.resetModules();
  const ing = await import('./data/ingredients');
  const lib = await import('./library');
  const stock = await import('./stock');
  return { ing, lib, stock };
};
const find = (ing: Awaited<ReturnType<typeof fresh>>['ing'], brand: string, name: string) => ing.MALTS.find((m) => m.brand === brand && m.name === name)!;

describe('remplacement du catalogue de malts : utilisateur existant', () => {
  beforeEach(() => localStorage.clear());

  const prepare = () => {
    localStorage.setItem('brasserie-open:ingredients', JSON.stringify({
      malts: [
        { id: 'c-abc', name: 'Chateau pils', brand: 'Castle Malting', ebc: 3, extractPct: 75.9 },
        { id: 'c-dup', name: 'Chateau pils', brand: 'Personnalisés', ebc: 3, extractPct: 75.9 },
        { id: 'c-own', name: 'Mon malt à moi', brand: 'Personnalisés', ebc: 10, extractPct: 78 },
      ],
      hops: [], yeasts: [],
      replaced: { malts: ['Best Malz', 'Dingemans'], hops: [], yeasts: [] },
      overrides: { malts: { pils: { name: 'Ancienne modification' } }, hops: {}, yeasts: {} },
    }));
    localStorage.setItem('brasserie-open:bibliotheque', JSON.stringify({ current: 'r1', items: [{ id: 'r1', data: { name: 'Ancienne recette',
      mrows: [{ id: 'c-abc', kg: '4' }, { id: 'pils', kg: '1' }, { id: 'best-malz-pale-ale', kg: '0,5' }, { id: 'c-own', kg: '0,2' }, { id: 'malt-disparu', kg: '9' }] } }] }));
    localStorage.setItem('brasserie-open:stock', JSON.stringify({ malts: [{ id: 'l1', ingredientId: 'c-abc', name: 'Chateau pils', quantity: '25', log: [] }], hops: [] }));
  };

  it('garde les 250 malts de départ, même si des marques avaient été remplacées', async () => {
    prepare();
    const { ing } = await fresh();
    expect(ing.MALTS.filter((m) => !m.custom)).toHaveLength(250);
    expect(ing.MALTS.filter((m) => m.brand === 'Best Malz').length).toBeGreaterThan(40);
    expect(ing.MALTS.filter((m) => m.brand === 'Dingemans').length).toBeGreaterThan(30);
    expect(ing.isModified('malts', 'pils')).toBe(false);
  });

  it('fusionne les malts personnalisés identiques à un malt de départ et garde les autres', async () => {
    prepare();
    const { ing } = await fresh();
    const customs = ing.MALTS.filter((m) => m.custom);
    expect(customs.map((m) => m.name)).toEqual(['Mon malt à moi']);
    expect(ing.maltId('c-abc')).toBe(find(ing, 'Castle Malting', 'Chateau pils').id);
    expect(ing.maltId('c-dup')).toBe(find(ing, 'Personnalisés', 'Chateau pils').id);
    expect(ing.maltId('c-own')).toBe('c-own');
    expect(localStorage.getItem('brasserie-open:malts-v2')).toBe('1');
  });

  it('retrouve les malts des recettes enregistrées, anciens identifiants compris', async () => {
    prepare();
    const { ing, lib } = await fresh();
    const rows = lib.loadLibrary().items[0].data.mrows;
    expect(rows.map((r) => r.id)).toEqual([
      find(ing, 'Castle Malting', 'Chateau pils').id, 'best-malz-best-pilsen', 'best-malz-best-pale-ale', 'c-own',
    ]);
    expect(rows.map((r) => r.kg)).toEqual(['4', '1', '0,5', '0,2']); // le malt qui n'existe plus nulle part est le seul retiré
  });

  it('retrouve le malt d’un lot de stock', async () => {
    prepare();
    const { ing, stock } = await fresh();
    expect(stock.loadStock().malts[0].ingredientId).toBe(find(ing, 'Castle Malting', 'Chateau pils').id);
  });

  it('ne recommence pas au chargement suivant et garde la correspondance', async () => {
    prepare();
    await fresh();
    const { ing } = await fresh();
    expect(ing.MALTS.filter((m) => m.custom).map((m) => m.name)).toEqual(['Mon malt à moi']);
    expect(ing.maltId('c-abc')).toBe(find(ing, 'Castle Malting', 'Chateau pils').id);
    ing.updateMalt('best-malz-best-pilsen', { name: 'Pilsen modifié' });
    const again = await fresh();
    expect(again.ing.MALTS.find((m) => m.id === 'best-malz-best-pilsen')!.name).toBe('Pilsen modifié');
  });
});

describe('remplacement du catalogue de malts : nouvelle installation', () => {
  beforeEach(() => localStorage.clear());
  it('propose les 250 malts sans rien fusionner', async () => {
    const { ing, lib } = await fresh();
    expect(ing.MALTS).toHaveLength(250);
    expect(ing.MALTS.some((m) => m.custom)).toBe(false);
    expect(lib.defaultRecipe().mrows.map((r) => r.id)).toEqual(['best-malz-best-pale-ale', 'best-malz-best-caramel-hell']);
    expect(lib.loadLibrary().items[0].data.mrows).toHaveLength(2);
  });
  it('permet de réimporter ses propres malts sans toucher au catalogue de départ', async () => {
    const { ing } = await fresh();
    const r = ing.importMalts([{ name: 'Chateau pils', brand: 'Personnalisés', ebc: 3, extractPct: 75.9 }]);
    expect(r.replaced).toEqual([]);
    expect(ing.MALTS.filter((m) => !m.custom)).toHaveLength(250);
  });
});
