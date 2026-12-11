/**
 * Double mash (empâtage double) : le moût du premier empâtage sert de liquide au second, avec du grain neuf, pour atteindre une densité
 * qu'un seul empâtage ne permet pas (barleywine, etc.). Calcul indépendant de toute recette, par bilan de sucre dans les liquides.
 *
 * Modèle simplifié (voir les hypothèses affichées dans l'onglet) :
 * - le sucre dissous se répartit uniformément dans le liquide de la cuve ; ce que le grain retient (absorption) garde la même densité ;
 * - la densité du moût ne peut pas dépasser une limite pratique (au-delà, les sucres se dissolvent mal et les enzymes ralentissent) ;
 * - un rinçage récupère une part du sucre retenu qui croît avec l'eau utilisée (1 - exp(-eau / liquide retenu)) ;
 * - l'eau de rinçage est répartie entre les deux lits de grain de façon à récupérer le plus de sucre possible.
 */

/** Points de densité x litres apportés par 1 kg de malt dont l'extrait est de 100 % (même base que le reste de l'application). */
export const POINTS_L_PER_KG = 384.6;
/** Volume occupé par le grain dans la cuve, par kg. */
export const GRAIN_L_PER_KG = 0.7;

export interface DoubleMashInput {
  grainKg: number;
  /** Part du grain dans le premier empâtage, en %. */
  share1Pct: number;
  /** Rendement en extrait du malt (%). */
  extractPct: number;
  /** Part de l'extrait potentiel qui se dissout dans chaque empâtage (%). */
  efficiencyPct: number;
  /** Eau du premier empâtage, en L par kg de grain. */
  ratio1: number;
  /** Liquide minimal du second empâtage, en L par kg de grain : l'eau manquante est ajoutée au moût du premier. */
  minRatio2: number;
  absorbLPerKg: number;
  /** Densité maximale du moût dans la cuve d'empâtage (SG, ex. 1,120). */
  maxGravity: number;
  /** Volume visé dans le fermenteur et pertes avant (trub, houblon, cuve). */
  targetVolumeL: number; lossL: number;
  boilMin: number; evapLPerH: number;
  /** Capacité de la cuve d'empâtage (L), facultative : sert à signaler un dépassement et à borner la recherche de la meilleure eau d'empâtage. */
  tunL?: number;
}

export interface DoubleMashResult {
  grain1Kg: number; grain2Kg: number;
  water1L: number; wort1L: number; gravity1: number;
  /** Eau ajoutée au moût du premier empâtage pour le second. */
  extraWaterL: number; liquor2L: number; wort2L: number; gravity2: number;
  /** Eau de rinçage sur le lit du second empâtage (R2) et du premier (R1), et densité de leur moût. */
  rinse1L: number; rinse2L: number; rinseGravity1: number; rinseGravity2: number;
  preBoilL: number; preBoilGravity: number;
  evaporatedL: number; postBoilL: number; fermenterL: number;
  og: number;
  /** Rendement global : sucre recueilli / sucre potentiel de tout le grain. */
  efficiencyPct: number;
  /** Densité maximale qu'on obtiendrait en recueillant tout le sucre dissous, pour le même volume final. */
  maxOg: number;
  totalWaterL: number;
  /** Volume de cuve nécessaire pour le plus gros des deux empâtages (liquide + grain, à 0,7 L par kg de grain). */
  tunNeededL: number;
  warnings: string[];
}

const ok = (...v: number[]) => v.every((x) => Number.isFinite(x));

/** Eau de rinçage par lit pour récupérer le plus de sucre avec `total` litres (égalise le gain marginal des deux lits). */
function allocateRinse(total: number, retained: [number, number], conc: [number, number]): [number, number] {
  if (total <= 0) return [0, 0];
  const need = (lambda: number) => conc.reduce((s, c, i) => s + (c > lambda ? retained[i] * Math.log(c / lambda) : 0), 0);
  let lo = 1e-9, hi = Math.max(conc[0], conc[1]);
  if (hi <= lo) return [0, 0];
  for (let k = 0; k < 100; k++) {
    const mid = (lo + hi) / 2;
    if (need(mid) > total) lo = mid; else hi = mid;
  }
  const lambda = (lo + hi) / 2;
  return [0, 1].map((i) => (conc[i] > lambda ? retained[i] * Math.log(conc[i] / lambda) : 0)) as [number, number];
}

