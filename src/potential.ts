/** Potentiel d’un malt : densité obtenue avec 1 lb dans 1 gallon, par exemple 1,037 pour un malt de base courant. Lié au rendement en extrait (%). */

/** Points de densité par % d’extrait (même base que le calcul de la densité initiale : 384,6 points x litres par kg pour un extrait de 100 %). */
const POINTS_PER_PCT = 384.6 / 8.3454 / 100;

export const potentialFromExtract = (extractPct: number): number => 1 + (extractPct * POINTS_PER_PCT) / 1000;

/** Rendement en extrait (%), arrondi au dixième, pour un potentiel donné. */
export const extractFromPotential = (potential: number): number => Math.round(((potential - 1) * 1000) / POINTS_PER_PCT * 10) / 10;

/** Lit « 1,037 », « 1.037 » ou « 37 » (points) ; null si ce n’est pas un potentiel plausible. */
export function parsePotential(s: string): number | null {
  const v = parseFloat(s.trim().replace(',', '.'));
  if (!Number.isFinite(v)) return null;
  if (v >= 1 && v < 1.1) return v;
  if (v >= 20 && v <= 50) return 1 + v / 1000;
  return null;
}

export const fmtPotential = (extractPct: number, decimals = 3): string => potentialFromExtract(extractPct).toFixed(decimals).replace('.', ',');
