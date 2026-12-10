// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fresh = async () => {
  vi.resetModules();
  const ing = await import('./data/ingredients');
  const lib = await import('./library');
  const stock = await import('./stock');
  return { ing, lib, stock };
};

describe('remplacement du catalogue de houblons : utilisateur existant', () => {
  beforeEach(() => localStorage.clear());
  const prepare = () => {
    localStorage.setItem('brasserie-open:ingredients', JSON.stringify({
      malts: [], yeasts: [],
      hops: [
        { id: 'c-aaa', name: 'Admiral', brand: 'Royaume-Uni', aa: 13, aroma: 'Agrumes, herbacé, épicé' },
        { id: 'c-bbb', name: 'Mon houblon', brand: 'Personnalisés', aa: 9, aroma: '' },
      ],
      replaced: { malts: [], hops: ['Houblons américains'], yeasts: [] },
      overrides: { malts: {}, hops: { citra: { aa: 99 } }, yeasts: {} },
    }));
    localStorage.setItem('brasserie-open:bibliotheque', JSON.stringify({ current: 'r1', items: [{ id: 'r1', data: { name: 'Ancienne recette',
      hrows: [{ id: 'cascade', grams: '20', aa: '6', use: 'boil', min: '60', temp: '100' }, { id: 'c-aaa', grams: '30', aa: '13', use: 'boil', min: '10', temp: '100' },
        { id: 'houblons-ame-ricains-liberty', grams: '10', aa: '4', use: 'boil', min: '60', temp: '100' }, { id: 'c-bbb', grams: '5', aa: '9', use: 'dryhop', min: '0', temp: '80' }, { id: 'houblon-disparu', grams: '9', aa: '5', use: 'boil', min: '5', temp: '100' }] } }] }));
    localStorage.setItem('brasserie-open:stock', JSON.stringify({ malts: [], hops: [{ id: 'l1', ingredientId: 'citra', name: 'Citra', quantity: '100', log: [] }] }));
  };

  it('garde les 226 houblons de départ, fusionne les doublons et garde les houblons personnels', async () => {
    prepare();
    const { ing } = await fresh();
    expect(ing.HOPS.filter((h) => !h.custom)).toHaveLength(226);
    expect(ing.HOPS.filter((h) => h.custom).map((h) => h.name)).toEqual(['Mon houblon']);
    expect(ing.hopId('c-aaa')).toBe('royaume-uni-admiral');
    expect(ing.hopId('c-bbb')).toBe('c-bbb');
    expect(ing.HOPS.find((h) => h.id === 'etats-unis-citra')!.aa).not.toBe(99); // modification de l'ancien catalogue ignorée
    expect(localStorage.getItem('brasserie-open:hops-v2')).toBe('1');
  });

  it('retrouve les houblons des recettes et des lots de stock, y compris les anciens identifiants', async () => {
    prepare();
    const { lib, stock } = await fresh();
    const rows = lib.loadLibrary().items[0].data.hrows;
    expect(rows.map((r) => r.id)).toEqual(['etats-unis-cascade', 'royaume-uni-admiral', 'etats-unis-crystal', 'c-bbb']);
    expect(rows.map((r) => r.aa)).toEqual(['6', '13', '4', '9']); // les alpha-acides de la recette ne changent pas
    expect(stock.loadStock().hops[0].ingredientId).toBe('etats-unis-citra');
  });

  it('ne recommence pas au chargement suivant', async () => {
    prepare();
    await fresh();
    const { ing } = await fresh();
    expect(ing.HOPS.filter((h) => h.custom)).toHaveLength(1);
    expect(ing.hopId('c-aaa')).toBe('royaume-uni-admiral');
  });
});

describe('remplacement du catalogue de houblons : nouvelle installation', () => {
  beforeEach(() => localStorage.clear());
  it('propose les 226 houblons et une recette de départ avec Magnum et Citra', async () => {
    const { ing, lib } = await fresh();
    expect(ing.HOPS).toHaveLength(226);
    expect(lib.defaultRecipe().hrows.map((r) => r.id)).toEqual(['allemagne-magnum', 'etats-unis-citra']);
    expect(lib.loadLibrary().items[0].data.hrows).toHaveLength(2);
  });
});

describe('houblons de la première liste fournie, retirés ensuite', () => {
  beforeEach(() => localStorage.clear());
  it('sont recréés comme houblons personnalisés pour qui avait déjà installé la version précédente', async () => {
    localStorage.setItem('brasserie-open:malts-v2', '1');
    localStorage.setItem('brasserie-open:hops-v2', '1');
    localStorage.setItem('brasserie-open:hops-v2-ids', JSON.stringify({ 'c-rec': 'personnalises-recup' }));
    localStorage.setItem('brasserie-open:bibliotheque', JSON.stringify({ current: 'r1', items: [{ id: 'r1', data: { name: 'Avec Recup',
      hrows: [{ id: 'c-rec', grams: '20', aa: '11', use: 'boil', min: '60', temp: '100' }] } }] }));
    const { ing, lib } = await fresh();
    const h = ing.HOPS.find((x) => x.id === 'personnalises-recup')!;
    expect(h).toMatchObject({ name: 'Recup', brand: 'Personnalisés', aa: 11, custom: true });
    expect(lib.loadLibrary().items[0].data.hrows.map((r) => r.id)).toEqual(['personnalises-recup']);
    const again = await fresh();
    expect(again.ing.HOPS.filter((x) => x.id === 'personnalises-recup')).toHaveLength(1);
    expect(again.ing.HOPS.filter((x) => !x.custom)).toHaveLength(226);
  });
  it('ne touchent pas une installation qui n’a jamais vu la liste précédente', async () => {
    const { ing } = await fresh();
    expect(ing.HOPS.some((x) => x.id === 'personnalises-recup')).toBe(false);
    expect(ing.HOPS).toHaveLength(226);
  });
});

