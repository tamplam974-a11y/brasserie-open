import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseHops, parseMalts, parseYeasts } from '../csv';
import { LEGACY_YEAST_IDS } from './yeasts-legacy';
import { HOPS, MALTS, YEASTS, addMalt, hopId, maltId, removeCustom, yeastId } from './ingredients';

describe('catalogues', () => {
  it('ont des identifiants et des noms uniques', () => {
    for (const list of [MALTS, HOPS, YEASTS]) {
      expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
      if (list !== MALTS && list !== HOPS) expect(new Set(list.map((x) => x.name.toLowerCase())).size).toBe(list.length);
    }
  });
  it('ont des valeurs plausibles', () => {
    for (const m of MALTS) { expect(m.ebc).toBeGreaterThan(0); expect(m.extractPct).toBeGreaterThanOrEqual(20); expect(m.extractPct).toBeLessThanOrEqual(100); }
    for (const y of YEASTS) if (y.attenuationPct !== undefined) { expect(y.attenuationPct).toBeGreaterThanOrEqual(10); expect(y.attenuationPct).toBeLessThanOrEqual(100); }
  });
  it('contiennent les fabricants demandés', () => {
    const brands = new Set([...MALTS, ...YEASTS].map((x) => x.brand));
    for (const b of ['Best Malz', 'Dingemans', 'Lallemand', 'Wyeast', 'White Labs', 'Fermentis', "Mangrove Jack's", 'WHC']) expect(brands.has(b)).toBe(true);
  });
  it('ajoute et supprime un ingrédient personnalisé', () => {
    const id = addMalt({ name: 'Mon malt', ebc: 10, extractPct: 78 });
    expect(MALTS.find((m) => m.id === id)?.custom).toBe(true);
    removeCustom(MALTS, id);
    expect(MALTS.some((m) => m.id === id)).toBe(false);
  });
  it('ne supprime pas un ingrédient du catalogue', () => {
    const n = MALTS.length;
    removeCustom(MALTS, MALTS[0].id);
    expect(MALTS).toHaveLength(n);
  });
  it('les malts de départ sont exactement ceux du fichier malts-depart.csv fourni (250 malts, 4 marques)', () => {
    const { rows, errors } = parseMalts(readFileSync(new URL('./malts-depart.csv', import.meta.url), 'utf8'));
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(250);
    const builtin = MALTS.filter((m) => !m.custom);
    expect(builtin).toHaveLength(250);
    const key = (x: { brand?: string; name: string }) => `${x.brand}|${x.name}`;
    const byKey = new Map(builtin.map((m) => [key(m), m]));
    for (const r of rows) {
      const m = byKey.get(key(r))!;
      expect(m, key(r)).toBeDefined();
      expect(Math.abs(m.ebc - r.ebc)).toBeLessThanOrEqual(0.05);
      expect(Math.abs(m.extractPct - r.extractPct)).toBeLessThanOrEqual(0.1);
    }
    expect(new Set(builtin.map((m) => m.brand))).toEqual(new Set(['Best Malz', 'Castle Malting', 'Dingemans', 'Personnalisés']));
    expect(MALTS.some((m) => m.name === 'Banane carrée' && m.extractPct < 30)).toBe(true);
  });
  it('les anciens identifiants de malts renvoient au malt qui les remplace', () => {
    for (const [ancien, nouveau] of [['pils', 'best-malz-best-pilsen'], ['pale', 'best-malz-best-pale-ale'], ['cara30', 'best-malz-best-caramel-hell'], ['oats', 'best-malz-best-oat-malt'], ['best-malz-pilsen', 'best-malz-best-pilsen'], ['dingemans-pale-ale', 'dingemans-dingemans-pale-ale-9']]) {
      expect(maltId(ancien), ancien).toBe(nouveau);
      expect(MALTS.some((m) => m.id === nouveau), nouveau).toBe(true);
    }
    expect(maltId('best-malz-best-pale-ale')).toBe('best-malz-best-pale-ale');
    expect(maltId('inconnu')).toBe('inconnu');
  });
  it('les houblons de départ sont exactement ceux du fichier hops-depart.csv fourni (226 houblons, 12 marques)', () => {
    const { rows } = parseHops(readFileSync(new URL('./hops-depart.csv', import.meta.url), 'utf8'));
    const builtin = HOPS.filter((h) => !h.custom);
    expect(builtin).toHaveLength(226);
    expect(rows).toHaveLength(225); // « Houblon suranné », sans alpha-acides, ne passe pas l'import mais figure dans le catalogue
    const key = (x: { brand?: string; name: string }) => `${x.brand}|${x.name}`;
    const byKey = new Map(builtin.map((h) => [key(h), h]));
    for (const r of rows) {
      const h = byKey.get(key(r))!;
      expect(h, key(r)).toBeDefined();
      expect(h.aa).toBeCloseTo(r.aa, 6);
      expect(h.aroma).toBe(r.aroma ?? '');
    }
    expect(new Set(builtin.map((h) => h.brand)).size).toBe(12);
    expect(HOPS.filter((h) => h.brand === 'États-Unis')).toHaveLength(58);
    expect(HOPS.filter((h) => h.brand === 'Personnalisés')).toHaveLength(52);
    expect(HOPS.find((h) => h.id === 'etats-unis-citra')).toMatchObject({ name: 'Citra', brand: 'États-Unis' });
  });
  it('les anciens identifiants de houblons renvoient au houblon qui les remplace', () => {
    for (const [ancien, nouveau] of [['magnum', 'allemagne-magnum'], ['citra', 'etats-unis-citra'], ['cascade', 'etats-unis-cascade'], ['galaxy', 'australie-galaxy'], ['saaz', 'republique-tcheque-saaz'], ['nelson', 'nouvelle-zelande-nelson-sauvin'], ['houblons-ame-ricains-columbus', 'etats-unis-columbus'], ['houblons-ame-ricains-mt-hood', 'etats-unis-mount-hood']]) {
      expect(hopId(ancien), ancien).toBe(nouveau);
      expect(HOPS.some((h) => h.id === nouveau), nouveau).toBe(true);
    }
    expect(hopId('etats-unis-citra')).toBe('etats-unis-citra');
    expect(hopId('inconnu')).toBe('inconnu');
  });
  it('les levures de départ sont exactement celles du fichier yeasts-depart.csv fourni (257 levures, 7 marques)', () => {
    const { rows, errors } = parseYeasts(readFileSync(new URL('./yeasts-depart.csv', import.meta.url), 'utf8'));
    const builtin = YEASTS.filter((y) => !y.custom);
    expect(builtin).toHaveLength(257);
    expect(rows.length + errors.length).toBe(257);
    expect(errors.length).toBeLessThanOrEqual(1); // « M47 - Belgian Abbey » : atténuation illisible dans le fichier (« 72- diligently »), retenue à 72 %
    const key = (x: { brand?: string; name: string }) => `${x.brand}|${x.name}`;
    const byKey = new Map(builtin.map((y) => [key(y), y]));
    for (const r of rows) {
      const y = byKey.get(key(r))!;
      expect(y, key(r)).toBeDefined();
      if (r.attenuationPct === undefined) expect(y.attenuationPct).toBeUndefined();
      else expect(y.attenuationPct).toBeCloseTo(r.attenuationPct, 1);
      expect(!!y.lager).toBe(r.lager);
      expect(y.tempC).toBe(r.tempC.replace(/°|\s/g, '').replace(/-/g, '–'));
    }
    expect(new Set(builtin.map((y) => y.brand))).toEqual(new Set(['Fermentis', 'Lallemand', 'Wyeast', 'White Labs', "Mangrove Jack's", 'WHC', 'Personnalisés']));
    expect(builtin.filter((y) => y.attenuationPct === undefined)).toHaveLength(173);
    expect(YEASTS.find((y) => y.id === 'fermentis-safale-us-05')).toMatchObject({ name: 'SafAle US-05', attenuationPct: 80, tempC: '18–26' });
  });
  it('les anciens identifiants de levures renvoient à la levure qui les remplace', () => {
    expect(Object.keys(LEGACY_YEAST_IDS)).toHaveLength(56);
    for (const [ancien, nouveau] of Object.entries(LEGACY_YEAST_IDS)) {
      expect(YEASTS.some((y) => y.id === nouveau), `${ancien} -> ${nouveau}`).toBe(true);
      expect(yeastId(ancien)).toBe(nouveau);
    }
    expect(yeastId('us05')).toBe('fermentis-safale-us-05');
    expect(yeastId('fermentis-safale-us-05')).toBe('fermentis-safale-us-05');
    expect(yeastId('inconnue')).toBe('inconnue');
  });
});

