import { describe, expect, it } from 'vitest';
import { cleanLots, deduct, needsFromRecipe, newLot, quantity, removed, undoWithdrawal, withdraw, type Lot } from './stock';
import { defaultRecipe } from './library';

const lot = (p: Partial<Lot>): Lot => ({ ...newLot(), ...p });

describe('stock', () => {
  it('retire une quantité et garde la trace du retrait', () => {
    const l = lot({ quantity: '25' });
    const r = withdraw(l, 4.5, 3, '2026-11-20');
    expect(r.taken).toBe(4.5);
    expect(r.lot.quantity).toBe('20,5');
    expect(r.lot.log).toEqual([{ date: '2026-11-20', amount: 4.5 }]);
    expect(l.quantity).toBe('25');
    expect(removed(r.lot)).toBe(4.5);
  });
  it('limite le retrait à la quantité disponible', () => {
    const r = withdraw(lot({ quantity: '2' }), 5, 3);
    expect(r.taken).toBe(2);
    expect(r.lot.quantity).toBe('0');
    expect(withdraw(lot({ quantity: '0' }), 1, 3).taken).toBe(0);
    expect(withdraw(lot({ quantity: '3' }), 0, 3).lot.log).toEqual([]);
  });
  it('annule le dernier retrait', () => {
    let l = lot({ quantity: '10' });
    l = withdraw(l, 3, 3).lot;
    l = withdraw(l, 2, 3).lot;
    l = undoWithdrawal(l, 3);
    expect(l.quantity).toBe('7');
    expect(l.log).toHaveLength(1);
    expect(undoWithdrawal(lot({ quantity: '4' }), 3).quantity).toBe('4');
  });
  it('retire d’abord des achats les plus anciens et ne modifie pas les lignes d’origine', () => {
    const lots = [lot({ id: 'b', ingredientId: 'pale', date: '2026-06-01', quantity: '10' }), lot({ id: 'a', ingredientId: 'pale', date: '2026-01-01', quantity: '3' }), lot({ id: 'c', ingredientId: 'munich', quantity: '5' })];
    const r = deduct(lots, [{ ingredientId: 'pale', amount: 4 }], 3, '2026-11-20');
    expect(r.missing).toEqual([]);
    expect(r.lots.find((l) => l.id === 'a')!.quantity).toBe('0');
    expect(r.lots.find((l) => l.id === 'b')!.quantity).toBe('9');
    expect(r.lots.find((l) => l.id === 'c')!.quantity).toBe('5');
    expect(lots[0].quantity).toBe('10');
    expect(lots[0].log).toEqual([]);
  });
  it('signale ce qui manque et regroupe les besoins d’un même ingrédient', () => {
    const lots = [lot({ id: 'a', ingredientId: 'citra', quantity: '60' })];
    const r = deduct(lots, [{ ingredientId: 'citra', amount: 50 }, { ingredientId: 'citra', amount: 30 }, { ingredientId: 'mosaic', amount: 20 }], 1);
    expect(r.lots[0].quantity).toBe('0');
    expect(r.missing).toEqual([{ ingredientId: 'citra', amount: 20 }, { ingredientId: 'mosaic', amount: 20 }]);
  });
  it('ignore les lignes épuisées et les quantités nulles', () => {
    const lots = [lot({ id: 'a', ingredientId: 'pale', date: '2026-01-01', quantity: '0' }), lot({ id: 'b', ingredientId: 'pale', date: '2026-02-01', quantity: '5' })];
    const r = deduct(lots, [{ ingredientId: 'pale', amount: 1.5 }, { ingredientId: 'pale', amount: 0 }], 3);
    expect(r.lots.map((l) => l.quantity)).toEqual(['0', '3,5']);
    expect(quantity(r.lots[1])).toBe(3.5);
  });
  it('convertit les anciens lots (quantité initiale et retrait)', () => {
    const [a, b, c] = cleanLots([
      { id: 'a', initial: '25', withdrawn: '4,5', ingredientId: 'pale' },
      { id: 'b', initial: '10', withdrawn: '' },
      { id: 'c', quantity: '7', log: [{ date: '2026-11-01', amount: 3 }, { amount: 'x' }] },
    ]);
    expect(a.quantity).toBe('20,5');
    expect(a.log).toEqual([{ date: '', amount: 4.5 }]);
    expect(b.quantity).toBe('10');
    expect(b.log).toEqual([]);
    expect(c.quantity).toBe('7');
    expect(c.log).toEqual([{ date: '2026-11-01', amount: 3 }]);
  });
  it('lit les besoins d’une recette en kilos et en grammes', () => {
    const n = needsFromRecipe(defaultRecipe());
    expect(n.malts[0]).toMatchObject({ ingredientId: 'best-malz-best-pale-ale', amount: 5 });
    expect(n.hops.map((h) => h.amount)).toEqual([15, 50]);
  });
  it('retrouve par son nom une ligne saisie à la main', () => {
    const lots = [lot({ id: 'm', ingredientId: '', name: ' Pale  Ale ', date: '2026-01-01', quantity: '10' })];
    const r = deduct(lots, [{ ingredientId: 'pale', name: 'pale ale', amount: 3 }], 3);
    expect(r.lots[0].quantity).toBe('7');
    expect(r.missing).toEqual([]);
    const autre = deduct(lots, [{ ingredientId: 'munich', name: 'Munich', amount: 3 }], 3);
    expect(autre.lots[0].quantity).toBe('10');
    expect(autre.missing).toHaveLength(1);
  });
  it('donne un nom aux besoins d’une recette', () => {
    expect(needsFromRecipe(defaultRecipe()).malts[0].name).toBe('BEST Pale Ale');
  });
});
