import { useEffect, useRef, useState } from 'react';

const fmt = (x: number, d: number) => x.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });

/**
 * Fenêtre pour ajuster une valeur de la recette (DI ou IBU) : boutons moins et plus (Maj : pas ×10), flèches du clavier,
 * ou saisie d’une nouvelle valeur. Les changements s’appliquent en direct ; « Annuler » (ou Échap) rétablit la recette d’avant.
 */
export default function ValueDialog(p: {
  title: string; unit?: string; value: number; achieved: number | null; decimals: number; step: number; min: number; max: number;
  range: [number, number]; hint: string; disabledReason?: string;
  /** Interprète une saisie : renvoie la valeur, ou null si elle n’est pas valide. */
  parse: (text: string) => number | null;
  onChange: (v: number) => void; onValidate: () => void; onCancel: () => void;
}) {
  const [target, setTarget] = useState(p.value);
  const [text, setText] = useState(fmt(p.value, p.decimals));
  const inputRef = useRef<HTMLInputElement>(null);
  const cancel = useRef(p.onCancel);
  cancel.current = p.onCancel;
  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') cancel.current(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  const off = !!p.disabledReason;
  const round = (v: number) => Math.round(Math.min(p.max, Math.max(p.min, v)) * 10 ** p.decimals) / 10 ** p.decimals;
  const apply = (v: number) => { const x = round(v); setTarget(x); setText(fmt(x, p.decimals)); p.onChange(x); };
  const commit = () => {
    const v = p.parse(text);
    if (v === null) setText(fmt(target, p.decimals)); else apply(v);
  };
  const stepBy = (dir: 1 | -1, shift: boolean) => apply(target + dir * p.step * (shift ? 10 : 1));
  return (
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) p.onCancel(); }}>
      <div className="modal small" role="dialog" aria-modal="true" aria-label={`Ajuster ${p.title}`}>
        <div className="modal-head">
          <div><h2>{p.title}</h2><p className="sub">attendu pour le style : {fmt(p.range[0], p.decimals)}–{fmt(p.range[1], p.decimals)}{p.unit ? ` ${p.unit}` : ''}</p></div>
          <button className="x" aria-label="Annuler" title="Annuler" onClick={p.onCancel}>×</button>
        </div>
        <div className="vstep">
          <button className="add" aria-label="Diminuer" title={`Moins ${fmt(p.step, p.decimals)} (Maj : ×10)`} disabled={off} onClick={(e) => stepBy(-1, e.shiftKey)}>−</button>
          <input ref={inputRef} aria-label="Nouvelle valeur" inputMode="decimal" disabled={off} value={text}
            onChange={(e) => setText(e.target.value)} onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); commit(); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); stepBy(1, e.shiftKey); }
              else if (e.key === 'ArrowDown') { e.preventDefault(); stepBy(-1, e.shiftKey); }
            }} />
          <button className="add" aria-label="Augmenter" title={`Plus ${fmt(p.step, p.decimals)} (Maj : ×10)`} disabled={off} onClick={(e) => stepBy(1, e.shiftKey)}>+</button>
        </div>
        {p.achieved !== null && <p className="obtained">Valeur obtenue : <b>{fmt(p.achieved, p.decimals)}</b>{p.unit ? ` ${p.unit}` : ''}</p>}
        <p className="hint">{p.disabledReason ?? p.hint}</p>
        <div className="modal-foot">
          <button className="save" onClick={p.onValidate}>Valider</button>
          <button className="add" onClick={p.onCancel}>Annuler</button>
        </div>
      </div>
    </div>
  );
}
