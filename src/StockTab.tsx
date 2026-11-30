import { useEffect, useState } from 'react';
import { HOPS, MALTS } from './data/ingredients';
import type { RecipeState } from './library';
import { Picker } from './Picker';
import { deduct, loadStock, needsFromRecipe, newLot, quantity, removed, saveStock, undoWithdrawal, withdraw, type Lot, type Need, type Stock } from './stock';

const f = (x: number, d: number) => x.toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: d });
const num = (s: string) => parseFloat(s.replace(',', '.'));
type Item = { id: string; name: string; brand?: string };

function Lots(p: {
  title: string; items: Item[]; valueLabel: string; unit: 'kg' | 'g'; decimals: number; hideEmpty: boolean;
  lots: Lot[]; onChange: (l: Lot[]) => void; defaultValue: (id: string) => string; onNote: (t: string) => void;
}) {
  const [draft, setDraft] = useState<Record<string, string>>({});
  const update = (i: number, patch: Partial<Lot>) => p.onChange(p.lots.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const apply = (i: number) => {
    const l = p.lots[i];
    const amount = num(draft[l.id] ?? '');
    if (!(amount > 0)) return;
    const r = withdraw(l, amount, p.decimals);
    p.onChange(p.lots.map((x, j) => (j === i ? r.lot : x)));
    setDraft({ ...draft, [l.id]: '' });
    p.onNote(r.taken < amount ? `Stock insuffisant pour « ${l.name || 'ce lot'} » : retrait limité à ${f(r.taken, p.decimals)} ${p.unit}.` : '');
  };
  const total = p.lots.reduce((s, l) => s + quantity(l), 0);
  return (
    <section>
      <div className="top">
        <h2>{p.title}</h2>
        <button className="add" onClick={() => p.onChange([...p.lots, newLot()])}>+ Lot</button>
      </div>
      <div className="stkwrap">
        <div className="row stk head" aria-hidden="true">
          <span>Nom</span><span>{p.valueLabel}</span><span>Date d’achat</span>
          <span>Quantité ({p.unit})</span><span>Retrait ({p.unit})</span><span /><span />
        </div>
        {p.lots.map((l, i) => {
          const empty = l.log.length > 0 && quantity(l) <= 0;
          if (empty && p.hideEmpty) return null;
          return (
            <div className={empty ? 'row stk spent' : 'row stk'} key={l.id}>
              <Picker label={`${p.title} : nom`} items={p.items} value={l.ingredientId}
                freeText={l.name} onFree={(text) => update(i, { ingredientId: '', name: text })}
                onPick={(id) => update(i, { ingredientId: id, name: p.items.find((x) => x.id === id)?.name ?? '', value: p.defaultValue(id) })} />
              <input aria-label={p.valueLabel} inputMode="decimal" value={l.value} onChange={(e) => update(i, { value: e.target.value })} />
              <input type="date" aria-label="Date d’achat" value={l.date} onChange={(e) => update(i, { date: e.target.value })} />
              <input aria-label="Quantité" inputMode="decimal" value={l.quantity} onChange={(e) => update(i, { quantity: e.target.value })}
                title={`Déjà retiré de ce lot : ${f(removed(l), p.decimals)} ${p.unit}`} />
              <div className="wd">
                <input aria-label="Retrait" inputMode="decimal" placeholder={p.unit} value={draft[l.id] ?? ''}
                  onChange={(e) => setDraft({ ...draft, [l.id]: e.target.value })}
                  onKeyDown={(e) => { if (e.key === 'Enter') apply(i); }} />
                <button className="add" title="Retirer cette quantité du stock" onClick={() => apply(i)}>Retirer</button>
              </div>
              <button className="x" aria-label="Annuler le dernier retrait" disabled={l.log.length === 0}
                title={l.log.length ? `Annuler le dernier retrait (${f(l.log[l.log.length - 1].amount, p.decimals)} ${p.unit})` : 'Aucun retrait à annuler'}
                onClick={() => p.onChange(p.lots.map((x, j) => (j === i ? undoWithdrawal(x, p.decimals) : x)))}>↶</button>
              <button className="x" aria-label="Supprimer la ligne" title="Supprimer la ligne" onClick={() => p.onChange(p.lots.filter((_, j) => j !== i))}>×</button>
            </div>
          );
        })}
      </div>
      {p.lots.length === 0 && <p className="hint">Aucun achat enregistré. Cliquez sur « + Lot » pour en ajouter un.</p>}
      <p className="hint">Total en stock : <b>{f(total, p.decimals)} {p.unit}</b></p>
    </section>
  );
}

/** Stock de malts et de houblons, avec retrait par ligne et retrait automatique de la recette en cours. */
export default function StockTab({ recipe }: { recipe: RecipeState | null }) {
  const [stock, setStock] = useState<Stock>(loadStock);
  const [note, setNote] = useState('');
  const [hideEmpty, setHideEmpty] = useState(false);
  useEffect(() => { saveStock(stock); }, [stock]);
  const withdrawRecipe = () => {
    if (!recipe || !window.confirm(`Retirer du stock les ingrédients de « ${recipe.name} » ?`)) return;
    const needs = needsFromRecipe(recipe);
    const m = deduct(stock.malts, needs.malts, 3);
    const h = deduct(stock.hops, needs.hops, 1);
    setStock({ malts: m.lots, hops: h.lots });
    const list = (xs: Need[], items: Item[], unit: string) =>
      xs.map((n) => `${items.find((i) => i.id === n.ingredientId)?.name ?? n.ingredientId} (${f(n.amount, 2)} ${unit})`);
    const missing = [...list(m.missing, MALTS, 'kg'), ...list(h.missing, HOPS, 'g')];
    setNote(missing.length ? `Retiré, mais le stock ne suffit pas pour : ${missing.join(', ')}.` : `Ingrédients de « ${recipe.name} » retirés du stock.`);
  };
  return (
    <div className="wide">
      <section>
        <div className="top">
          <h2>Stock</h2>
          <button className="save" disabled={!recipe} title="Retire du stock les malts et houblons de la recette ouverte dans l’onglet Accueil" onClick={withdrawRecipe}>
            Déduire la recette en cours
          </button>
        </div>
        <p className="hint">
          Un achat par ligne : saisissez la quantité achetée. Pour retirer, tapez une quantité dans « Retrait » puis Entrée ou « Retirer » : elle est
          soustraite de la quantité (↶ annule le dernier retrait). « Déduire la recette en cours » retire d’un coup les malts et houblons de la
          recette ouverte, en commençant par les achats les plus anciens : à utiliser une seule fois par brassin.
        </p>
        <label className="chk-line"><input type="checkbox" checked={hideEmpty} onChange={(e) => setHideEmpty(e.target.checked)} /> Masquer les lots épuisés</label>
        {note && <p className="hint"><b>{note}</b></p>}
      </section>
      <Lots title="Malts" items={MALTS} valueLabel="EBC" unit="kg" decimals={2} hideEmpty={hideEmpty} lots={stock.malts} onNote={setNote}
        onChange={(malts) => setStock({ ...stock, malts })} defaultValue={(id) => String(MALTS.find((m) => m.id === id)?.ebc ?? '').replace('.', ',')} />
      <Lots title="Houblons" items={HOPS} valueLabel="AA (%)" unit="g" decimals={1} hideEmpty={hideEmpty} lots={stock.hops} onNote={setNote}
        onChange={(hops) => setStock({ ...stock, hops })} defaultValue={(id) => String(HOPS.find((h) => h.id === id)?.aa ?? '').replace('.', ',')} />
    </div>
  );
}
