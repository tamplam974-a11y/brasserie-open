/** Stock de malts (en kg) et de houblons (en g) : une ligne par achat, avec la quantité en stock et l’historique des retraits. */
import { HOPS, MALTS, hopId, maltId } from './data/ingredients';
import type { RecipeState } from './library';

export interface Withdrawal { date: string; amount: number }
export interface Lot { id: string; ingredientId: string; name: string; value: string; date: string; quantity: string; log: Withdrawal[] }
export interface Stock { malts: Lot[]; hops: Lot[] }
export const STOCK_KEY = 'brasserie-open:stock';

const num = (s: string) => parseFloat(String(s).replace(',', '.'));
const fmtNum = (x: number, d: number) => String(Math.round(x * 10 ** d) / 10 ** d).replace('.', ',');
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const today = () => new Date().toISOString().slice(0, 10);

export const newLot = (): Lot => ({
  id: Math.random().toString(36).slice(2, 9), ingredientId: '', name: '', value: '', date: today(), quantity: '', log: [],
});

/** Quantité actuellement en stock. */
export const quantity = (l: Lot): number => num(l.quantity) || 0;
/** Total déjà retiré de cette ligne. */
export const removed = (l: Lot): number => l.log.reduce((s, w) => s + w.amount, 0);

/** Remet les données à plat. Les anciens lots (quantité initiale et retrait) sont convertis : quantité = initiale moins retrait. */
export function cleanLots(x: unknown): Lot[] {
  return (Array.isArray(x) ? (x as Record<string, unknown>[]) : [])
    .filter((l) => l && typeof l === 'object' && typeof l.id === 'string')
    .map((l) => {
      const old = l.quantity === undefined;
      const initial = num(str(l.initial)) || 0, withdrawn = num(str(l.withdrawn)) || 0;
      const log = Array.isArray(l.log)
        ? (l.log as Record<string, unknown>[]).filter((w) => w && typeof w.amount === 'number' && Number.isFinite(w.amount)).map((w) => ({ date: str(w.date), amount: w.amount as number }))
        : old && withdrawn > 0 ? [{ date: '', amount: withdrawn }] : [];
      return {
        id: l.id as string, ingredientId: str(l.ingredientId), name: str(l.name), value: str(l.value), date: str(l.date),
        quantity: old ? fmtNum(Math.max(0, initial - withdrawn), 3) : str(l.quantity), log,
      };
    });
}

export function loadStock(): Stock {
  try {
    const o = JSON.parse(localStorage.getItem(STOCK_KEY) ?? '{}') as Record<string, unknown>;
    return { malts: cleanLots(o.malts).map((l) => ({ ...l, ingredientId: maltId(l.ingredientId) })), hops: cleanLots(o.hops).map((l) => ({ ...l, ingredientId: hopId(l.ingredientId) })) };
  } catch {
    return { malts: [], hops: [] };
  }
}

export function saveStock(s: Stock): void {
  try { localStorage.setItem(STOCK_KEY, JSON.stringify(s)); } catch { /* stockage indisponible */ }
}

/** Retire une quantité d’une ligne, sans descendre sous zéro ; garde la trace du retrait. */
export function withdraw(lot: Lot, amount: number, decimals: number, date = today()): { lot: Lot; taken: number } {
  const taken = Math.min(quantity(lot), amount);
  if (!(taken > 0)) return { lot, taken: 0 };
  return { lot: { ...lot, quantity: fmtNum(quantity(lot) - taken, decimals), log: [...lot.log, { date, amount: taken }] }, taken };
}

/** Annule le dernier retrait d’une ligne. */
export function undoWithdrawal(lot: Lot, decimals: number): Lot {
  const last = lot.log[lot.log.length - 1];
  if (!last) return lot;
  return { ...lot, quantity: fmtNum(quantity(lot) + last.amount, decimals), log: lot.log.slice(0, -1) };
}

export interface Need { ingredientId: string; amount: number; name?: string }
const plain = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Retire des quantités du stock en commençant par les achats les plus anciens (premier entré, premier sorti).
 * Renvoie de nouvelles lignes (celles d’origine ne sont pas modifiées) et ce qui manque.
 */
export function deduct(lots: Lot[], needs: Need[], decimals: number, date = today()): { lots: Lot[]; missing: Need[] } {
  const out = lots.map((l) => ({ ...l }));
  const total = new Map<string, { amount: number; name?: string }>();
  for (const n of needs) if (n.ingredientId && n.amount > 0) total.set(n.ingredientId, { amount: (total.get(n.ingredientId)?.amount ?? 0) + n.amount, name: n.name });
  const missing: Need[] = [];
  for (const [id, { amount, name }] of total) {
    let rest = amount;
    // une ligne dont le nom a été saisi à la main compte aussi si son nom est celui de l’ingrédient
    const mine = out.filter((l) => l.ingredientId === id || (!l.ingredientId && !!name && !!l.name && plain(l.name) === plain(name))).sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
    for (const l of mine) {
      if (rest <= 0) break;
      const r = withdraw(l, rest, decimals, date);
      Object.assign(l, r.lot);
      rest -= r.taken;
    }
    if (rest > 1e-9) missing.push({ ingredientId: id, amount: rest });
  }
  return { lots: out, missing };
}

/** Quantités de malts (kg) et de houblons (g) utilisées par une recette. */
export function needsFromRecipe(d: RecipeState): { malts: Need[]; hops: Need[] } {
  return {
    malts: d.mrows.map((r) => ({ ingredientId: r.id, name: MALTS.find((m) => m.id === r.id)?.name, amount: num(r.kg) || 0 })),
    hops: d.hrows.map((r) => ({ ingredientId: r.id, name: HOPS.find((h) => h.id === r.id)?.name, amount: num(r.grams) || 0 })),
  };
}
