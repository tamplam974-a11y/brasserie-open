import { useEffect, useRef } from 'react';
import { STYLES } from './data/styles';
import { compute, type RecipeState } from './library';

const f = (x: number, d = 1) => x.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });

/** Tableau comparant les recettes ouvertes en onglets (chiffres des modifications en cours comprises). */
export default function CompareTabs({ rows, activeId, onPick, onClose }: {
  rows: { id: string; data: RecipeState; edited: boolean }[]; activeId: string; onPick: (id: string) => void; onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal wide-modal" role="dialog" aria-modal="true" aria-label="Comparaison des recettes ouvertes">
        <div className="modal-head">
          <div><h2>Comparer les recettes ouvertes</h2><p className="sub">Un clic sur un nom ouvre la recette.</p></div>
          <button ref={closeRef} className="x" aria-label="Fermer" title="Fermer" onClick={onClose}>×</button>
        </div>
        <div className="stkwrap">
          <table className="tbl tight cmp">
            <thead>
              <tr><th>Recette</th><th>Style</th><th>Date</th><th>Volume</th><th>DI</th><th>DF</th><th>Alcool</th><th>IBU</th><th>EBC</th><th>IBU/DI</th></tr>
            </thead>
            <tbody>
              {rows.map(({ id, data: d, edited }) => {
                const r = compute(d);
                return (
                  <tr key={id} className={id === activeId ? 'on' : ''}>
                    <td><button className="linklike" onClick={() => { onPick(id); onClose(); }}>{edited ? '• ' : ''}{d.name.trim() || 'Sans titre'}</button></td>
                    <td>{STYLES.find((s) => s.id === d.styleId)?.name ?? '–'}</td>
                    <td>{d.brewDate || '–'}</td>
                    <td>{d.vol} L</td>
                    <td>{r ? f(r.og, 3) : '–'}</td><td>{r ? f(r.fg, 3) : '–'}</td><td>{r ? `${f(r.abv)} %` : '–'}</td>
                    <td>{r ? f(r.ibu, 0) : '–'}</td><td>{r ? f(r.ebc, 0) : '–'}</td><td>{r ? f(r.buGu, 2) : '–'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="modal-foot"><button className="add" onClick={onClose}>Fermer</button></div>
      </div>
    </div>
  );
}
