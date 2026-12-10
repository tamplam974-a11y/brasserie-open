import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

import { HOPS, MALTS, YEASTS } from './data/ingredients';
import { STYLES, type Range } from './data/styles';
import { parseBeerXml, recipeToBeerXml } from './beerxml';
import { gaugeHue } from './gauge';
import BeerMug from './BeerMug';
import { srmColor } from './beerColor';
import CompareTabs from './CompareTabs';
import { loadTabs, saveTabs } from './openTabs';
import ValueDialog from './ValueDialog';
import { Picker } from './Picker';
import { sortItems, type Sort } from './recipeSort';
import { FAMILIES, FAMILY_COLORS, aromaProfile } from './aroma';
import { YEAST_COLORS, YEAST_FAMILIES, yeastProfile } from './yeastProfile';
import {
  USE_DEFAULTS, blankRecipe, compute, computeWater, defaultRecipe, loadLibrary, normalizeBrewDate, preBoilGravity, newId, parseRecipeHtml, recipeToHtml,
  saveLibrary, scaleRecipe, type HopRow, type Library, type MaltRow, type MashStep, type Notes, type RecipeState, type WaterParams,
} from './library';

const num = (s: string) => parseFloat(s.replace(',', '.'));
const fmt = (x: number, d = 1) =>
  x.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });

const fmtIn = (x: number, d: number) => String(Math.round(x * 10 ** d) / 10 ** d).replace('.', ',');

/** Champ de poids avec boutons + et − (et flèches haut/bas du clavier). */
function Stepper(p: { label: string; value: string; step: number; decimals: number; onChange: (v: string) => void }) {
  const bump = (dir: 1 | -1) =>
    p.onChange(fmtIn(Math.max(0, (num(p.value) || 0) + dir * p.step), p.decimals));
  return (
    <div className="stepper">
      <input
        aria-label={p.label}
        inputMode="decimal"
        value={p.value}
        onChange={(e) => p.onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            bump(e.key === 'ArrowUp' ? 1 : -1);
          }
        }}
      />
      <span className="steps">
        <button type="button" tabIndex={-1} aria-label={`Augmenter (${p.label})`} onClick={() => bump(1)}>+</button>
        <button type="button" tabIndex={-1} aria-label={`Diminuer (${p.label})`} onClick={() => bump(-1)}>−</button>
      </span>
    </div>
  );
}

const hueColor = (v: number, [lo, hi]: Range) => `hsl(${gaugeHue(v, lo, hi)} 70% var(--gl))`;

function Gauge(p: {
  label: string; value: number; range: Range; d?: number;
  step?: number; hint?: string; onDragStart?: () => void; onDrag?: (v: number) => void;
}) {
  const [lo, hi] = p.range;
  const min = lo - (hi - lo), max = hi + (hi - lo);
  const pos = (x: number) => Math.min(100, Math.max(0, ((x - min) / (max - min)) * 100));
  const d = p.d ?? 1;
  const color = `hsl(${gaugeHue(p.value, lo, hi)} 70% var(--gl))`;
  const g = (h: number) => `hsl(${h} 70% var(--gl))`;
  const grad = `linear-gradient(to right, ${g(0)} 0%, ${g(60)} ${pos(lo - (hi - lo) / 2)}%, ${g(120)} ${pos(lo)}%, ${g(120)} ${pos(hi)}%, ${g(60)} ${pos(hi + (hi - lo) / 2)}%, ${g(0)} 100%)`;
  const track = useRef<HTMLDivElement>(null);
  const live = !!p.onDrag;
  const valueAt = (clientX: number) => {
    const b = track.current!.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (clientX - b.left) / b.width));
    return min + t * (max - min);
  };
  const handlers = live
    ? {
        role: 'slider' as const, tabIndex: 0, title: p.hint, 'aria-label': p.label,
        'aria-valuemin': min, 'aria-valuemax': max, 'aria-valuenow': p.value,
        onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          p.onDragStart?.();
          p.onDrag!(valueAt(e.clientX));
        },
        onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) p.onDrag!(valueAt(e.clientX));
        },
        onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
          e.preventDefault();
          p.onDragStart?.();
          p.onDrag!(p.value + (e.key === 'ArrowRight' ? 1 : -1) * (p.step ?? (max - min) / 100));
        },
      }
    : {};
  return (
    <div className="gauge">
      <div className="gl"><span>{p.label}</span><b style={{ color }}>{fmt(p.value, d)}</b></div>
      <div className={live ? 'track live' : 'track'} ref={track} style={{ background: grad }} {...handlers}>
        <i className="mark" style={{ left: `${pos(p.value)}%` }} />
      </div>
      <small>attendu : {fmt(lo, d)}–{fmt(hi, d)}</small>
    </div>
  );
}

/** Petit indicateur (DI, IBU, EBC) coloré selon l’écart au style. */
function Chip({ label, value, color, onClick, aria }: { label: string; value: string; color?: string; onClick?: () => void; aria?: string }) {
  const b = <b style={color ? { color } : undefined}>{value}</b>;
  if (!onClick) return <span className="chip"><small>{label}</small>{b}</span>;
  return (
    <span className="chip"><small>{label}</small>
      <button className="chipbtn" aria-label={aria} title="Cliquer pour ajuster cette valeur" onClick={onClick}>{b}</button>
    </span>
  );
}

