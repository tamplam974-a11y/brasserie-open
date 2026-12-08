// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { loadLibrary } from './library';

const LIB = 'brasserie-open:bibliotheque';
const store = (ids: string[]) => localStorage.setItem(LIB, JSON.stringify({ current: 'r0', items: ids.map((styleId, i) => ({ id: `r${i}`, data: { name: `Recette ${i}`, styleId } })) }));
const styles = () => loadLibrary().items.map((x) => x.data.styleId);
const stored = () => JSON.parse(localStorage.getItem(LIB)!).items.map((x: { data: { styleId: string } }) => x.data.styleId);

describe('migration des anciens numéros de style', () => {
  beforeEach(() => localStorage.clear());

  it('convertit une fois les anciens numéros et mémorise le résultat', () => {
    store(['24C', '21B-BE', '21B-BK', '21B-RY', '27L', 'BRAG', '21A', '6B']);
    expect(styles()).toEqual(['24B', '21B', '21B', '21B', '23A', '21A', '21A', '6B']);
    expect(stored()).toEqual(['24B', '21B', '21B', '21B', '23A', '21A', '21A', '6B']); // le Braggot, sans équivalent, retombe sur le style par défaut
    expect(localStorage.getItem('brasserie-open:styles-v2')).toBe('1');
  });

  it('ne reconvertit pas ensuite : 24C est la Bière de Garde de la nouvelle liste', () => {
    store(['24C', '21A']);
    expect(styles()).toEqual(['24B', '21A']);
    store(['24C', '24B']);
    expect(styles()).toEqual(['24C', '24B']);
  });

  it('ne touche à rien pour une nouvelle installation', () => {
    expect(styles()).toEqual(['21A']);
    expect(localStorage.getItem('brasserie-open:styles-v2')).toBe('1');
    store(['24C']);
    expect(styles()).toEqual(['24C']);
  });

  it('accepte une bibliothèque sans recette ou illisible sans planter', () => {
    localStorage.setItem(LIB, JSON.stringify({ current: 'x', items: [] }));
    expect(loadLibrary().items).toHaveLength(1);
    localStorage.clear();
    localStorage.setItem(LIB, 'pas du json');
    expect(loadLibrary().items).toHaveLength(1);
  });
});
