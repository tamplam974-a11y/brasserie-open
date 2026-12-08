import { describe, expect, it } from 'vitest';
import { strikeTemperature } from './engine';
import { CANTILLON_BEER_L, CANTILLON_GRAIN_KG, CANTILLON_STEPS, GRAIN_HEAT, calcTurbid, type TurbidInput } from './turbid';

const base: TurbidInput = {
  grainKg: 3.63, grainC: 20, steps: CANTILLON_STEPS, holdC: 85, returnC: 75, returnMin: 20,
  preBoilL: 30, absorbLPerKg: 1, boilH: 3, evapLPerH: 3.5,
};

describe('turbid mash d’après le programme de Cantillon', () => {
  it('reprend le programme : 0,63 L/kg puis 0,91, 1,29 et 1,29 L/kg, soutirages de 0,26 et 1,05 L/kg', () => {
    expect(CANTILLON_STEPS.map((s) => s.temp)).toEqual([45, 58, 65, 72]);
    expect(CANTILLON_STEPS.map((s) => s.min)).toEqual([10, 5, 30, 20]);
    expect(CANTILLON_STEPS.map((s) => s.waterPerKg)).toEqual([0.63, 0.91, 1.29, 1.29]);
    expect(CANTILLON_STEPS.map((s) => s.drawPerKg)).toEqual([0, 0.26, 1.05, 0]);
    expect(CANTILLON_BEER_L).toBe(19);
    expect(CANTILLON_GRAIN_KG).toBe(3.63);
  });
  it('met les volumes à l’échelle du grain, soutirages compris', () => {
    const r = calcTurbid(base)!;
    expect(r.strikeL).toBeCloseTo(0.63 * 3.63, 10);
    expect(r.strikeC).toBeCloseTo(strikeTemperature(45, 20, 0.63), 10);
    expect(r.rows.map((x) => x.waterL)).toEqual([0.63 * 3.63, 0.91 * 3.63, 1.29 * 3.63, 1.29 * 3.63]);
    expect(r.rows.map((x) => x.drawL)).toEqual([0, 0.26 * 3.63, 1.05 * 3.63, 0]);
    expect(r.drawnL).toBeCloseTo((0.26 + 1.05) * 3.63, 10);
    const six = calcTurbid({ ...base, grainKg: 6 })!;
    expect(six.rows[1].waterL).toBeCloseTo(0.91 * 6, 10);
    expect(six.rows[2].drawL).toBeCloseTo(1.05 * 6, 10);
    expect(six.drawnL).toBeCloseTo(1.31 * 6, 10);
  });
  it('suit le liquide dans la cuve palier après palier', () => {
    const r = calcTurbid(base)!;
    const G = 3.63;
    expect(r.rows[0].mashWaterL).toBeCloseTo(0.63 * G, 10);
    expect(r.rows[1].mashWaterL).toBeCloseTo((0.63 + 0.91) * G, 10);
    expect(r.rows[2].mashWaterL).toBeCloseTo((0.63 + 0.91 - 0.26 + 1.29) * G, 10);
    expect(r.rows[3].mashWaterL).toBeCloseTo((0.63 + 0.91 - 0.26 + 1.29 - 1.05 + 1.29) * G, 10);
    expect(r.rows[3].thickness).toBeCloseTo(r.rows[3].mashWaterL / G, 10);
    expect(r.mashWaterL).toBeCloseTo((0.63 + 0.91 + 1.29 + 1.29) * G, 10);
  });
  it('estime la température après le retour du moût trouble (environ 75 °C)', () => {
    const r = calcTurbid(base)!;
    const G = 3.63, water = (0.63 + 0.91 - 0.26 + 1.29 - 1.05 + 1.29) * G, drawn = 1.31 * G;
    const mass = GRAIN_HEAT * G + water;
    expect(r.mixC).toBeCloseTo((mass * 72 + drawn * 85) / (mass + drawn), 10);
    expect(r.mixC).toBeGreaterThan(74);
    expect(r.mixC).toBeLessThan(77);
    expect(calcTurbid({ ...base, holdC: 100 })!.mixC).toBeGreaterThan(r.mixC);
  });
  it('en déduit les premiers jets, le rinçage, la bière et les durées', () => {
    const r = calcTurbid(base)!;
    expect(r.firstRunL).toBeCloseTo(r.mashWaterL - 3.63, 10);
    expect(r.spargeL).toBeCloseTo(30 - r.firstRunL, 10);
    expect(r.postBoilL).toBeCloseTo(19.5, 10);
    expect(r.beerL).toBeCloseTo(19, 10);
    expect(calcTurbid({ ...base, grainKg: 7.26 })!.beerL).toBeCloseTo(38, 10);
    expect(r.mashMinutes).toBe(10 + 5 + 30 + 20 + 20);
    expect(r.warnings).toEqual([]);
  });
  it('signale les situations impossibles', () => {
    const s = (temp: number, waterPerKg: number, drawPerKg = 0) => ({ temp, min: 10, waterPerKg, drawPerKg });
    expect(calcTurbid({ ...base, steps: [s(45, 0.63), s(40, 1)] })!.warnings[0]).toContain('plus chaud');
    expect(calcTurbid({ ...base, steps: [s(45, 0.63, 2)] })!.warnings[0]).toContain('soutirage');
    expect(calcTurbid({ ...base, preBoilL: 2 })!.warnings.join(' ')).toContain('aucun rinçage');
    expect(calcTurbid({ ...base, grainC: 50 })!.warnings[0]).toContain('plus chaud que le grain');
  });
  it('refuse des données incomplètes', () => {
    expect(calcTurbid({ ...base, grainKg: 0 })).toBeNull();
    expect(calcTurbid({ ...base, steps: [] })).toBeNull();
    expect(calcTurbid({ ...base, steps: [{ temp: 45, min: 10, waterPerKg: 0, drawPerKg: 0 }] })).toBeNull();
    expect(calcTurbid({ ...base, steps: [{ temp: NaN, min: 1, waterPerKg: 1, drawPerKg: 0 }] })).toBeNull();
    expect(calcTurbid({ ...base, preBoilL: NaN })).toBeNull();
  });
});
