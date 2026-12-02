import { useRef, useState } from 'react';

/**
 * Choix d’ingrédient avec appel rapide : on tape quelques lettres, on valide avec Entrée ou un clic.
 * Avec `onFree`, un nom tapé qui n’est pas dans le catalogue est conservé tel quel (affiché grâce à `freeText`).
 */
export function Picker<T extends { id: string; name: string; brand?: string }>(p: {
  items: T[]; value: string; label: string; onPick: (id: string) => void; freeText?: string; onFree?: (text: string) => void;
  /** Texte toujours affiché quand le champ n’est pas en cours de saisie (ex. « Liste »), à la place de l’élément choisi. */
  display?: string; placeholder?: string; className?: string;
}) {
  const current = p.items.find((x) => x.id === p.value);
  const [q, setQ] = useState<string | null>(null);
  const [hi, setHi] = useState(0);
  const handled = useRef(false);
  const plain = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const found = q === null ? [] : p.items.filter((x) => plain(`${x.brand ?? ''} ${x.name}`).includes(plain(q)));
  const shown = p.display ?? current?.name ?? p.freeText ?? '';
  const pick = (x: T, input: HTMLElement | null) => { handled.current = true; p.onPick(x.id); setQ(null); input?.blur(); };
  const leave = () => {
    const text = (q ?? '').trim();
    if (!handled.current && p.onFree && text && text !== shown) {
      const exact = p.items.find((x) => plain(x.name) === plain(text));
      if (exact) p.onPick(exact.id); else p.onFree(text);
    }
    handled.current = false;
    setQ(null);
  };
  return (
    <div className={p.className ? `picker ${p.className}` : 'picker'}>
      <input
        role="combobox" aria-expanded={q !== null} aria-label={p.label} placeholder={p.placeholder ?? 'Tapez pour chercher…'} title="Cliquez, puis tapez quelques lettres pour chercher"
        value={q ?? shown}
        onFocus={(e) => { setQ(''); setHi(0); e.target.select(); }}
        onChange={(e) => { setQ(e.target.value); setHi(0); }}
        onBlur={leave}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setHi(Math.min(hi + 1, found.length - 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(Math.max(hi - 1, 0)); }
          else if (e.key === 'Enter' && found[hi]) { e.preventDefault(); pick(found[hi], e.currentTarget); }
          else if (e.key === 'Enter') { e.currentTarget.blur(); }
          else if (e.key === 'Escape') { handled.current = true; setQ(null); e.currentTarget.blur(); }
        }}
      />
      {q !== null && found.length > 0 && (
        <ul className="pick-list" role="listbox">
          <li className="pick-info" role="presentation">{found.length} résultat{found.length > 1 ? 's' : ''}</li>
          {found.map((x, i) => (
            <li key={x.id} role="option" aria-selected={i === hi} className={i === hi ? 'on' : ''}
              onMouseDown={(e) => { e.preventDefault(); pick(x, e.currentTarget.closest('.picker')?.querySelector('input') ?? null); }}>
              {x.name}{x.brand ? <small> {x.brand}</small> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
