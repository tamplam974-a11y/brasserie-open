import { useEffect, useState } from 'react';
import { calcTurbid } from './turbid';

const num = (s: string) => parseFloat(String(s).replace(',', '.'));
const f = (x: number, d = 1) => x.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const KEY = 'brasserie-open:turbid';

const FIELDS = {
  grain: '6', grainC: '20', ratio: '0,6', infusionC: '100', vessel: '0', holdC: '85', finalC: '76', finalMin: '10',
  spargeC: '88', preBoil: '30', absorb: '1', boilH: '3', evap: '3,5',
};
type Fields = typeof FIELDS;
interface Step { temp: string; min: string; draw: string }
const STEPS: Step[] = [
  { temp: '45', min: '20', draw: '' }, { temp: '58', min: '10', draw: '1' }, { temp: '66', min: '30', draw: '3' }, { temp: '72', min: '30', draw: '' },
];

function load(): { fields: Fields; steps: Step[] } {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { fields?: Partial<Fields>; steps?: Step[] } | null;
    const fields = { ...FIELDS };
    for (const k of Object.keys(FIELDS) as (keyof Fields)[]) if (typeof o?.fields?.[k] === 'string') fields[k] = o!.fields![k] as string;
    const steps = Array.isArray(o?.steps) && o!.steps!.length
      ? o!.steps!.map((s) => ({ temp: String(s?.temp ?? ''), min: String(s?.min ?? ''), draw: String(s?.draw ?? '') }))
      : STEPS.map((s) => ({ ...s }));
    return { fields, steps };
  } catch {
    return { fields: { ...FIELDS }, steps: STEPS.map((s) => ({ ...s })) };
  }
}

