import { strikeTemperature } from './engine';

/** Capacité thermique du grain par rapport à l’eau (même constante que le calcul de l’eau d’empâtage). */
export const GRAIN_HEAT = 0.41;

/** Un palier de l’empâtage : température visée, durée, et volume de moût trouble prélevé à la fin du palier (0 = aucun). */
export interface TurbidStep { temp: number; min: number; draw: number }

export interface TurbidInput {
  grainKg: number; grainC: number;
  /** Eau d’empâtage par kilo de grain au départ (très épais : environ 0,5 à 0,6 L/kg). */
  ratio: number;
  /** Température de l’eau ajoutée pour monter les paliers (100 °C : eau bouillante). */
  infusionC: number;
  /** Cuve : équivalent en litres d’eau, pour tenir compte de la chaleur qu’elle absorbe. */
  vesselL: number;
  steps: TurbidStep[];
  /** Température à laquelle le moût trouble est maintenu avant d’être remis dans la cuve. */
  holdC: number;
  /** Température visée après le retour du moût trouble, et durée du palier. */
  finalC: number; finalMin: number;
  preBoilL: number; absorbLPerKg: number; boilH: number; evapLPerH: number;
}

export interface TurbidRow { targetC: number; infusionL: number; waterL: number; thickness: number; drawL: number; min: number }

export interface TurbidResult {
  strikeL: number; strikeC: number;
  rows: TurbidRow[];
  /** Total du moût trouble prélevé. */
  drawnL: number;
  /** Température de la cuve juste après le retour du moût trouble, avant tout ajout d’eau. */
  mixC: number;
  /** Eau bouillante à ajouter après le retour pour atteindre la température visée (0 si inutile). */
  extraL: number;
  afterC: number;
  /** Eau totale dans la cuve à la fin de l’empâtage. */
  mashWaterL: number;
  firstRunL: number; spargeL: number; postBoilL: number; mashMinutes: number;
  warnings: string[];
}

const ok = (...v: number[]) => v.every((x) => Number.isFinite(x));

/**
 * Calcul d’un turbid mash : eau d’empâtage, eaux bouillantes à ajouter à chaque palier, moût trouble prélevé puis remis, eau de rinçage.
 * Indépendant de toute recette. Modèle simple : bilan de chaleur par mélange (eau = 1, grain = 0,41), sans pertes de chaleur autres que la cuve.
 */
export function calcTurbid(i: TurbidInput): TurbidResult | null {
  if (!ok(i.grainKg, i.grainC, i.ratio, i.infusionC, i.vesselL, i.holdC, i.finalC, i.finalMin, i.preBoilL, i.absorbLPerKg, i.boilH, i.evapLPerH)) return null;
  if (!(i.grainKg > 0 && i.ratio > 0 && i.infusionC > 0) || !i.steps.length) return null;
  if (!i.steps.every((s) => ok(s.temp, s.min, s.draw) && s.min >= 0 && s.draw >= 0)) return null;
  const warnings: string[] = [];
  const G = i.grainKg;
  const heat = (water: number) => GRAIN_HEAT * G + water + Math.max(0, i.vesselL);
  const strikeL = G * i.ratio;
  const strikeC = strikeTemperature(i.steps[0].temp, i.grainC, i.ratio);
  if (i.steps[0].temp <= i.grainC) warnings.push('Le premier palier doit être plus chaud que le grain.');
  let water = strikeL, temp = i.steps[0].temp, drawn = 0;
  const rows: TurbidRow[] = [];
  const draw = (k: number, wanted: number) => {
    if (wanted <= water) return wanted;
    warnings.push(`Palier ${k + 1} : prélèvement de ${wanted} L impossible, il n’y a que ${Math.round(water * 100) / 100} L de liquide dans la cuve.`);
    return water;
  };
  i.steps.forEach((s, k) => {
    let infusion = 0;
    if (k > 0) {
      if (s.temp <= temp) warnings.push(`Palier ${k + 1} : ${s.temp} °C n’est pas plus chaud que le palier précédent (${temp} °C), aucune eau n’est ajoutée.`);
      else if (i.infusionC <= s.temp) warnings.push(`Palier ${k + 1} : une eau à ${i.infusionC} °C ne permet pas d’atteindre ${s.temp} °C.`);
      else {
        infusion = (heat(water) * (s.temp - temp)) / (i.infusionC - s.temp);
        water += infusion;
        temp = s.temp;
      }
    }
    const drawL = draw(k, s.draw);
    rows.push({ targetC: s.temp, infusionL: infusion, waterL: water, thickness: water / G, drawL, min: s.min });
    water -= drawL;
    drawn += drawL;
  });
  const mass = heat(water);
  const mixC = drawn > 0 ? (mass * temp + drawn * i.holdC) / (mass + drawn) : temp;
  let extraL = 0, afterC = mixC;
  if (mixC < i.finalC) {
    if (i.infusionC > i.finalC) { extraL = ((mass + drawn) * (i.finalC - mixC)) / (i.infusionC - i.finalC); afterC = i.finalC; }
    else warnings.push(`Une eau à ${i.infusionC} °C ne permet pas d’atteindre ${i.finalC} °C après le retour du moût trouble.`);
  }
  const mashWaterL = water + drawn + extraL;
  const firstRunL = Math.max(0, mashWaterL - i.absorbLPerKg * G);
  if (i.preBoilL < firstRunL) warnings.push('Le volume avant ébullition visé est inférieur aux premiers jets : aucun rinçage nécessaire.');
  return {
    strikeL, strikeC, rows, drawnL: drawn, mixC, extraL, afterC, mashWaterL, firstRunL,
    spargeL: Math.max(0, i.preBoilL - firstRunL), postBoilL: i.preBoilL - i.evapLPerH * i.boilH,
    mashMinutes: i.steps.reduce((s, x) => s + x.min, 0) + i.finalMin, warnings,
  };
}
