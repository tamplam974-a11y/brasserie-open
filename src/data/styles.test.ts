import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseStyles } from '../csv';
import { STYLES } from './styles';

describe('styles', () => {
  it('ont des identifiants uniques et des plages cohérentes', () => {
    expect(new Set(STYLES.map((s) => s.id)).size).toBe(STYLES.length);
    for (const s of STYLES) {
      for (const r of [s.og, s.fg, s.ibu, s.srm, s.abv]) expect(r[0]).toBeLessThan(r[1]);
      expect(s.fg[1]).toBeLessThan(s.og[0]);
    }
  });
  it('contiennent les styles courants', () => {
    const names = STYLES.map((s) => s.name).join('|');
    for (const n of ['American Wheat', 'Berliner Weisse', 'Imperial Stout', 'Saison', 'Lambic', 'Oud Bruin', 'Barleywine',
      'American Amber', 'Dubbel', 'Tripel', 'Dark Strong', 'Blond', 'Irish Red', 'Foreign Extra Stout', 'British Brown', 'Wee Heavy', 'Rauchbier', 'Flanders Red', 'Witbier']) {
      expect(names).toContain(n);
    }
  });
  it('sont exactement ceux du fichier styles-depart.csv fourni (93 styles)', () => {
    const { rows, errors } = parseStyles(readFileSync(new URL('./styles-depart.csv', import.meta.url), 'utf8'));
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(93);
    const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id, 'en', { numeric: true });
    const builtin = STYLES.filter((s) => !s.custom).map(({ custom: _c, ...s }) => s).sort(byId);
    expect(builtin).toEqual([...rows].sort(byId));
    for (const id of ['1A', '21A', '23D', '23E', '26D', '28D', '29D', 'X1', 'X5']) expect(STYLES.some((s) => s.id === id), id).toBe(true);
    expect(STYLES.find((s) => s.id === '21A')).toMatchObject({ name: 'American IPA', og: [1.056, 1.07], ibu: [40, 70] });
    expect(STYLES.find((s) => s.id === '24B')!.name).toBe('Belgian Pale Ale');
    expect(STYLES.find((s) => s.id === '24C')!.name).toBe('Bière de Garde');
  });
});