/** Liste d’options groupée par marque. */
function Opts<T extends { id: string; name: string; brand?: string }>({ items }: { items: T[] }) {
  const groups = [...new Set(items.map((x) => x.brand ?? 'Génériques'))];
  return (
    <>
      {groups.map((g) => (
        <optgroup key={g} label={g}>
          {items.filter((x) => (x.brand ?? 'Génériques') === g).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </optgroup>
      ))}
    </>
  );
}

const NOTE_FIELDS: [keyof Notes, string, string][] = [
  ['before', 'Avant le brassage', 'Idées, courses, matériel, objectifs…'],
  ['during', 'Pendant le brassage', 'Températures réelles, densités mesurées, incidents…'],
  ['after', 'Après le brassage', 'Fermentation, dégustation, améliorations…'],
];

/** Diagramme en toile d’araignée coloré (une couleur par axe). */
function Radar({ labels, values, colors }: { labels: string[]; values: number[]; colors: string[] }) {
  const n = labels.length, cx = 180, cy = 97, R = 74;
  const angle = (i: number) => (Math.PI * 2 * i) / n - Math.PI / 2;
  const pt = (i: number, r: number): [number, number] => [cx + r * Math.cos(angle(i)), cy + r * Math.sin(angle(i))];
  const rv = (i: number) => (R * values[i]) / 5;
  const poly = (r: (i: number) => number) => labels.map((_, i) => pt(i, r(i)).join(',')).join(' ');
  return (
    <svg className="radar" viewBox="0 0 360 196" role="img" aria-label={`Diagramme : ${labels.join(', ')}`}>
      {[1, 2, 3, 4, 5].map((k) => <polygon key={k} className="ring" points={poly(() => (R * k) / 5)} />)}
      {labels.map((_, i) => <line key={i} className="axis" x1={cx} y1={cy} x2={pt(i, R)[0]} y2={pt(i, R)[1]} />)}
      {labels.map((_, i) => {
        const j = (i + 1) % n;
        return (
          <polygon key={i} points={`${cx},${cy} ${pt(i, rv(i)).join(',')} ${pt(j, rv(j)).join(',')}`}
            fill={values[i] >= values[j] ? colors[i] : colors[j]} fillOpacity={0.45} />
        );
      })}
      <polygon className="outline" points={poly(rv)} />
      {labels.map((l, i) => {
        const [x, y] = pt(i, R + 10);
        const c = Math.cos(angle(i));
        return (
          <g key={l}>
            {values[i] > 0 && <circle cx={pt(i, rv(i))[0]} cy={pt(i, rv(i))[1]} r={3} fill={colors[i]} />}
            <text x={x} y={y + 3} textAnchor={Math.abs(c) < 0.2 ? 'middle' : c > 0 ? 'start' : 'end'} style={{ fill: colors[i] }}>
              {l}{values[i] > 0 ? ` ${values[i].toFixed(1)}` : ''}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const WATER_FIELDS: [keyof WaterParams, string][] = [
  ['ratio', 'Eau/grain (L/kg)'], ['absorb', 'Absorption (L/kg)'], ['evap', 'Évaporation (L/h)'],
  ['boil', 'Ébullition (min)'], ['loss', 'Pertes (L)'], ['grainTemp', 'Grain (°C)'],
];

export default function RecipeBuilder({ openRequest, deleteRequest, reorderRequest, importRequest, sort, onLibraryChange, onSnapshot }: {
  openRequest?: { id: string; n: number } | null;
  deleteRequest?: { id: string; n: number } | null;
  reorderRequest?: { ids: string[]; n: number } | null;
  importRequest?: { recipes: RecipeState[]; n: number } | null;
  sort?: Sort;
  onLibraryChange?: () => void;
  onSnapshot?: (d: RecipeState) => void;
}) {
  const [lib, setLib] = useState<Library>(loadLibrary);
  // Recettes ouvertes en onglets ; les modifications non mémorisées des onglets inactifs sont gardées dans `drafts`.
  const [tabs, setTabs] = useState<string[]>(() => loadTabs(lib));
  const drafts = useRef<Record<string, RecipeState>>({});
  const [cmp, setCmp] = useState(false);
  useEffect(() => { saveTabs(tabs); }, [tabs]);
  const [init] = useState<RecipeState>(() => lib.items.find((x) => x.id === lib.current)!.data);
  const [name, setName] = useState(init.name);
  const [brewDate, setBrewDate] = useState(init.brewDate);
  const [styleId, setStyleId] = useState(init.styleId);
  const [vol, setVol] = useState(init.vol);
  const [eff, setEff] = useState(init.eff);
  const [yeastId, setYeastId] = useState(init.yeastId);
  const [extraYeasts, setExtraYeasts] = useState<string[]>(init.extraYeasts);
  const [mrows, setM] = useState<MaltRow[]>(init.mrows);
  const [hrows, setH] = useState<HopRow[]>(init.hrows);
  const [mash, setMash] = useState<MashStep[]>(init.mash);
  const [water, setWater] = useState<WaterParams>(init.water);
  const [notes, setNotes] = useState<Notes>(init.notes);
  const [showNotes, setShowNotes] = useState(false);
  const [resizeTo, setResizeTo] = useState<string | null>(null);
  const [saveAs, setSaveAs] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const snapshot = (): RecipeState => ({ name, brewDate: normalizeBrewDate(brewDate) ?? brewDate, styleId, vol, eff, yeastId, extraYeasts, mrows, hrows, mash, water, notes });
  const apply = (d: RecipeState) => {
    setName(d.name); setBrewDate(d.brewDate); setStyleId(d.styleId); setVol(d.vol); setEff(d.eff); setYeastId(d.yeastId); setExtraYeasts(d.extraYeasts);
    setM(d.mrows); setH(d.hrows); setMash(d.mash); setWater(d.water); setNotes(d.notes);
  };
  // Historique pour « Retour » : les modifications rapprochées (moins de 0,6 s) forment une seule étape.
  const past = useRef<RecipeState[]>([]);
  const prev = useRef<RecipeState>(init);
  const lastEdit = useRef(0);
  const [undoCount, setUndoCount] = useState(0);
  const key = JSON.stringify(snapshot());
  useEffect(() => {
    if (key === JSON.stringify(prev.current)) return;
    const now = Date.now();
    if (now - lastEdit.current > 600) {
      past.current.push(prev.current);
      if (past.current.length > 50) past.current.shift();
      setUndoCount(past.current.length);
    }
    lastEdit.current = now;
    prev.current = JSON.parse(key) as RecipeState;
  }, [key]);
  useEffect(() => { onSnapshot?.(JSON.parse(key) as RecipeState); }, [key]);
  const undo = () => {
    const d = past.current.pop();
    if (!d) return;
    prev.current = d;
    setUndoCount(past.current.length);
    apply(d);
  };
  /** Charge une autre recette (bibliothèque, import) et repart d’un historique vide. */
  const load = (d: RecipeState) => { past.current = []; prev.current = d; setUndoCount(0); apply(d); };
  const flash = (t: string) => { setMsg(t); setTimeout(() => setMsg(''), 2500); };
  const stored = lib.items.find((x) => x.id === lib.current);
  const dirty = !stored || JSON.stringify(stored.data) !== JSON.stringify(snapshot());
  const persist = (next: Library) => {
    setLib(next);
    try { saveLibrary(next); onLibraryChange?.(); return true; } catch { flash('Mémorisation impossible dans ce navigateur'); return false; }
  };
  const dateBad = normalizeBrewDate(brewDate) === null;
  const save = () => {
    if (dateBad) { flash('Date de brassage invalide : format MM/AA, par exemple 11/26'); return; }
    const nm = name.trim() || 'Sans titre';
    setName(nm);
    const items = lib.items.map((x) => (x.id === lib.current ? { ...x, data: { ...snapshot(), name: nm } } : x));
    if (persist({ ...lib, items })) flash('Recette mémorisée ✓');
  };
  /** Garde les modifications non mémorisées de la recette ouverte avant de passer à un autre onglet. */
  const stashCurrent = () => {
    if (dirty) drafts.current[lib.current] = snapshot(); else delete drafts.current[lib.current];
  };
  const add = (data: RecipeState) => {
    const id = newId();
    stashCurrent();
    setTabs([...tabs, id]);
    persist({ current: id, items: [...lib.items, { id, data }] });
    load(data);
  };
  const addMany = (ds: RecipeState[]) => {
    const items = ds.map((data) => ({ id: newId(), data }));
    if (!items.length) return;
    const last = items[items.length - 1];
    stashCurrent();
    setTabs([...tabs, last.id]);
    persist({ current: last.id, items: [...lib.items, ...items] });
    load(last.data);
  };
  const exportXml = () => {
    const url = URL.createObjectURL(new Blob([recipeToBeerXml(snapshot())], { type: 'application/xml' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(name.trim() || 'recette').replace(/[^\p{L}\p{N}]+/gu, '-')}.xml`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const importXml = (file: File | undefined) => {
    if (!file) return;
    file.text().then((t) => {
      const ds = parseBeerXml(t);
      if (ds) { addMany(ds); flash(`${ds.length} recette(s) importée(s) ✓`); } else flash('BeerXML non reconnu');
    });
  };
  const createClone = () => {
    if (dateBad) { flash('Date de brassage invalide : format MM/AA, par exemple 11/26'); return; }
    const nm = (saveAs ?? '').trim() || `${name.trim() || 'Recette'} (copie)`;
    const data = { ...snapshot(), name: nm };
    const id = newId();
    delete drafts.current[lib.current];
    setTabs(tabs.map((t) => (t === lib.current ? id : t)));
    persist({ current: id, items: [...lib.items, { id, data }] });
    load(data);
    setSaveAs(null);
    flash('Clone créé ✓ : l’original est conservé');
  };
  const ebcOf = (id: string) => {
    const e = MALTS.find((x) => x.id === id)?.ebc;
    return e === undefined ? '–' : fmt(e, e < 10 ? 1 : 0);
  };
  // Demande d’ouverture venue de l’onglet « Mes recettes ».
  useEffect(() => {
    if (openRequest) switchTo(openRequest.id);
  }, [openRequest]);
  useEffect(() => {
    if (deleteRequest) removeId(deleteRequest.id);
  }, [deleteRequest]);
  // Recettes importées depuis l’onglet « Mes recettes » : ajoutées à la bibliothèque, la recette ouverte ne change pas.
  useEffect(() => {
    if (!importRequest) return;
    persist({ ...lib, items: [...lib.items, ...importRequest.recipes.map((data) => ({ id: newId(), data }))] });
  }, [importRequest]);
  // Nouvel ordre des recettes demandé depuis l’onglet « Mes recettes ».
  useEffect(() => {
    if (!reorderRequest) return;
    const wanted = reorderRequest.ids;
    const byId = new Map(lib.items.map((x) => [x.id, x]));
    const items = [...wanted.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : [])), ...lib.items.filter((x) => !wanted.includes(x.id))];
    persist({ ...lib, items });
  }, [reorderRequest]);
  const hasNotes = Object.values(notes).some((t) => t.trim());
  const applyResize = () => {
    const nv = num(resizeTo ?? '');
    if (!(nv > 0) || !(num(vol) > 0)) { flash('Volume invalide'); return; }
    const d = scaleRecipe(snapshot(), nv);
    setVol(d.vol); setM(d.mrows); setH(d.hrows);
    setResizeTo(null);
    flash(`Recette redimensionnée (×${fmt(nv / num(vol), 2)})`);
  };
  const newRecipe = () => add(blankRecipe('Nouvelle recette'));
  /** Ouvre une recette dans un onglet (ou revient à son onglet) : les modifications des autres onglets sont gardées. */
  const switchTo = (id: string) => {
    const it = lib.items.find((x) => x.id === id);
    if (!it || id === lib.current) return;
    stashCurrent();
    setTabs(tabs.includes(id) ? tabs : [...tabs, id]);
    persist({ ...lib, current: id });
    const draft = drafts.current[id];
    delete drafts.current[id];
    load(draft ?? it.data);
  };
  const tabData = (id: string): RecipeState => (id === lib.current ? snapshot() : drafts.current[id] ?? lib.items.find((x) => x.id === id)!.data);
  const tabDirty = (id: string) => {
    const d = drafts.current[id], st = lib.items.find((x) => x.id === id);
    return !!d && !!st && JSON.stringify(d) !== JSON.stringify(st.data);
  };
  const closeTab = (id: string) => {
    if (tabs.length < 2) return;
    const isActive = id === lib.current;
    if ((isActive ? dirty : tabDirty(id)) && !window.confirm(`Fermer « ${tabData(id).name.trim() || 'Sans titre'} » sans mémoriser les modifications ?`)) return;
    const rest = tabs.filter((t) => t !== id);
    delete drafts.current[id];
    setTabs(rest);
    if (!isActive) return;
    const next = rest[Math.min(tabs.indexOf(id), rest.length - 1)];
    const it = lib.items.find((x) => x.id === next)!;
    const draft = drafts.current[next];
    delete drafts.current[next];
    persist({ ...lib, current: next });
    load(draft ?? it.data);
  };
  const removeId = (target: string) => {
    const item = lib.items.find((x) => x.id === target);
    if (!item || !window.confirm(`Supprimer « ${item.data.name} » ?`)) return;
    const items = lib.items.filter((x) => x.id !== target);
    delete drafts.current[target];
    if (!items.length) {
      const d = blankRecipe('Nouvelle recette');
      const id = newId();
      setTabs([id]);
      persist({ current: id, items: [{ id, data: d }] });
      load(d);
      return;
    }
    const rest = tabs.filter((t) => t !== target);
    if (target !== lib.current) { setTabs(rest); persist({ ...lib, items }); return; }
    const next = rest[Math.min(tabs.indexOf(target), rest.length - 1)] ?? items[0].id;
    const draft = drafts.current[next];
    delete drafts.current[next];
    setTabs(rest.includes(next) ? rest : [...rest, next]);
    persist({ current: next, items });
    load(draft ?? items.find((x) => x.id === next)!.data);
  };
  const exportHtml = () => {
    const url = URL.createObjectURL(new Blob([recipeToHtml(snapshot())], { type: 'text/html' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(name.trim() || 'recette').replace(/[^\p{L}\p{N}]+/gu, '-')}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const importHtml = (file: File | undefined) => {
    if (!file) return;
    file.text().then((t) => {
      const d = parseRecipeHtml(t);
      if (d) { add(d); flash('Recette importée ✓'); } else flash('Fichier non reconnu');
    });
  };
  const style = STYLES.find((s) => s.id === styleId) ?? STYLES[0];
  const yeast = YEASTS.find((y) => y.id === yeastId);
  const allYeasts = [yeastId, ...extraYeasts].map((id) => YEASTS.find((y) => y.id === id)).filter((y): y is NonNullable<typeof y> => !!y);
  const V = num(vol), E = num(eff);
  const valid = V > 0 && E > 0;
  const r = compute(snapshot());
  const { water: mw, strikeC } = computeWater(snapshot());
  const preBoil = preBoilGravity(snapshot());
  const radar = aromaProfile(hrows.map((h) => ({
    aroma: HOPS.find((x) => x.id === h.id)?.aroma ?? '', grams: num(h.grams) || 0, use: h.use, min: num(h.min) || 0,
  })));
  // Glisser un curseur du bilan : tous les malts (ou tous les houblons amérisants) sont mis à l’échelle.
  const base = useRef<{ mrows: MaltRow[]; hrows: HopRow[]; og: number; ibu: number } | null>(null);
  const startDrag = () => { if (r) base.current = { mrows, hrows, og: r.og, ibu: r.ibu }; };
  const dragOg = (v: number) => {
    const b = base.current;
    if (!b || b.og <= 1) return;
    const f = (Math.round(v * 1000) / 1000 - 1) / (b.og - 1);
    if (f > 0) setM(b.mrows.map((m) => ({ ...m, kg: fmtIn((num(m.kg) || 0) * f, 2) })));
  };
  const dragIbu = (v: number) => {
    const b = base.current;
    if (!b || b.ibu <= 0) return;
    const f = Math.max(0, Math.round(v)) / b.ibu;
    setH(b.hrows.map((h) => (h.use === 'dryhop' ? h : { ...h, grams: fmtIn((num(h.grams) || 0) * f, 1) })));
  };
  // Fenêtre d'ajustement de la DI ou de l'IBU par − / + ou saisie : mêmes calculs que le glissement des curseurs du bilan.
  const [dlg, setDlg] = useState<'og' | 'ibu' | null>(null);
  const openDlg = (k: 'og' | 'ibu') => { startDrag(); setDlg(k); };
  const cancelDlg = () => {
    const b = base.current;
    if (b) { setM(b.mrows); setH(b.hrows); }
    setDlg(null);
  };
  const totalKg = mrows.reduce((s, m) => s + (num(m.kg) || 0), 0);
  return (
    <section className="recipe">
      <div className="rtabs" role="tablist" aria-label="Recettes ouvertes">
        {tabs.filter((id) => lib.items.some((x) => x.id === id)).map((id) => {
          const active = id === lib.current;
          const d = tabData(id);
          const res = compute(d);
          const edited = active ? dirty : tabDirty(id);
          const label = d.name.trim() || 'Sans titre';
          return (
            <div key={id} role="tab" tabIndex={0} aria-selected={active} className={active ? 'rtab on' : 'rtab'}
              title={`${label}${res ? ` — DI ${fmt(res.og, 3)} · IBU ${fmt(res.ibu, 0)} · EBC ${fmt(res.ebc, 0)} · ${fmt(res.abv)} %` : ''}${edited ? ' — modifications non mémorisées' : ''}`}
              onClick={() => switchTo(id)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); switchTo(id); } }}>
              <span className="rtab-dot" style={{ background: res ? srmColor(res.srm) : 'var(--line)' }} />
              <span className="rtab-name">{edited ? '• ' : ''}{label}</span>
              {tabs.length > 1 && <button className="rtab-x" aria-label={`Fermer ${label}`} title="Fermer l’onglet" onClick={(e) => { e.stopPropagation(); closeTab(id); }}>×</button>}
            </div>
          );
        })}
        {tabs.length > 1 && <button className="add rtab-cmp" onClick={() => setCmp(true)} title="Comparer les recettes ouvertes">Comparer</button>}
      </div>
      <div className="inputs">
      <div className="libbar libstack">
        <div className="libline">
          <Picker className="lib" label="Liste des recettes" display="Liste" placeholder="Chercher une recette…" value=""
            items={sortItems(lib.items, sort ?? 'manual').map((x) => ({ id: x.id, name: x.data.name, brand: x.id === lib.current ? 'ouverte' : tabs.includes(x.id) ? 'onglet' : undefined }))}
            onPick={switchTo} />
          <input className="nm rname" aria-label="Nom de la recette" placeholder="Nom de la recette" title="Modifiez le nom, puis cliquez sur Mémoriser" value={name} onChange={(e) => setName(e.target.value)} />
          <input className={dateBad ? 'nm rdate bad' : 'nm rdate'} aria-label="Date de brassage (mois/année)" placeholder="MM/AA" title="Date de brassage : mois/année, par exemple 11/26"
            inputMode="numeric" maxLength={7} value={brewDate} onChange={(e) => setBrewDate(e.target.value)}
            onBlur={() => { const n = normalizeBrewDate(brewDate); if (n !== null) setBrewDate(n); }} />
          <button className="save" onClick={save}>Mémoriser</button>
          <button className="add" onClick={() => setSaveAs(saveAs === null ? `${name.trim() || 'Recette'} (copie)` : null)}>Enregistrer sous</button>
        </div>
        <div className="libline">
          <button className="add" onClick={undo} disabled={!undoCount} title="Annuler la dernière modification">↶ Retour</button>
          <button className="add" onClick={newRecipe}>Nouvelle</button>
          <button className="add" onClick={() => removeId(lib.current)}>Supprimer</button>
          <button className="add" onClick={() => setResizeTo(resizeTo === null ? vol : null)}>Redimensionner</button>
          <button className="add" onClick={() => setShowNotes(!showNotes)}>Notes{hasNotes ? ' ●' : ''}</button>
          <details className="files"><summary className="add">Fichiers ▾</summary><div className="filemenu">
            <button className="add" onClick={exportHtml}>Exporter HTML</button>
            <label className="add">Importer HTML
              <input type="file" accept=".html,text/html" hidden onChange={(e) => { importHtml(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
            <button className="add" onClick={exportXml}>Exporter BeerXML</button>
            <label className="add">Importer BeerXML
              <input type="file" accept=".xml,text/xml,application/xml" hidden onChange={(e) => { importXml(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
          </div></details>
          <span className="saved">{msg || (dirty ? '● non mémorisé' : '')}</span>
        </div>
      </div>
      {saveAs !== null && (
        <div className="panel">
          <span>Nom du clone :</span>
          <input className="wide" aria-label="Nom du clone" value={saveAs} onChange={(e) => setSaveAs(e.target.value)} />
          <button className="save" onClick={createClone}>Créer le clone</button>
          <button className="add" onClick={() => setSaveAs(null)}>Annuler</button>
          <small>L’original reste tel qu’il est mémorisé ; vous continuez sur la copie.</small>
        </div>
      )}
      {resizeTo !== null && (
        <div className="panel">
          <span>Passer de {fmt(num(vol) || 0, 1)} L à</span>
          <input aria-label="Nouveau volume en litres" inputMode="decimal" value={resizeTo} onChange={(e) => setResizeTo(e.target.value)} />
          <span>L</span>
          <button className="save" onClick={applyResize}>Appliquer</button>
          <button className="add" onClick={() => setResizeTo(null)}>Annuler</button>
          <small>Malts et houblons sont multipliés dans la même proportion.</small>
        </div>
      )}
      {showNotes && (
        <div className="notes">
          {NOTE_FIELDS.map(([k, label, ph]) => (
            <label className="field" key={k}><span>{label}</span>
              <textarea rows={3} placeholder={ph} value={notes[k]} onChange={(e) => setNotes({ ...notes, [k]: e.target.value })} /></label>
          ))}
        </div>
      )}
      <div className="top4">
        <div className="field"><span>Style</span>
          <Picker label="Style" value={styleId} onPick={setStyleId} items={STYLES.map((st) => ({ id: st.id, name: `${st.id} – ${st.name}` }))} />
        </div>
        <label className="field"><span>Volume (L)</span>
          <input inputMode="decimal" value={vol} onChange={(e) => setVol(e.target.value)} /></label>
        <label className="field"><span>Rendement (%)</span>
          <input inputMode="decimal" value={eff} onChange={(e) => setEff(e.target.value)} /></label>
      </div>
      <div className="sec"><h3>Malts ({fmt(totalKg, 2)} kg)</h3>
        <div className="chips" aria-label="Indicateurs de la recette">
          <Chip label="DI" value={r ? fmt(r.og, 3) : '–'} color={r ? hueColor(r.og, style.og) : undefined} aria="Ajuster la densité initiale" onClick={r ? () => openDlg('og') : undefined} />
          <Chip label="DF" value={r ? fmt(r.fg, 3) : '–'} color={r ? hueColor(r.fg, style.fg) : undefined} />
          <Chip label="IBU" value={r ? fmt(r.ibu, 0) : '–'} color={r ? hueColor(r.ibu, style.ibu) : undefined} aria="Ajuster l’amertume" onClick={r ? () => openDlg('ibu') : undefined} />
          <Chip label="EBC" value={r ? fmt(r.ebc, 0) : '–'} color={r ? hueColor(r.ebc, [style.srm[0] * 1.97, style.srm[1] * 1.97]) : undefined} />
          <Chip label="ABV" value={r ? `${fmt(r.abv, 1)} %` : '–'} color={r ? hueColor(r.abv, style.abv) : undefined} />
        </div>
        <button className="add" onClick={() => setM([...mrows, { id: '', kg: '' }])}>+ Malt</button></div>
      <div className="row mrow head" aria-hidden="true"><span>Malt</span><span>EBC</span><span>Kilos</span><span>%</span><span /></div>
      {mrows.map((m, i) => (
        <div className="row mrow" key={i}>
          <Picker label="Malt" items={MALTS} value={m.id} onPick={(id) => setM(mrows.map((x, j) => (j === i ? { id, kg: x.kg } : x)))} />
          <input
            className={m.ebc !== undefined ? 'ebc custom' : 'ebc'} inputMode="decimal" aria-label="Couleur du malt en EBC (modifiable)"
            title="EBC du catalogue, modifiable pour cette recette" placeholder={ebcOf(m.id)} value={m.ebc ?? ebcOf(m.id)}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setM(mrows.map((x, j) => (j === i ? { ...x, ebc: e.target.value } : x)))}
            onBlur={() => { if (m.ebc !== undefined && !m.ebc.trim()) setM(mrows.map((x, j) => (j === i ? { id: x.id, kg: x.kg } : x))); }}
          />
          <Stepper label="Kilos" step={0.1} decimals={2} value={m.kg}
            onChange={(v) => setM(mrows.map((x, j) => (j === i ? { ...x, kg: v } : x)))} />
          <output className="pct" aria-label="Pourcentage du malt">{totalKg > 0 ? `${fmt(((num(m.kg) || 0) / totalKg) * 100, 1)} %` : '–'}</output>
          <button onClick={() => setM(mrows.filter((_, j) => j !== i))} aria-label="Supprimer">×</button>
        </div>
      ))}
      <div className="sec"><h3>Houblons</h3><button className="add" onClick={() => setH([...hrows, { id: '', grams: '', aa: '', use: 'boil', min: '60', temp: '100' }])}>+ Houblon</button></div>
      <div className="hops">
        <div className="row hrow head" aria-hidden="true">
          <span>Houblon</span><span>% alpha-acides</span><span>Grammes</span><span>Usage</span>
          <span>Minutes</span><span>°C</span><span>IBU</span><span />
        </div>
        {hrows.map((h, i) => {
          const up = (p: Partial<HopRow>) => setH(hrows.map((x, j) => (j === i ? { ...x, ...p } : x)));
          return (
            <div className="row hrow" key={i}>
              <Picker label="Houblon" items={HOPS} value={h.id} onPick={(id) => {
                const d = HOPS.find((x) => x.id === id)!;
                up({ id: d.id, aa: String(d.aa).replace('.', ',') });
              }} />
              <input aria-label="Alpha-acides en %" inputMode="decimal" value={h.aa} onChange={(e) => up({ aa: e.target.value })} />
              <Stepper label="Grammes" step={5} decimals={1} value={h.grams} onChange={(v) => up({ grams: v })} />
              <select aria-label="Usage" value={h.use} onChange={(e) => up({ use: e.target.value as HopRow['use'], ...USE_DEFAULTS[e.target.value as HopRow['use']] })}>
                <option value="boil">Ébullition</option>
                <option value="fwh">FWH</option>
                <option value="mash">Mash hopping</option>
                <option value="hopstand">Hopstand</option>
                <option value="dryhop">Dry hop</option>
              </select>
              <input aria-label="Minutes" inputMode="decimal" value={h.min} disabled={h.use === 'dryhop'} onChange={(e) => up({ min: e.target.value })} />
              <input aria-label="Température en °C" inputMode="decimal" value={h.use === 'hopstand' ? h.temp : h.use === 'dryhop' || h.use === 'mash' ? '' : '100'} disabled={h.use !== 'hopstand'} onChange={(e) => up({ temp: e.target.value })} />
              <output className="ibu" aria-label="IBU de la ligne">{r ? fmt(r.hopIbu[i] ?? 0, 1) : '–'}</output>
              <button onClick={() => setH(hrows.filter((_, j) => j !== i))} aria-label="Supprimer">×</button>
            </div>
          );
        })}
      </div>
      <p className="hint">Profil aromatique : {hrows.map((h) => HOPS.find((x) => x.id === h.id)?.aroma).join(' / ')}.</p>
      <div className="sec"><h3>Levure</h3></div>
      <div className="row yrow head" aria-hidden="true"><span>Levure</span><span>Atténuation</span><span>Fermentation</span></div>
      <div className="row yrow">
        <Picker label="Levure" items={YEASTS} value={yeastId} onPick={setYeastId} />
        <output className="pct" aria-label="Atténuation typique">{yeast?.attenuationPct !== undefined ? `${yeast.attenuationPct} %` : '–'}</output>
        <output className="pct" aria-label="Température de fermentation">{yeast?.tempC ? `${yeast.tempC} °C` : '–'}</output>
      </div>
      {extraYeasts.map((yid, i) => {
        const y2 = YEASTS.find((y) => y.id === yid);
        return (
          <div className="row yrow more" key={i}>
            <Picker label={`Levure ${i + 2}`} items={YEASTS} value={yid} onPick={(id) => setExtraYeasts(extraYeasts.map((x, j) => (j === i ? id : x)))} />
            <output className="pct" aria-label={`Atténuation de la levure ${i + 2}`}>{y2?.attenuationPct !== undefined ? `${y2.attenuationPct} %` : '–'}</output>
            <output className="pct" aria-label={`Température de la levure ${i + 2}`}>{y2?.tempC ? `${y2.tempC} °C` : '–'}</output>
            <button onClick={() => setExtraYeasts(extraYeasts.filter((_, j) => j !== i))} aria-label={`Supprimer la levure ${i + 2}`} title="Supprimer cette levure">×</button>
          </div>
        );
      })}
      <div className="yadd">
        <button className="add" onClick={() => setExtraYeasts([...extraYeasts, ''])}>+ Levure</button>
        {extraYeasts.length > 0 && <span className="hint">Plusieurs levures : la densité finale utilise l’atténuation la plus élevée.</span>}
        {allYeasts.length > 0 && allYeasts.every((y) => y.attenuationPct === undefined) && <span className="hint">Atténuation non précisée pour cette levure : 75 % supposés pour la densité finale.</span>}
      </div>
      <details className="mash">
        <summary>Empâtage et volumes d’eau</summary>
        <div className="row msrow head" aria-hidden="true"><span>Étape</span><span>°C</span><span>Min</span><span /></div>
        {mash.map((st, i) => {
          const up = (p: Partial<MashStep>) => setMash(mash.map((x, j) => (j === i ? { ...x, ...p } : x)));
          return (
            <div className="row msrow" key={i}>
              <input aria-label="Étape" value={st.name} onChange={(e) => up({ name: e.target.value })} />
              <input aria-label="Température" inputMode="decimal" value={st.temp} onChange={(e) => up({ temp: e.target.value })} />
              <input aria-label="Minutes" inputMode="decimal" value={st.min} onChange={(e) => up({ min: e.target.value })} />
              <button onClick={() => setMash(mash.filter((_, j) => j !== i))} aria-label="Supprimer">×</button>
            </div>
          );
        })}
        <button className="add" onClick={() => setMash([...mash, { name: 'Palier', temp: '70', min: '15' }])}>+ Palier</button>
        <div className="wgrid">
          {WATER_FIELDS.map(([k, label]) => (
            <label className="field" key={k}><span>{label}</span>
              <input inputMode="decimal" value={water[k]} onChange={(e) => setWater({ ...water, [k]: e.target.value })} /></label>
          ))}
        </div>
        {mw ? (
          <>
            <div className="result"><span>Eau d’empâtage</span><strong>{fmt(mw.strikeL)} L{strikeC !== null ? ` à ${fmt(strikeC, 0)} °C` : ''}</strong></div>
            <div className="result"><span>Eau de rinçage</span><strong>{fmt(mw.spargeL)} L</strong></div>
            <div className="result"><span>Volume pré-ébullition</span><strong>{fmt(mw.preBoilL)} L</strong></div>
            <div className="result"><span>Densité pré-ébullition</span><strong>{preBoil !== null ? fmt(preBoil, 3) : '–'}</strong></div>
          </>
        ) : <p className="hint">Renseignez des malts, un volume et les paramètres d’eau.</p>}
      </details>
      </div>
      <aside className="bilan">
      <h3>Bilan comparé au style {style.id}</h3>
      {r ? (
        <>
          <Gauge label="Densité initiale" value={r.og} range={style.og} d={3} step={0.001} hint="Glissez pour ajuster la quantité de tous les malts" onDragStart={startDrag} onDrag={dragOg} />
          <Gauge label="Amertume (IBU)" value={r.ibu} range={style.ibu} step={1} hint="Glissez pour ajuster les houblons amérisants (le dry hop ne change pas)" onDragStart={startDrag} onDrag={dragIbu} />
          <Gauge label="Densité finale" value={r.fg} range={style.fg} d={3} />
          <Gauge label="Alcool (% vol.)" value={r.abv} range={style.abv} />
          <Gauge label="Couleur (EBC)" value={r.ebc} range={[style.srm[0] * 1.97, style.srm[1] * 1.97]} />
          <div className="ratiorow">
            <p className="hint">Rapport IBU/DI : {fmt(r.buGu, 2)}</p>
            <BeerMug srm={r.srm} ebc={r.ebc} />
          </div>
        </>
      ) : <p className="hint">Saisissez un volume et un rendement valides.</p>}
      <h3>Association des houblons</h3>
      {radar.some((v) => v > 0)
        ? <Radar labels={[...FAMILIES]} values={radar} colors={FAMILY_COLORS} />
        : <p className="hint">Aucun arôme renseigné pour les houblons de cette recette.</p>}
      <h3>Profil de la levure</h3>
      {yeast ? (
        <>
          <Radar labels={[...YEAST_FAMILIES]} values={allYeasts.map(yeastProfile).reduce((a, p) => a.map((v, k) => Math.max(v, p[k])))} colors={YEAST_COLORS} />
          <p className="hint">Estimation à partir du type de levure{allYeasts.length > 1 ? ' (levures combinées : valeur la plus forte de chaque famille)' : ''}.</p>
        </>
      ) : <p className="hint">Choisissez une levure pour voir son profil (atténuation de 75 % supposée en attendant).</p>}
      </aside>
      {dlg === 'og' && r && (
        <ValueDialog key="og" title="Densité initiale (DI)" value={r.og} achieved={r.og} decimals={3} step={0.001} min={1.01} max={1.2} range={style.og}
          hint="Les quantités de tous les malts sont mises à l’échelle pour atteindre cette densité."
          disabledReason={base.current && base.current.og <= 1 ? 'Ajoutez des malts pour pouvoir ajuster la densité.' : undefined}
          parse={(t) => { const v = parseFloat(t.replace(',', '.')); const x = v >= 1000 ? v / 1000 : v; return x >= 1.01 && x <= 1.2 ? x : null; }}
          onChange={dragOg} onValidate={() => setDlg(null)} onCancel={cancelDlg} />
      )}
      {dlg === 'ibu' && r && (
        <ValueDialog key="ibu" title="Amertume (IBU)" value={Math.round(r.ibu)} achieved={r.ibu} decimals={0} step={1} min={0} max={300} range={style.ibu}
          hint="Les quantités de tous les houblons amérisants sont mises à l’échelle ; le dry hop ne change pas."
          disabledReason={base.current && base.current.ibu <= 0 ? 'Ajoutez des houblons amérisants (hors dry hop) pour pouvoir ajuster l’amertume.' : undefined}
          parse={(t) => { const x = parseFloat(t.replace(',', '.')); return x >= 0 && x <= 300 ? x : null; }}
          onChange={dragIbu} onValidate={() => setDlg(null)} onCancel={cancelDlg} />
      )}
      {cmp && (
        <CompareTabs activeId={lib.current} onPick={switchTo} onClose={() => setCmp(false)}
          rows={tabs.filter((id) => lib.items.some((x) => x.id === id)).map((id) => ({ id, data: tabData(id), edited: id === lib.current ? dirty : tabDirty(id) }))} />
      )}
    </section>
  );
}
