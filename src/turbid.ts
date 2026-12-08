import { strikeTemperature } from './engine';

/** Capacité thermique du grain par rapport à l’eau (même constante que le calcul de l’eau d’empâtage). */
export const GRAIN_HEAT = 0.41;

/** Le programme de Cantillon est exprimé pour 19 L de bière, soit 3,63 kg de grain : les volumes sont donnés par kilo de grain. */
export const CANTILLON_BEER_L = 19;
export const CANTILLON_GRAIN_KG = 3.63;

/**
 * Un palier du programme, avec des volumes en litres PAR KILO de grain :
 * l’eau d’empâtage (1er palier) ou l’eau bouillante ajoutée, et le moût trouble soutiré à la fin du palier.
 */
export interface TurbidStep { temp: number; min: number; waterPerKg: number; drawPerKg: number }

/** Programme de Cantillon ramené à 19 L de bière (3,63 kg de grain). */
export const CANTILLON_STEPS: TurbidStep[] = [
  { temp: 45, min: 10, waterPerKg: 0.63, drawPerKg: 0 },
  { temp: 58, min: 5, waterPerKg: 0.91, drawPerKg: 0.26 },
  { temp: 65, min: 30, waterPerKg: 1.29, drawPerKg: 1.05 },
  { temp: 72, min: 20, waterPerKg: 1.29, drawPerKg: 0 },
];

export interface TurbidInput {
  grainKg: number; grainC: number;
  steps: TurbidStep[];
  /** Température du moût trouble chauffé avant d’être reversé (sert à estimer la température après le retour). */
  holdC: number;
  /** Température du palier après le retour du moût trouble (environ 75 °C chez Cantillon) et sa durée. */
  returnC: number; returnMin: number;
  preBoilL: number; absorbLPerKg: number; boilH: number; evapLPerH: number;
}

export interface TurbidRow {
  targetC: number; min: number;
  /** Eau ajoutée à ce palier : eau d’empâtage pour le premier, eau bouillante ensuite. */
  waterL: number;
  /** Eau dans la cuve après l’ajout, avant le soutirage. */
  mashWaterL: number; thickness: number;
  /** Moût trouble soutiré à la fin du palier. */
  drawL: number;
}

export interface TurbidResult {
  strikeL: number; strikeC: number;
  rows: TurbidRow[];
  drawnL: number;
  /** Température estimée de la cuve après le retour du moût trouble (bilan de chaleur), à comparer à la température du programme. */
  mixC: number;
  /** Eau totale dans la cuve à la fin de l’empâtage, moût trouble reversé compris. */
  mashWaterL: number;
  firstRunL: number; spargeL: number; postBoilL: number; mashMinutes: number;
  /** Volume de bière correspondant à ce grain, en gardant les proportions du programme de Cantillon. */
  beerL: number;
  warnings: string[];
}

const ok = (...v: number[]) => v.every((x) => Number.isFinite(x));

/**
 * Turbid mash d’après un programme exprimé par kilo de grain (celui de Cantillon par défaut) :
 * l’appli en déduit, pour le grain de l’utilisateur, l’eau d’empâtage, les eaux bouillantes et les soutirages de moût trouble.
 * Indépendant de toute recette.
 */
export function calcTurbid(i: TurbidInput): TurbidResult | null {
  if (!ok(i.grainKg, i.grainC, i.holdC, i.returnC, i.returnMin, i.preBoilL, i.absorbLPerKg, i.boilH, i.evapLPerH)) return null;
  if (!(i.grainKg > 0) || !i.steps.length || !(i.steps[0].waterPerKg > 0)) return null;
  if (!i.steps.every((s) => ok(s.temp, s.min, s.waterPerKg, s.drawPerKg) && s.min >= 0 && s.waterPerKg >= 0 && s.drawPerKg >= 0)) return null;
  const warnings: string[] = [];
  const G = i.grainKg;
  const strikeL = G * i.steps[0].waterPerKg;
  const strikeC = strikeTemperature(i.steps[0].temp, i.grainC, i.steps[0].waterPerKg);
  if (i.steps[0].temp <= i.grainC) warnings.push('Le premier palier doit être plus chaud que le grain.');
  let water = 0, drawn = 0;
  const rows: TurbidRow[] = [];
  i.steps.forEach((s, k) => {
    if (k > 0 && s.temp <= i.steps[k - 1].temp) warnings.push(`Palier ${k + 1} : ${s.temp} °C n’est pas plus chaud que le palier précédent (${i.steps[k - 1].temp} °C).`);
    water += G * s.waterPerKg;
    let drawL = G * s.drawPerKg;
    if (drawL > water) {
      warnings.push(`Palier ${k + 1} : soutirage de ${Math.round(drawL * 100) / 100} L impossible, il n’y a que ${Math.round(water * 100) / 100} L de liquide dans la cuve.`);
      drawL = water;
    }
    rows.push({ targetC: s.temp, min: s.min, waterL: G * s.waterPerKg, mashWaterL: water, thickness: water / G, drawL });
    water -= drawL;
    drawn += drawL;
  });
  const last = i.steps[i.steps.length - 1].temp;
  const mass = GRAIN_HEAT * G + water;
  const mixC = drawn > 0 ? (mass * last + drawn * i.holdC) / (mass + drawn) : last;
  const mashWaterL = water + drawn;
  const firstRunL = Math.max(0, mashWaterL - i.absorbLPerKg * G);
  if (i.preBoilL < firstRunL) warnings.push('Le volume avant ébullition visé est inférieur aux premiers jets : aucun rinçage nécessaire.');
  return {
    strikeL, strikeC, rows, drawnL: drawn, mixC, mashWaterL, firstRunL,
    spargeL: Math.max(0, i.preBoilL - firstRunL), postBoilL: i.preBoilL - i.evapLPerH * i.boilH,
    mashMinutes: i.steps.reduce((s, x) => s + x.min, 0) + i.returnMin,
    beerL: (G * CANTILLON_BEER_L) / CANTILLON_GRAIN_KG, warnings,
  };
}
