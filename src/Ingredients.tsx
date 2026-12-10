import { useState } from 'react';
import { hopsToCsv, maltsToCsv, parseHops, parseMalts, parseYeasts, yeastsToCsv } from './csv';
import {
  HOPS, MALTS, YEASTS, addHop, addMalt, addYeast, importHops, importMalts, importYeasts, isModified, removeCustom, resetIngredient,
  updateHop, updateMalt, updateYeast, type Hop, type ImportResult, type Kind, type Malt, type Yeast,
} from './data/ingredients';
import { extractFromPotential, fmtPotential, parsePotential } from './potential';

const num = (s: string) => parseFloat(s.replace(',', '.'));

function download(content: string, filename: string) {
  const url = URL.createObjectURL(new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function summary(res: ImportResult, errors: string[]): string {
  const bad = errors.length
    ? ` ${errors.length} ligne(s) ignorée(s) (${errors.slice(0, 2).join(' ; ')}${errors.length > 2 ? ' …' : ''}).`
    : '';
  const rep = res.replaced.length
    ? ` Catalogue indicatif remplacé : ${res.replaced.join(', ')}. Revoyez les recettes qui utilisaient ces ingrédients.`
    : '';
  return `${res.added} ajouté(s), ${res.updated} mis à jour.${rep}${bad}`;
}

type Values = Record<string, string>;

/** Valeurs saisies pour un malt (le potentiel est converti en rendement en extrait), ou null si elles sont invalides. */
const maltValues = (v: Values) => {
  const ebc = num(v.ebc ?? ''), pot = parsePotential(v.pot ?? '');
  const extractPct = pot === null ? NaN : extractFromPotential(pot);
  return v.name?.trim() && ebc >= 0 && extractPct >= 20 && extractPct <= 100 ? { name: v.name.trim(), ebc, extractPct } : null;
};
const hopValues = (v: Values) => {
  const aa = num(v.aa ?? '');
  return v.name?.trim() && aa > 0 && aa <= 40 ? { name: v.name.trim(), aa, aroma: v.aroma?.trim() ?? '' } : null;
};
const yeastValues = (v: Values) => {
  const blank = !(v.att ?? '').trim(); // atténuation non précisée : acceptée
  const att = blank ? undefined : num(v.att);
  return v.name?.trim() && (blank || (att! > 0 && att! <= 100)) ? { name: v.name.trim(), attenuationPct: att, tempC: v.temp?.trim() ?? '' } : null;
};

interface Item { id: string; name: string; brand?: string; custom?: boolean }

function Catalog<T extends Item>(p: {
  title: string; kind: Kind; items: T[]; fields: [string, string][]; detail: (x: T) => string; toForm: (x: T) => Values;
  onAdd: (v: Values) => boolean; onUpdate: (id: string, v: Values) => boolean; onDelete: (id: string) => void; onReset: (id: string) => void;
  onImportText: (text: string) => string; template: string; filename: string; onExport: () => void; canExport: boolean;
}) {
  const [note, setNote] = useState('');
  const [q, setQ] = useState('');
  const [v, setV] = useState<Values>({});
  const [editId, setEditId] = useState<string | null>(null);
  const [ev, setEv] = useState<Values>({});
  const shown = p.items.filter((x) => `${x.brand ?? ''} ${x.name}`.toLowerCase().includes(q.toLowerCase()));
  const save = () => {
    if (editId && p.onUpdate(editId, ev)) { setEditId(null); setNote(''); } else setNote('Modification refusée : vérifiez les valeurs saisies.');
  };
  return (
    <section>
      <h2>{p.title} <small>({p.items.length})</small></h2>
      <div className="csvbar">
        <label className="add">Importer CSV
          <input type="file" accept=".csv,text/csv,text/plain" hidden onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) f.text().then((t) => setNote(p.onImportText(t)));
          }} />
        </label>
        <button className="add" onClick={() => download(p.template, p.filename)}>Modèle CSV</button>
        <button className="add" disabled={!p.canExport} title="Exporte vos ingrédients personnalisés et importés, au même format que l’import" onClick={p.onExport}>Exporter CSV</button>
      </div>
      {note && <p className="hint">{note}</p>}
      <div className="iform">
        {p.fields.map(([k, label]) => (
          <input key={k} placeholder={label} aria-label={label} value={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
        ))}
        <button className="save" onClick={() => { if (p.onAdd(v)) setV({}); }}>Ajouter</button>
      </div>
      <input className="nm filter" placeholder="Filtrer la liste" aria-label="Filtrer" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="ilist">
        {shown.map((x) => (editId === x.id ? (
          <div className="irow edit" key={x.id}>
            <div className="iform">
              {p.fields.map(([k, label]) => (
                <input key={k} placeholder={label} aria-label={label} title={label} value={ev[k] ?? ''} onChange={(e) => setEv({ ...ev, [k]: e.target.value })} />
              ))}
            </div>
            <div className="ibtns">
              <button className="save" onClick={save}>Enregistrer</button>
              <button className="add" onClick={() => { setEditId(null); setNote(''); }}>Annuler</button>
              {!x.custom && isModified(p.kind, x.id) && <button className="add" onClick={() => { p.onReset(x.id); setEditId(null); }}>Rétablir</button>}
            </div>
          </div>
        ) : (
          <div className="irow" key={x.id}>
            <span><b>{x.name}</b>{!x.custom && isModified(p.kind, x.id) && <small> · modifié</small>}<br /><small>{p.detail(x)}</small></span>
            <span className="ibtns">
              <button className="x" aria-label={`Modifier ${x.name}`} title="Modifier" onClick={() => { setEditId(x.id); setEv(p.toForm(x)); setNote(''); }}>✎</button>
              {x.custom && <button className="x" aria-label={`Supprimer ${x.name}`} title="Supprimer" onClick={() => p.onDelete(x.id)}>×</button>}
            </span>
          </div>
        )))}
      </div>
    </section>
  );
}

