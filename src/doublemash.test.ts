import { describe, expect, it } from 'vitest';
import { GRAIN_L_PER_KG, POINTS_L_PER_KG, bestRatio1, bestShare, boilMinutesFor, calcDoubleMash, type DoubleMashInput } from './doublemash';

const base: DoubleMashInput = {
  grainKg: 17, share1Pct: 50, extractPct: 80, efficiencyPct: 85, ratio1: 3, minRatio2: 1.6, absorbLPerKg: 1, maxGravity: 1.12,
  targetVolumeL: 23, lossL: 1.5, boilMin: 90, evapLPerH: 3.5,
};

describe('double mash', () => {
  it('calcule le premier empâtage : eau, moût récupéré et densité', () => {
    const r = calcDoubleMash(base)!;
    expect(r.grain1Kg).toBeCloseTo(8.5, 10);
    expect(r.water1L).toBeCloseTo(25.5, 10);
    expect(r.wort1L).toBeCloseTo(17, 10);
    const sugar = 8.5 * 0.8 * POINTS_L_PER_KG * 0.85;
    expect(r.gravity1).toBeCloseTo(1 + sugar / 25.5 / 1000, 10);
    expect(r.gravity1).toBeCloseTo(1.0872, 3);
  });
  it('utilise le moût du premier empâtage comme liquide du second et plafonne la densité', () => {
    const r = calcDoubleMash(base)!;
    expect(r.liquor2L).toBeCloseTo(17, 10);
    expect(r.extraWaterL).toBe(0);
    expect(r.wort2L).toBeCloseTo(8.5, 10);
    expect(r.gravity2).toBeCloseTo(1.12, 6); // limite pratique atteinte
    expect(r.warnings.some((w) => w.startsWith('Empâtage 2'))).toBe(true);
    const libre = calcDoubleMash({ ...base, maxGravity: 1.4 })!;
    expect(libre.gravity2).toBeGreaterThan(1.15);
    expect(libre.warnings).toEqual([]);
  });
  it('ajoute de l’eau au second empâtage quand le moût du premier ne suffit pas', () => {
    const r = calcDoubleMash({ ...base, ratio1: 2, share1Pct: 30 })!; // moût 1 = 5,1 kg x 1 L/kg = 5,1 L pour 11,9 kg de grain neuf
    expect(r.wort1L).toBeCloseTo(5.1, 10);
    expect(r.extraWaterL).toBeCloseTo(1.6 * 11.9 - 5.1, 10);
    expect(r.liquor2L).toBeCloseTo(1.6 * 11.9, 10);
  });
  it('répartit l’eau de rinçage entre les deux lits pour récupérer le plus de sucre', () => {
    const r = calcDoubleMash(base)!;
    expect(r.rinse1L + r.rinse2L).toBeCloseTo(r.preBoilL - r.wort2L, 8);
    // gain marginal égal sur les deux lits : c2 * exp(-R2/ret2) = c1 * exp(-R1/ret1)
    const c1 = (r.gravity1 - 1) * 1000, c2 = (r.gravity2 - 1) * 1000;
    expect(c2 * Math.exp(-r.rinse2L / 8.5)).toBeCloseTo(c1 * Math.exp(-r.rinse1L / 8.5), 6);
    // et c'est bien mieux qu'un partage quelconque : tout sur un seul lit récupère moins
    expect(r.rinse2L).toBeGreaterThan(r.rinse1L);
  });
  it('respecte les volumes : avant ébullition, évaporation, après ébullition et fermenteur', () => {
    const r = calcDoubleMash(base)!;
    expect(r.evaporatedL).toBeCloseTo(5.25, 10);
    expect(r.preBoilL).toBeCloseTo(23 + 1.5 + 5.25, 8);
    expect(r.postBoilL).toBeCloseTo(24.5, 8);
    expect(r.fermenterL).toBeCloseTo(23, 8);
    expect(r.totalWaterL).toBeCloseTo(r.water1L + r.extraWaterL + r.rinse1L + r.rinse2L, 10);
  });
  it('conserve le sucre : rien de plus que ce qui est dissous, rendement cohérent', () => {
    const r = calcDoubleMash(base)!;
    const sugarOut = (r.og - 1) * 1000 * r.postBoilL;
    expect(sugarOut).toBeLessThan(17 * 0.8 * POINTS_L_PER_KG * 0.85 + 1e-6);
    expect(r.efficiencyPct).toBeCloseTo((sugarOut / (17 * 0.8 * POINTS_L_PER_KG)) * 100, 6);
    expect(r.preBoilGravity).toBeCloseTo(1 + (sugarOut / r.preBoilL) / 1000, 8);
    expect(r.og).toBeLessThanOrEqual(r.maxOg + 1e-9);
  });
  it('donne une densité plus haute avec une ébullition plus longue', () => {
    const court = calcDoubleMash({ ...base, boilMin: 60 })!.og, long = calcDoubleMash({ ...base, boilMin: 180 })!.og;
    expect(long).toBeGreaterThan(court);
  });
  it('trouve la répartition du grain qui donne la densité la plus haute', () => {
    const p = bestShare(base)!;
    const best = calcDoubleMash({ ...base, share1Pct: p })!.og;
    for (const q of [10, 30, 50, 70, 90]) expect(best).toBeGreaterThanOrEqual(calcDoubleMash({ ...base, share1Pct: q })!.og - 1e-12);
  });
  it('trouve la durée d’ébullition qui donne la densité visée, ou dit qu’elle est hors de portée', () => {
    const m = boilMinutesFor(base, 1.095)!;
    expect(m).toBeGreaterThan(0);
    expect(calcDoubleMash({ ...base, boilMin: m })!.og).toBeGreaterThanOrEqual(1.095);
    expect(calcDoubleMash({ ...base, boilMin: m - 2 })!.og).toBeLessThan(1.095);
    expect(boilMinutesFor(base, 1.3)).toBeNull();
    expect(boilMinutesFor(base, 1.01)).toBe(0);
    expect(boilMinutesFor({ ...base, evapLPerH: 0 }, 1.1)).toBeNull();
  });
  it('refuse des données impossibles', () => {
    expect(calcDoubleMash({ ...base, grainKg: 0 })).toBeNull();
    expect(calcDoubleMash({ ...base, share1Pct: 0 })).toBeNull();
    expect(calcDoubleMash({ ...base, share1Pct: 100 })).toBeNull();
    expect(calcDoubleMash({ ...base, ratio1: 0.9 })).toBeNull(); // moins que l'absorption : aucun moût à récupérer
    expect(calcDoubleMash({ ...base, targetVolumeL: NaN })).toBeNull();
    expect(calcDoubleMash({ ...base, maxGravity: 1 })).toBeNull();
  });
  it('indique la cuve nécessaire et signale une cuve trop petite', () => {
    const r = calcDoubleMash(base)!;
    expect(r.tunNeededL).toBeCloseTo(Math.max(25.5 + GRAIN_L_PER_KG * 8.5, 17 + GRAIN_L_PER_KG * 8.5), 10);
    expect(r.warnings.some((w) => w.startsWith('Cuve'))).toBe(false);
    expect(calcDoubleMash({ ...base, tunL: 20 })!.warnings.some((w) => w.startsWith('Cuve d\'empâtage trop petite'))).toBe(true);
    expect(calcDoubleMash({ ...base, tunL: 60 })!.warnings.some((w) => w.startsWith('Cuve'))).toBe(false);
  });
  it('trouve l’eau d’empâtage 1 qui donne la densité la plus haute, dans la limite de la cuve', () => {
    const libre = bestRatio1(base)!;
    const ogLibre = calcDoubleMash({ ...base, ratio1: libre })!.og;
    expect(ogLibre).toBeGreaterThan(calcDoubleMash(base)!.og);
    for (const q of [2, 3, 4, 5]) expect(ogLibre).toBeGreaterThanOrEqual(calcDoubleMash({ ...base, ratio1: q })!.og - 1e-12);
    const bornee = bestRatio1({ ...base, tunL: 40 })!;
    expect(calcDoubleMash({ ...base, tunL: 40, ratio1: bornee })!.tunNeededL).toBeLessThanOrEqual(40 + 1e-9);
    expect(bornee).toBeLessThanOrEqual(libre);
  });
});