/** Calculateur de turbid mash (méthode traditionnelle du lambic), indépendant des recettes. */
export default function TurbidMash() {
  const [init] = useState(load);
  const [v, setV] = useState<Fields>(init.fields);
  const [steps, setSteps] = useState<Step[]>(init.steps);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({ fields: v, steps })); } catch { /* stockage indisponible */ } }, [v, steps]);
  const set = (k: keyof Fields) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  const setStep = (i: number, k: keyof Step, value: string) => setSteps(steps.map((s, j) => (j === i ? { ...s, [k]: value } : s)));
  const r = calcTurbid({
    grainKg: num(v.grain), grainC: num(v.grainC), ratio: num(v.ratio), infusionC: num(v.infusionC), vesselL: num(v.vessel || '0'),
    steps: steps.map((s) => ({ temp: num(s.temp), min: num(s.min || '0'), draw: num(s.draw || '0') })),
    holdC: num(v.holdC), finalC: num(v.finalC), finalMin: num(v.finalMin || '0'),
    preBoilL: num(v.preBoil), absorbLPerKg: num(v.absorb), boilH: num(v.boilH || '0'), evapLPerH: num(v.evap || '0'),
  });
  const input = (k: keyof Fields, label: string, hint?: string) => (
    <label className="field" title={hint}><span>{label}</span><input aria-label={label} inputMode="decimal" value={v[k]} onChange={set(k)} /></label>
  );
  return (
    <div className="wide">
      <section>
        <h2>Turbid mash</h2>
        <p className="hint">
          Outil indépendant des recettes. Le turbid mash est la méthode d’empâtage traditionnelle du lambic : un empâtage très épais à basse température, monté par paliers
          avec de l’eau bouillante, pendant lequel on prélève du moût trouble (chargé en amidon) que l’on chauffe à part, puis que l’on remet dans la cuve. Il s’emploie avec une
          forte part de blé cru (de l’ordre de 30 à 40 %). Les valeurs proposées sont un exemple inspiré d’un déroulé publié : adaptez-les.
        </p>
        <div className="two">
          {input('grain', 'Grain total (kg)')}
          {input('grainC', 'Température du grain (°C)')}
        </div>
        <div className="two">
          {input('ratio', 'Épaisseur de départ (L/kg)', 'Très épais : environ 0,5 à 0,6 L/kg')}
          {input('infusionC', 'Eau d’infusion (°C)', '100 °C pour de l’eau bouillante')}
        </div>
        {input('vessel', 'Cuve : équivalent en eau (L)', 'Chaleur absorbée par la cuve, exprimée en litres d’eau (par exemple 1 à 3 L). Augmente les eaux bouillantes à ajouter.')}
      </section>
      <section>
        <h3>Paliers</h3>
        <p className="hint">Le premier palier est l’empâtage. Les suivants sont montés avec de l’eau d’infusion. Le prélèvement est fait à la fin du palier.</p>
        <div className="row tstep head" aria-hidden="true"><span /><span>Palier (°C)</span><span>Durée (min)</span><span>Prélèvement trouble (L)</span><span /></div>
        {steps.map((s, i) => (
          <div className="row tstep" key={i}>
            <span>{i === 0 ? 'Empâtage' : `Palier ${i + 1}`}</span>
            <input aria-label={`Température du palier ${i + 1}`} inputMode="decimal" value={s.temp} onChange={(e) => setStep(i, 'temp', e.target.value)} />
            <input aria-label={`Durée du palier ${i + 1}`} inputMode="decimal" value={s.min} onChange={(e) => setStep(i, 'min', e.target.value)} />
            <input aria-label={`Prélèvement du palier ${i + 1}`} inputMode="decimal" placeholder="0" value={s.draw} onChange={(e) => setStep(i, 'draw', e.target.value)} />
            <button className="x" aria-label={`Supprimer le palier ${i + 1}`} title="Supprimer le palier" disabled={steps.length < 2} onClick={() => setSteps(steps.filter((_, j) => j !== i))}>×</button>
          </div>
        ))}
        <div className="csvbar">
          <button className="add" onClick={() => setSteps([...steps, { temp: String((num(steps[steps.length - 1]?.temp) || 60) + 5), min: '15', draw: '' }])}>+ Palier</button>
          <button className="add" onClick={() => { setV({ ...FIELDS }); setSteps(STEPS.map((s) => ({ ...s }))); }}>Valeurs d’exemple</button>
        </div>
      </section>
      <section>
        <h3>Retour du moût trouble</h3>
        <div className="two">
          {input('holdC', 'Moût trouble maintenu à (°C)', 'Chauffé à part pour arrêter la conversion (environ 82 à 85 °C)')}
          {input('finalC', 'Palier visé après le retour (°C)', 'Environ 76 °C : fin de l’empâtage')}
        </div>
        {input('finalMin', 'Durée de ce palier (min)')}
      </section>
      <section>
        <h3>Rinçage et ébullition</h3>
        <div className="two">
          {input('spargeC', 'Rinçage à (°C)', 'Un rinçage chaud (environ 88 °C) entraîne l’amidon du blé cru')}
          {input('preBoil', 'Volume avant ébullition visé (L)')}
        </div>
        <div className="two">
          {input('absorb', 'Absorption du grain (L/kg)')}
          {input('evap', 'Évaporation (L/h)')}
        </div>
        {input('boilH', 'Durée d’ébullition (h)', 'Le lambic se brasse avec de longues ébullitions (souvent 3 à 4 h)')}
      </section>
      <section>
        <h2>Résultats</h2>
        {r ? (
          <>
            <div className="result"><span>Eau d’empâtage</span><strong>{f(r.strikeL)} L à {f(r.strikeC)} °C</strong></div>
            <div className="stkwrap">
              <table className="tbl tight">
                <thead><tr><th>Palier</th><th>Eau à ajouter</th><th>Eau dans la cuve</th><th>Épaisseur</th><th>Prélèvement</th><th>Durée</th></tr></thead>
                <tbody>
                  {r.rows.map((row, i) => (
                    <tr key={i}>
                      <td>{i === 0 ? 'Empâtage' : `Palier ${i + 1}`} {f(row.targetC, 0)} °C</td>
                      <td>{i === 0 ? '–' : `${f(row.infusionL, 2)} L`}</td>
                      <td>{f(row.waterL, 2)} L</td>
                      <td>{f(row.thickness, 2)} L/kg</td>
                      <td>{row.drawL > 0 ? `${f(row.drawL, 2)} L` : '–'}</td>
                      <td>{f(row.min, 0)} min</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="result"><span>Moût trouble prélevé (total)</span><strong>{f(r.drawnL, 2)} L</strong></div>
            <div className="result"><span>Température après son retour</span><strong>{f(r.mixC)} °C</strong></div>
            <div className="result"><span>Eau bouillante à ajouter pour atteindre {f(num(v.finalC), 0)} °C</span><strong>{r.extraL > 0 ? `${f(r.extraL, 2)} L` : 'aucune'}</strong></div>
            <div className="result"><span>Eau totale dans la cuve à la fin</span><strong>{f(r.mashWaterL, 2)} L</strong></div>
            <div className="result"><span>Premiers jets</span><strong>{f(r.firstRunL)} L</strong></div>
            <div className="result"><span>Eau de rinçage à {f(num(v.spargeC), 0)} °C</span><strong>{f(r.spargeL)} L</strong></div>
            <div className="result"><span>Volume après ébullition (estimé)</span><strong>{f(r.postBoilL)} L</strong></div>
            <div className="result"><span>Durée des paliers</span><strong>{f(r.mashMinutes, 0)} min</strong></div>
            {r.warnings.map((w, i) => <p className="hint neg" key={i}>{w}</p>)}
          </>
        ) : <p className="hint">Renseignez le grain, l’épaisseur, l’eau d’infusion et au moins un palier avec des valeurs valides.</p>}
        <p className="hint">
          Calcul simple : bilan de chaleur d’un mélange (eau = 1, grain = 0,41), sans pertes de chaleur autres que celle de la cuve. Les volumes d’eau réels dépendent de votre
          matériel : vérifiez la température après chaque ajout et corrigez.
        </p>
      </section>
    </div>
  );
}