export default function Ingredients() {
  const [, bump] = useState(0);
  const refresh = () => bump((n) => n + 1);
  return (
    <>
      <div className="ingr">
        <Catalog<Malt>
          title="Malts" kind="malts" items={MALTS}
          fields={[['name', 'Nom'], ['ebc', 'Couleur (EBC)'], ['pot', 'Potentiel (ex. 1,037)']]}
          detail={(m) => `${m.ebc} EBC · potentiel ${fmtPotential(m.extractPct)}`}
          toForm={(m) => ({ name: m.name, ebc: String(m.ebc).replace('.', ','), pot: fmtPotential(m.extractPct) })}
          onAdd={(v) => { const m = maltValues(v); if (!m) return false; addMalt(m); refresh(); return true; }}
          onUpdate={(id, v) => { const m = maltValues(v); if (!m) return false; updateMalt(id, m); refresh(); return true; }}
          onDelete={(id) => { removeCustom(MALTS, id); refresh(); }}
          onReset={(id) => { resetIngredient('malts', id); refresh(); }}
          filename="modele-malts.csv"
          canExport={MALTS.some((x) => x.custom)}
          onExport={() => download(maltsToCsv(MALTS.filter((x) => x.custom)), 'mes-malts.csv')}
          template={'nom;marque;ebc;potentiel\nPilsen;Ma Malterie;3,5;1,037\nCaramel 120;Ma Malterie;120;1,034\n'}
          onImportText={(t) => { const { rows, errors } = parseMalts(t); const r = importMalts(rows); refresh(); return rows.length ? summary(r, errors) : `Aucune ligne valide. ${errors[0] ?? 'Fichier vide.'}`; }}
        />
        <Catalog<Hop>
          title="Houblons" kind="hops" items={HOPS}
          fields={[['name', 'Nom'], ['aa', 'Alpha-acides (%)'], ['aroma', 'Arômes (facultatif)']]}
          detail={(h) => `${h.aa} % AA${h.aroma ? ` · ${h.aroma}` : ''}`}
          toForm={(h) => ({ name: h.name, aa: String(h.aa).replace('.', ','), aroma: h.aroma })}
          onAdd={(v) => { const h = hopValues(v); if (!h) return false; addHop(h); refresh(); return true; }}
          onUpdate={(id, v) => { const h = hopValues(v); if (!h) return false; updateHop(id, h); refresh(); return true; }}
          onDelete={(id) => { removeCustom(HOPS, id); refresh(); }}
          onReset={(id) => { resetIngredient('hops', id); refresh(); }}
          filename="modele-houblons.csv"
          canExport={HOPS.some((x) => x.custom)}
          onExport={() => download(hopsToCsv(HOPS.filter((x) => x.custom)), 'mes-houblons.csv')}
          template={'nom;marque;alpha;aromes\nMon houblon;Ma Ferme;12,5;agrumes, résine\n'}
          onImportText={(t) => { const { rows, errors } = parseHops(t); const r = importHops(rows); refresh(); return rows.length ? summary(r, errors) : `Aucune ligne valide. ${errors[0] ?? 'Fichier vide.'}`; }}
        />
        <Catalog<Yeast>
          title="Levures" kind="yeasts" items={YEASTS}
          fields={[['name', 'Nom'], ['att', 'Atténuation (%)'], ['temp', 'Fermentation (ex. 18–22)']]}
          detail={(y) => `${y.attenuationPct === undefined ? 'atténuation non précisée' : `atténuation ${y.attenuationPct} %`}${y.tempC ? ` · ${y.tempC} °C` : ''}`}
          toForm={(y) => ({ name: y.name, att: y.attenuationPct === undefined ? '' : String(y.attenuationPct).replace('.', ','), temp: y.tempC })}
          onAdd={(v) => { const y = yeastValues(v); if (!y) return false; addYeast(y); refresh(); return true; }}
          onUpdate={(id, v) => { const y = yeastValues(v); if (!y) return false; updateYeast(id, y); refresh(); return true; }}
          onDelete={(id) => { removeCustom(YEASTS, id); refresh(); }}
          onReset={(id) => { resetIngredient('yeasts', id); refresh(); }}
          filename="modele-levures.csv"
          canExport={YEASTS.some((x) => x.custom)}
          onExport={() => download(yeastsToCsv(YEASTS.filter((x) => x.custom)), 'mes-levures.csv')}
          template={'nom;marque;attenuation;temperature;type\nMa levure ale;Mon Labo;75-80;18-22;ale\nMa levure lager;Mon Labo;80;10-14;lager\n'}
          onImportText={(t) => { const { rows, errors } = parseYeasts(t); const r = importYeasts(rows); refresh(); return rows.length ? summary(r, errors) : `Aucune ligne valide. ${errors[0] ?? 'Fichier vide.'}`; }}
        />
      </div>
      <p className="hint">
        Le potentiel d’un malt est la densité qu’il apporte (1,037 pour un malt de base courant). Le crayon ✎ modifie un ingrédient, y compris ceux du catalogue de départ
        (« Rétablir » rend les valeurs d’origine). Les valeurs des catalogues sont indicatives : vérifiez-les sur la fiche du fabricant. Seuls les ingrédients personnalisés peuvent être supprimés.
      </p>
    </>
  );
}
