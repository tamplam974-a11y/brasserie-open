import { useEffect, useRef } from 'react';
import { srmColor } from './beerColor';
import { HOPS, MALTS, YEASTS } from './data/ingredients';
import { STYLES } from './data/styles';
import { USE_LABEL, compute, computeWater, preBoilGravity, yeastIds, type RecipeState } from './library';

const f = (x: number, d = 1) => x.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const num = (s: string) => parseFloat(String(s).replace(',', '.'));

/** Fenêtre de résumé d’une recette : chiffres clés, ingrédients, empâtage, eau et notes. */
export default function RecipeSummary({ data: d, onClose, onOpen }: { data: RecipeState; onClose: () => void; onOpen: () => void }) {
  const r = compute(d);
  const { water, strikeC } = computeWater(d);
  const pre = preBoilGravity(d);
  const style = STYLES.find((s) => s.id === d.styleId);
  const yeasts = yeastIds(d).map((id) => YEASTS.find((y) => y.id === id)).filter((y): y is NonNullable<typeof y> => !!y);
  const kg = d.mrows.reduce((s, m) => s + (num(m.kg) || 0), 0);
  const closeRef = useRef<HTMLButtonElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  const notes: [string, string][] = [['Avant le brassage', d.notes.before], ['Pendant le brassage', d.notes.during], ['Après le brassage', d.notes.after]];
  return (
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={`Résumé de la recette ${d.name}`}>
        <div className="modal-head">
          <span className="swatch-dot" style={{ background: r ? srmColor(r.srm) : 'var(--line)' }} />
          <div>
            <h2>{d.name}</h2>
            <p className="sub">{style ? `${style.id} – ${style.name}` : d.styleId} · {d.vol} L · rendement {d.eff} %{d.brewDate ? ` · brassage ${d.brewDate}` : ''}</p>
          </div>
          <button ref={closeRef} className="x" aria-label="Fermer" title="Fermer" onClick={onClose}>×</button>
        </div>
        {r && (
          <div className="chips">
            {[['DI', f(r.og, 3)], ['DF', f(r.fg, 3)], ['Alcool', `${f(r.abv)} %`], ['IBU', f(r.ibu, 0)], ['EBC', f(r.ebc, 0)], ['IBU/DI', f(r.buGu, 2)]].map(([k, v]) => (
              <span className="chip" key={k}><small>{k}</small><b>{v}</b></span>
            ))}
          </div>
        )}
        <h3>Malts ({f(kg, 2)} kg)</h3>
        <table className="tbl tight">
          <tbody>
            {d.mrows.map((m, i) => {
              if (!m.id) return null;
              const k = MALTS.find((x) => x.id === m.id);
              const q = num(m.kg) || 0;
              return (
                <tr key={i}>
                  <td>{k?.name ?? m.id}</td><td>{m.ebc ?? (k ? f(k.ebc, 0) : '–')} EBC</td>
                  <td>{f(q, 2)} kg</td><td>{kg > 0 ? f((q / kg) * 100) : '–'} %</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <h3>Houblons</h3>
        <table className="tbl tight">
          <tbody>
            {d.hrows.map((h, i) => !h.id ? null : (
              <tr key={i}>
                <td>{HOPS.find((x) => x.id === h.id)?.name ?? h.id}</td><td>{h.aa} %</td><td>{h.grams} g</td>
                <td>{USE_LABEL[h.use]}{h.use === 'hopstand' ? ` ${h.temp} °C` : ''}{h.use !== 'dryhop' ? ` · ${h.min} min` : ''}</td>
                <td>{r ? f(r.hopIbu[i] ?? 0) : '–'} IBU</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h3>Levure{yeasts.length > 1 ? 's' : ''}</h3>
        {yeasts.length ? yeasts.map((y) => <p key={y.id}>{`${y.name} · ${y.attenuationPct === undefined ? 'atténuation non précisée' : `atténuation ${y.attenuationPct} %`}${y.tempC ? ` · ${y.tempC} °C` : ''}`}</p>) : <p>Aucune levure choisie.</p>}
        <h3>Empâtage et eau</h3>
        <p>{d.mash.length ? d.mash.map((s) => `${s.name} ${s.temp} °C, ${s.min} min`).join(' · ') : 'Aucun palier.'}</p>
        {water && (
          <p>
            Eau d’empâtage : <b>{f(water.strikeL)} L</b>{strikeC !== null ? <> à <b>{f(strikeC, 0)} °C</b></> : null}
            {' · '}rinçage : <b>{f(water.spargeL)} L</b>{' · '}volume pré-ébullition : <b>{f(water.preBoilL)} L</b>
            {pre !== null && <>{' · '}densité pré-ébullition : <b>{f(pre, 3)}</b></>}
          </p>
        )}
        {notes.some(([, t]) => t.trim()) && <h3>Notes</h3>}
        {notes.map(([k, t]) => t.trim() ? <p key={k} className="notes-text"><b>{k} :</b> {t}</p> : null)}
        <div className="modal-foot">
          <button className="save" onClick={onOpen}>Ouvrir la recette</button>
          <button className="add" onClick={onClose}>Fermer</button>
        </div>
      </div>
    </div>
  );
}
