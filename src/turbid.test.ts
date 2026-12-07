import { describe, expect, it } from 'vitest';
import { strikeTemperature } from './engine';
import { GRAIN_HEAT, calcTurbid, type TurbidInput } from './turbid';

const base: TurbidInput = {
  grainKg: 6, grainC: 20, ratio: 0.6, infusionC: 100, vesselL: 0,
  steps: [{ temp: 45, min: 20, draw: 0 }, { temp: 58, min: 10, draw: 1 }, { temp: 66, min: 30, draw: 3 }, { temp: 72, min: 30, draw: 0 }],
  holdC: 85, finalC: 76, finalMin: 10, preBoilL: 30, absorbLPerKg: 1, boilH: 3, evapLPerH: 3.5,
};

describe('turbid mash', () => {
  it('calcule l’eau d’empâtage avec la formule habituelle', () => {
    const r = calcTurbid(base)!;
    expect(r.strikeL).toBeCloseTo(3.6, 10);
    expect(r.strikeC).toBeCloseTo(strikeTemperature(45, 20, 0.6), 10);
    expect(r.strikeC).toBeCloseTo(62.1, 1);
  });
  it('ajoute à chaque palier l’eau bouillante qui équilibre la chaleur', () => {
    const r = calcTurbid(base)!;
    // palier 2 : 6 kg de grain + 3,6 L d’eau à 45 °C, eau à 100 °C pour atteindre 58 °C
    expect(r.rows[1].infusionL).toBeCloseTo(((GRAIN_HEAT * 6 + 3.6) * 13) / 42, 8);
    expect(r.rows[1].infusionL).toBeCloseTo(1.876, 2);
    expect(r.rows[1].waterL).toBeCloseTo(3.6 + r.rows[1].infusionL, 10);
    // bilan de chaleur : chaleur avant + chaleur de l’eau ajoutée = chaleur après
    for (let k = 1; k < 4; k++) {
      const row = r.rows[k], prev = r.rows[k - 1];
      const waterBefore = prev.waterL - prev.drawL;
      const m = GRAIN_HEAT * 6 + waterBefore;
      expect(m * prev.targetC + row.infusionL * 100).toBeCloseTo((m + row.infusionL) * row.targetC, 8);
    }
    expect(r.rows[2].thickness).toBeCloseTo(r.rows[2].waterL / 6, 10);
  });
  it('remet le moût trouble : température du mélange, puis eau bouillante si elle est trop basse', () => {
    const r = calcTurbid(base)!;
    expect(r.drawnL).toBeCloseTo(4, 10);
    expect(r.mixC).toBeGreaterThan(76);
    expect(r.mixC).toBeLessThan(78);
    expect(r.extraL).toBe(0);
    expect(r.afterC).toBeCloseTo(r.mixC, 10);
    const chaud = calcTurbid({ ...base, finalC: 80 })!;
    expect(chaud.extraL).toBeGreaterThan(0);
    expect(chaud.afterC).toBe(80);
    expect(chaud.mashWaterL).toBeCloseTo(calcTurbid(base)!.mashWaterL + chaud.extraL, 10);
  });
  it('en déduit les premiers jets, le rinçage et le volume après ébullition', () => {
    const r = calcTurbid(base)!;
    expect(r.firstRunL).toBeCloseTo(r.mashWaterL - 6, 10);
    expect(r.spargeL).toBeCloseTo(30 - r.firstRunL, 10);
    expect(r.postBoilL).toBeCloseTo(30 - 3.5 * 3, 10);
    expect(r.mashMinutes).toBe(20 + 10 + 30 + 30 + 10);
    expect(r.warnings).toEqual([]);
  });
  it('demande plus d’eau bouillante quand la cuve absorbe de la chaleur', () => {
    const a = calcTurbid(base)!, b = calcTurbid({ ...base, vesselL: 2 })!;
    expect(b.rows[1].infusionL).toBeGreaterThan(a.rows[1].infusionL);
  });
  it('signale les situations impossibles', () => {
    expect(calcTurbid({ ...base, steps: [{ temp: 45, min: 20, draw: 0 }, { temp: 40, min: 10, draw: 0 }] })!.warnings[0]).toContain('plus chaud');
    expect(calcTurbid({ ...base, infusionC: 60 })!.warnings.join(' ')).toContain('ne permet pas d’atteindre');
    expect(calcTurbid({ ...base, steps: [{ temp: 45, min: 20, draw: 10 }] })!.warnings[0]).toContain('prélèvement');
    expect(calcTurbid({ ...base, preBoilL: 2 })!.warnings.join(' ')).toContain('aucun rinçage');
    expect(calcTurbid({ ...base, grainC: 50 })!.warnings[0]).toContain('plus chaud que le grain');
  });
  it('refuse des données incomplètes', () => {
    expect(calcTurbid({ ...base, grainKg: 0 })).toBeNull();
    expect(calcTurbid({ ...base, ratio: NaN })).toBeNull();
    expect(calcTurbid({ ...base, steps: [] })).toBeNull();
    expect(calcTurbid({ ...base, steps: [{ temp: NaN, min: 1, draw: 0 }] })).toBeNull();
  });
});