export function calcDoubleMash(i: DoubleMashInput): DoubleMashResult | null {
  if (!ok(i.grainKg, i.share1Pct, i.extractPct, i.efficiencyPct, i.ratio1, i.minRatio2, i.absorbLPerKg, i.maxGravity, i.targetVolumeL, i.lossL, i.boilMin, i.evapLPerH)) return null;
  if (!(i.grainKg > 0) || !(i.share1Pct > 0 && i.share1Pct < 100) || !(i.extractPct > 0 && i.efficiencyPct > 0) || !(i.targetVolumeL > 0)) return null;
  if (!(i.ratio1 > i.absorbLPerKg) || i.absorbLPerKg < 0 || !(i.maxGravity > 1) || i.lossL < 0 || i.boilMin < 0 || i.evapLPerH < 0 || i.minRatio2 < 0) return null;
  const warnings: string[] = [];
  const a = i.absorbLPerKg, cap = (i.maxGravity - 1) * 1000;
  const G1 = (i.grainKg * i.share1Pct) / 100, G2 = i.grainKg - G1;
  const potential = (kg: number) => kg * (i.extractPct / 100) * POINTS_L_PER_KG;
  const dissolvable = (kg: number) => potential(kg) * (i.efficiencyPct / 100);

  // Premier empâtage
  const W1 = i.ratio1 * G1;
  const S1 = Math.min(dissolvable(G1), cap * W1);
  if (S1 < dissolvable(G1) - 1e-9) warnings.push(`Empâtage 1 : la densité atteindrait plus que la limite de ${i.maxGravity.toFixed(3).replace('.', ',')} : une partie du sucre ne se dissout pas.`);
  const c1 = S1 / W1;
  const V1 = W1 - a * G1;

  // Second empâtage : le moût du premier, complété à l'eau si le liquide manque
  const extra = Math.max(0, i.minRatio2 * G2 - V1);
  const L2 = V1 + extra;
  const V2 = L2 - a * G2;
  if (!(V2 > 0)) return null;
  const Sw = c1 * V1;
  const room = Math.max(0, cap * L2 - Sw);
  const S2 = Math.min(dissolvable(G2), room);
  if (S2 < dissolvable(G2) - 1e-9) warnings.push(`Empâtage 2 : la densité atteindrait plus que la limite de ${i.maxGravity.toFixed(3).replace('.', ',')} : seule une partie du grain neuf se dissout (${Math.round((S2 / dissolvable(G2)) * 100)} %).`);
  const c2 = (Sw + S2) / L2;
  const run2 = c2 * V2;
  const ret1 = c1 * a * G1, ret2 = c2 * a * G2;

  // Ébullition et rinçage
  const evaporated = (i.evapLPerH * i.boilMin) / 60;
  const wantedPost = i.targetVolumeL + i.lossL;
  const wantedPre = wantedPost + evaporated;
  let rinseTotal = wantedPre - V2;
  if (rinseTotal < 0) { rinseTotal = 0; warnings.push('Le moût de l’empâtage 2 dépasse déjà le volume avant ébullition visé : aucun rinçage, et le volume final sera plus grand que prévu.'); }
  const [R1, R2] = allocateRinse(rinseTotal, [a * G1, a * G2], [c1, c2]);
  const rec = (retained: number, conc: number, R: number) => (a > 0 && retained > 0 ? conc * retained * (1 - Math.exp(-R / retained)) : 0);
  const rec1 = rec(a * G1, c1, R1), rec2 = rec(a * G2, c2, R2);
  const Stot = run2 + rec1 + rec2;
  const pre = V2 + R1 + R2;
  const post = pre - evaporated;
  if (!(post > 0)) return null;
  const og = 1 + Stot / post / 1000;
  const dissolved = S1 + S2;
  const tunNeeded = Math.max(W1 + GRAIN_L_PER_KG * G1, L2 + GRAIN_L_PER_KG * G2);
  if (i.tunL !== undefined && Number.isFinite(i.tunL) && i.tunL > 0 && tunNeeded > i.tunL + 1e-9) warnings.push(`Cuve d'empâtage trop petite : ${Math.round(tunNeeded * 10) / 10} L nécessaires pour ${Math.round(i.tunL * 10) / 10} L disponibles.`);
  return {
    grain1Kg: G1, grain2Kg: G2, water1L: W1, wort1L: V1, gravity1: 1 + c1 / 1000,
    extraWaterL: extra, liquor2L: L2, wort2L: V2, gravity2: 1 + c2 / 1000,
    rinse1L: R1, rinse2L: R2, rinseGravity1: R1 > 0 ? 1 + rec1 / R1 / 1000 : 1, rinseGravity2: R2 > 0 ? 1 + rec2 / R2 / 1000 : 1,
    preBoilL: pre, preBoilGravity: 1 + Stot / pre / 1000, evaporatedL: evaporated, postBoilL: post, fermenterL: post - i.lossL,
    og, efficiencyPct: (Stot / potential(i.grainKg)) * 100,
    maxOg: 1 + dissolved / (wantedPost - 0) / 1000,
    totalWaterL: W1 + extra + R1 + R2, tunNeededL: tunNeeded, warnings,
  };
}

/** Part du grain dans le premier empâtage (en %, au pas de 1) qui donne la densité la plus haute. */
export function bestShare(i: DoubleMashInput): number | null {
  let best: number | null = null, bestOg = -Infinity;
  for (let p = 5; p <= 95; p++) {
    const r = calcDoubleMash({ ...i, share1Pct: p });
    if (r && r.og > bestOg + 1e-12) { bestOg = r.og; best = p; }
  }
  return best;
}

/** Durée d'ébullition (min, arrondie à la minute supérieure) nécessaire pour atteindre la densité visée ; null si elle n'est pas atteignable. */
export function boilMinutesFor(i: DoubleMashInput, targetOg: number): number | null {
  if (!(i.evapLPerH > 0) || !ok(targetOg)) return null;
  const og = (m: number) => calcDoubleMash({ ...i, boilMin: m })?.og ?? -Infinity;
  if (og(0) >= targetOg) return 0;
  const MAX = 12 * 60;
  if (og(MAX) < targetOg) return null;
  let lo = 0, hi = MAX;
  for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (og(mid) >= targetOg) hi = mid; else lo = mid; }
  return Math.ceil(hi);
}

/** Eau du premier empâtage (L/kg, au pas de 0,05, de 1,5 à 6) qui donne la densité la plus haute, sans dépasser la cuve si sa capacité est connue. */
export function bestRatio1(i: DoubleMashInput): number | null {
  let best: number | null = null, bestOg = -Infinity;
  for (let k = 30; k <= 120; k++) {
    const ratio1 = k / 20;
    const r = calcDoubleMash({ ...i, ratio1 });
    if (!r || (i.tunL !== undefined && Number.isFinite(i.tunL) && i.tunL > 0 && r.tunNeededL > i.tunL + 1e-9)) continue;
    if (r.og > bestOg + 1e-12) { bestOg = r.og; best = ratio1; }
  }
  return best;
}
