import { useEffect, useState } from 'react';
import { CANTILLON_BEER_L, CANTILLON_GRAIN_KG, CANTILLON_STEPS, calcTurbid } from './turbid';

const num = (s: string) => parseFloat(String(s).replace(',', '.'));
const f = (x: number, d = 1) => x.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const comma = (x: number) => String(x).replace('.', ',');
const KEY = 'brasserie-open:turbid2';

const FIELDS = { grain: comma(CANTILLON_GRAIN_KG), grainC: '20', holdC: '85', returnC: '75', returnMin: '20', spargeC: '88', preBoil: '30', absorb: '1', evap: '3,5', boilH: '3' };
type Fields = typeof FIELDS;
interface Step { temp: string; min: string; water: string; draw: string }
const cantillon = (): Step[] => CANTILLON_STEPS.map((s) => ({ temp: comma(s.temp), min: comma(s.min), water: comma(s.waterPerKg), draw: s.drawPerKg ? comma(s.drawPerKg) : '' }));

function load(): { fields: Fields; steps: Step[] } {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { fields?: Partial<Fields>; steps?: Partial<Step>[] } | null;
    const fields = { ...FIELDS };
    for (const k of Object.keys(FIELDS) as (keyof Fields)[]) if (typeof o?.fields?.[k] === 'string') fields[k] = o!.fields![k] as string;
    const steps = Array.isArray(o?.steps) && o!.steps!.length
      ? o!.steps!.map((s) => ({ temp: String(s?.temp ?? ''), min: String(s?.min ?? ''), water: String(s?.water ?? ''), draw: String(s?.draw ?? '') }))
      : cantillon();
    return { fields, steps };
  } catch {
    return { fields: { ...FIELDS }, steps: cantillon() };
  }
}

