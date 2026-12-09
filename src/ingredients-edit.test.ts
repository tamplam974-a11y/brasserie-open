import { describe, expect, it } from 'vitest';
import { HOPS, MALTS, addHop, addMalt, isModified, removeCustom, resetIngredient, updateHop, updateMalt } from './data/ingredients';

describe('modification des ingrédients enregistrés', () => {
  it('modifie un malt personnalisé', () => {
    const id = addMalt({ name: 'Mon malt', ebc: 10, extractPct: 78 });
    updateMalt(id, { name: 'Mon malt corrigé', ebc: 12.5 });
    const m = MALTS.find((x) => x.id === id)!;
    expect(m).toMatchObject({ name: 'Mon malt corrigé', ebc: 12.5, extractPct: 78, custom: true });
    expect(isModified('malts', id)).toBe(false);
    removeCustom(MALTS, id);
  });
  it('modifie un malt du catalogue de départ sans changer son identifiant, puis le rétablit', () => {
    const before = { ...MALTS.find((x) => x.id === 'best-malz-best-pilsen')! };
    updateMalt('best-malz-best-pilsen', { name: 'Pilsner maison', ebc: 4, extractPct: 78.1 });
    expect(MALTS.find((x) => x.id === 'best-malz-best-pilsen')).toMatchObject({ name: 'Pilsner maison', ebc: 4, extractPct: 78.1 });
    expect(isModified('malts', 'best-malz-best-pilsen')).toBe(true);
    resetIngredient('malts', 'best-malz-best-pilsen');
    expect(MALTS.find((x) => x.id === 'best-malz-best-pilsen')).toMatchObject({ name: before.name, ebc: before.ebc, extractPct: before.extractPct });
    expect(isModified('malts', 'best-malz-best-pilsen')).toBe(false);
  });
  it('modifie un houblon, personnalisé ou du catalogue', () => {
    const id = addHop({ name: 'Mon houblon', aa: 8, aroma: 'agrumes' });
    updateHop(id, { aa: 9.5, aroma: 'résine' });
    expect(HOPS.find((x) => x.id === id)).toMatchObject({ aa: 9.5, aroma: 'résine' });
    removeCustom(HOPS, id);
    const citra = HOPS.find((x) => x.name === 'Citra')!;
    const aa = citra.aa;
    updateHop(citra.id, { aa: 13.4 });
    expect(HOPS.find((x) => x.id === citra.id)!.aa).toBe(13.4);
    expect(isModified('hops', citra.id)).toBe(true);
    resetIngredient('hops', citra.id);
    expect(HOPS.find((x) => x.id === citra.id)!.aa).toBe(aa);
  });
  it('ignore un identifiant inconnu et ne rétablit pas un ingrédient personnalisé', () => {
    expect(() => updateMalt('inconnu', { ebc: 5 })).not.toThrow();
    const id = addMalt({ name: 'Perso', ebc: 5, extractPct: 80 });
    updateMalt(id, { ebc: 6 });
    resetIngredient('malts', id);
    expect(MALTS.find((x) => x.id === id)!.ebc).toBe(6);
    removeCustom(MALTS, id);
  });
});
