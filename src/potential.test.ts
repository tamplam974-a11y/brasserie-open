import { describe, expect, it } from 'vitest';
import { extractFromPotential, fmtPotential, parsePotential, potentialFromExtract } from './potential';

describe('potentiel des malts', () => {
  it('donne environ 1,037 pour un malt de base à 80 % d’extrait', () => {
    expect(potentialFromExtract(80)).toBeCloseTo(1.0369, 4);
    expect(fmtPotential(80)).toBe('1,037');
    expect(fmtPotential(100)).toBe('1,046');
  });
  it('revient au rendement en extrait, arrondi au dixième', () => {
    expect(extractFromPotential(potentialFromExtract(81))).toBe(81);
    expect(extractFromPotential(potentialFromExtract(74.5))).toBe(74.5);
    expect(extractFromPotential(1.037)).toBe(80.3);
  });
  it('lit un potentiel écrit en densité ou en points', () => {
    expect(parsePotential('1,037')).toBeCloseTo(1.037, 6);
    expect(parsePotential('1.037')).toBeCloseTo(1.037, 6);
    expect(parsePotential(' 37 ')).toBeCloseTo(1.037, 6);
    expect(parsePotential('80')).toBeNull();
    expect(parsePotential('abc')).toBeNull();
    expect(parsePotential('2')).toBeNull();
  });
});