/** Turbid mash d’après le programme de Cantillon (volumes par kilo de grain), indépendant des recettes. */
export default function TurbidMash() {
  const [init] = useState(load);
  const [v, setV] = useState<Fields>(init.fields);
  const [steps, setSteps] = useState<Step[]>(init.steps);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({ fields: v, steps })); } catch { /* stockage indisponible */ } }, [v, steps]);
  const set = (k: keyof Fields) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  const setStep = (i: number, k: keyof Step, value: string) => setSteps(steps.map((s, j) => (j === i ? { ...s, [k]: value } : s)));
  const r = calcTurbid({
    grainKg: num(v.grain), grainC: num(v.grainC),
    steps: steps.map((s) => ({ temp: num(s.temp), min: num(s.min || '0'), waterPerKg: num(s.water || '0'), drawPerKg: num(s.draw || '0') })),
    holdC: num(v.holdC), returnC: num(v.returnC), returnMin: num(v.returnMin || '0'),
    preBoilL: num(v.preBoil), absorbLPerKg: num(v.absorb), boilH: num(v.boilH || '0'), evapLPerH: num(v.evap || '0'),
  });
  const input = (k: keyof Fields, label: string, hint?: string) => (
    <label className="field" title={hint}><span>{label}</span><input aria-label={label} inputMode="decimal" value={v[k]} onChange={set(k)} /></label>
  );
  const kv = (label: string, value: string) => <div className="result"><span>{label}</span><strong>{value}</strong></div>;
  return (
    <div className="wide turbid">
      <div className="tcol">
        <section>
          <h2>Turbid mash</h2>
          <p className="hint">
            Indépendant des recettes. Les volumes du programme de Cantillon (ramené à {CANTILLON_BEER_L} L de bière, soit {f(CANTILLON_GRAIN_KG, 2)} kg de grain) sont donnés
            <b> par kilo de grain</b> : l’appli les met à l’échelle de votre grain et en déduit les eaux bouillantes et les soutirages de moût trouble.
          </p>
          <div className="tgrid">
            {input('grain', 'Grain total (kg)')}
            {input('grainC', 'Température du grain (°C)')}
          </div>
        </section>
        <section>
          <h3>Programme (litres par kg de grain)</h3>
          <div className="row tstep head" aria-hidden="true"><span /><span>°C</span><span>min</span><span>Eau L/kg</span><span>Soutirage L/kg</span><span /></div>
          {steps.map((s, i) => (
            <div className="row tstep" key={i}>
              <span>{i === 0 ? 'Empâtage' : `Palier ${i + 1}`}</span>
              <input aria-label={`Température du palier ${i + 1}`} inputMode="decimal" value={s.temp} onChange={(e) => setStep(i, 'temp', e.target.value)} />
              <input aria-label={`Durée du palier ${i + 1}`} inputMode="decimal" value={s.min} onChange={(e) => setStep(i, 'min', e.target.value)} />
              <input aria-label={`Eau du palier ${i + 1}`} title={i === 0 ? 'Eau d’empâtage par kilo de grain' : 'Eau bouillante ajoutée par kilo de grain'} inputMode="decimal" value={s.water} onChange={(e) => setStep(i, 'water', e.target.value)} />
              <input aria-label={`Soutirage du palier ${i + 1}`} title="Moût trouble soutiré à la fin du palier, par kilo de grain" inputMode="decimal" placeholder="0" value={s.draw} onChange={(e) => setStep(i, 'draw', e.target.value)} />
              <button className="x" aria-label={`Supprimer le palier ${i + 1}`} title="Supprimer le palier" disabled={steps.length < 2} onClick={() => setSteps(steps.filter((_, j) => j !== i))}>×</button>
            </div>
          ))}
          <div className="csvbar">
            <button className="add" onClick={() => setSteps([...steps, { temp: comma((num(steps[steps.length - 1]?.temp) || 60) + 5), min: '15', water: '', draw: '' }])}>+ Palier</button>
            <button className="add" onClick={() => { setV({ ...FIELDS }); setSteps(cantillon()); }}>Programme de Cantillon</button>
          </div>
        </section>
        <section>
          <h3>Retour du moût trouble</h3>
          <div className="tgrid3">
            {input('holdC', 'Moût trouble à (°C)', 'Température du moût trouble chauffé avant d’être reversé (sert à estimer la température après le retour)')}
            {input('returnC', 'Palier après retour (°C)', 'Environ 75 °C chez Cantillon')}
            {input('returnMin', 'Durée (min)')}
          </div>
          <h3>Rinçage et ébullition</h3>
          <div className="tgrid3">
            {input('spargeC', 'Rinçage à (°C)')}
            {input('preBoil', 'Avant ébullition (L)')}
            {input('absorb', 'Absorption (L/kg)')}
            {input('evap', 'Évaporation (L/h)')}
            {input('boilH', 'Ébullition (h)', 'Le lambic se brasse avec de longues ébullitions (souvent 3 à 4 h)')}
          </div>
        </section>
      </div>
      <div className="tcol">
        <section>
          <h2>Résultats pour {r ? `${f(num(v.grain), 2)} kg` : 'votre grain'}</h2>
          {r ? (
            <>
              <div className="stkwrap">
                <table className="tbl tight">
                  <thead><tr><th>Étape</th><th>Eau ajoutée</th><th>Eau en cuve</th><th>Épaisseur</th><th>Soutirage</th><th>Durée</th></tr></thead>
                  <tbody>
                    {r.rows.map((row, i) => (
                      <tr key={i}>
                        <td>{i === 0 ? 'Empâtage' : `Palier ${i + 1}`} {f(row.targetC, 0)} °C{i === 0 ? ` (eau à ${f(r.strikeC, 0)} °C)` : ''}</td>
                        <td>{f(row.waterL, 2)} L{i > 0 ? ' bouillante' : ''}</td>
                        <td>{f(row.mashWaterL, 2)} L</td>
                        <td>{f(row.thickness, 2)} L/kg</td>
                        <td>{row.drawL > 0 ? `${f(row.drawL, 2)} L` : '–'}</td>
                        <td>{f(row.min, 0)} min</td>
                      </tr>
                    ))}
                    <tr>
                      <td>Retour du moût trouble</td><td>{f(r.drawnL, 2)} L</td><td>{f(r.mashWaterL, 2)} L</td>
                      <td>{f(r.mashWaterL / num(v.grain), 2)} L/kg</td><td>–</td><td>{f(num(v.returnMin || '0'), 0)} min</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="rgrid">
                {kv('Eau d’empâtage', `${f(r.strikeL, 2)} L à ${f(r.strikeC)} °C`)}
                {kv('Moût trouble soutiré', `${f(r.drawnL, 2)} L`)}
                {kv(`Après le retour (programme : ${f(num(v.returnC), 0)} °C)`, `≈ ${f(r.mixC)} °C`)}
                {kv('Eau totale en cuve', `${f(r.mashWaterL, 2)} L`)}
                {kv('Premiers jets', `${f(r.firstRunL)} L`)}
                {kv(`Rinçage à ${f(num(v.spargeC), 0)} °C`, `${f(r.spargeL)} L`)}
                {kv('Après ébullition (estimé)', `${f(r.postBoilL)} L`)}
                {kv('Bière du programme', `${f(r.beerL)} L`)}
                {kv('Durée des paliers', `${f(r.mashMinutes, 0)} min`)}
              </div>
              {r.warnings.map((w, i) => <p className="hint neg" key={i}>{w}</p>)}
            </>
          ) : <p className="hint">Renseignez le grain et un programme avec des valeurs valides (eau d’empâtage du premier palier supérieure à 0).</p>}
          <p className="hint">
            Les volumes suivent le programme et ne sont pas recalculés d’après la chaleur ; la température après le retour est une estimation (eau = 1, grain = 0,41) :
            vérifiez-la au thermomètre.
          </p>
        </section>
      </div>
    </div>
  );
}
