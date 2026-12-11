import { useEffect, useState } from 'react';
import { bestRatio1, bestShare, boilMinutesFor, calcDoubleMash, type DoubleMashInput } from './doublemash';

const num = (s: string) => parseFloat(String(s).replace(',', '.'));
const f = (x: number, d = 1) => x.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const comma = (x: number) => String(x).replace('.', ',');
const KEY = 'brasserie-open:doublemash';

const FIELDS = {
  vol: '23', og: '1,135', grain: '17', share: '50', extract: '80', eff: '85', ratio1: '3', minRatio2: '1,6', absorb: '1', cap: '1,120',
  boilMin: '90', evap: '3,5', loss: '1,5', tun: '',
};
type Fields = typeof FIELDS;

function load(): Fields {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Fields> | null;
    const v = { ...FIELDS };
    for (const k of Object.keys(FIELDS) as (keyof Fields)[]) if (typeof o?.[k] === 'string') v[k] = o[k] as string;
    return v;
  } catch {
    return { ...FIELDS };
  }
}

/** Double mash : le moût du premier empâtage sert de liquide au second ; indépendant des recettes. */
export default function DoubleMash() {
  const [v, setV] = useState<Fields>(load);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* stockage indisponible */ } }, [v]);
  const set = (k: keyof Fields) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  const input: DoubleMashInput = {
    grainKg: num(v.grain), share1Pct: num(v.share), extractPct: num(v.extract), efficiencyPct: num(v.eff), ratio1: num(v.ratio1), minRatio2: num(v.minRatio2),
    absorbLPerKg: num(v.absorb), maxGravity: num(v.cap), targetVolumeL: num(v.vol), lossL: num(v.loss || '0'), boilMin: num(v.boilMin || '0'),
    evapLPerH: num(v.evap || '0'), tunL: v.tun.trim() ? num(v.tun) : undefined,
  };
  const r = calcDoubleMash(input);
  const targetOg = num(v.og);
  const field = (k: keyof Fields, label: string, hint?: string) => (
    <label className="field" title={hint}><span>{label}</span><input aria-label={label} inputMode="decimal" value={v[k]} onChange={set(k)} /></label>
  );
  const kv = (label: string, value: string, strong = false) => <div className="result"><span>{label}</span>{strong ? <strong>{value}</strong> : <b>{value}</b>}</div>;
  const needed = r && Number.isFinite(targetOg) ? boilMinutesFor(input, targetOg) : null;
  const reached = r && Number.isFinite(targetOg) ? r.og >= targetOg - 0.0005 : false;
  const applyShare = () => { const p = bestShare(input); if (p !== null) setV({ ...v, share: String(p) }); };
  const applyRatio = () => { const p = bestRatio1(input); if (p !== null) setV({ ...v, ratio1: comma(p) }); };
  return (
    <div className="wide turbid">
      <div className="tcol">
        <section>
          <h2>Double mash</h2>
          <p className="hint">
            Indépendant des recettes. Le grain est séparé en deux empâtages : le <b>moût du premier</b> sert de liquide au <b>second</b>, avec du grain neuf, ce qui concentre le sucre
            (barleywine, bières très fortes). L’appli en déduit les volumes, le rinçage des deux lits de grain, la densité obtenue et la durée d’ébullition nécessaire.
          </p>
          <div className="tgrid">
            {field('vol', 'Volume en fermenteur (L)')}
            {field('og', 'Densité initiale visée')}
          </div>
        </section>
        <section>
          <h3>Grain</h3>
          <div className="tgrid3">
            {field('grain', 'Grain total (kg)')}
            {field('share', 'Part de l’empâtage 1 (%)')}
            {field('extract', 'Extrait du malt (%)', 'Rendement en extrait du malt : environ 80 % pour un malt de base (potentiel 1,037)')}
            {field('eff', 'Dissolution (%)', 'Part de l’extrait qui se dissout dans chaque empâtage')}
          </div>
          <div className="csvbar">
            <button className="add" onClick={applyShare} title="Cherche la part de grain du premier empâtage qui donne la densité la plus haute">Meilleure répartition</button>
            <button className="add" onClick={applyRatio} title="Cherche l’eau du premier empâtage qui donne la densité la plus haute (dans la limite de la cuve si elle est renseignée)">Meilleure eau d’empâtage 1</button>
          </div>
        </section>
        <section>
          <h3>Empâtages</h3>
          <div className="tgrid3">
            {field('ratio1', 'Eau empâtage 1 (L/kg)')}
            {field('minRatio2', 'Liquide mini empâtage 2 (L/kg)', 'Si le moût du premier ne suffit pas, de l’eau est ajoutée pour atteindre cette épaisseur')}
            {field('absorb', 'Absorption (L/kg)')}
            {field('cap', 'Densité max en cuve', 'Limite pratique : au-delà, les sucres se dissolvent mal et les enzymes ralentissent (environ 1,120 à 1,130)')}
            {field('tun', 'Cuve d’empâtage (L)', 'Facultatif : signale un empâtage trop gros pour la cuve')}
          </div>
          <h3>Ébullition</h3>
          <div className="tgrid3">
            {field('boilMin', 'Durée (min)')}
            {field('evap', 'Évaporation (L/h)')}
            {field('loss', 'Pertes (L)', 'Trub, houblon, cuve : perdus entre la chaudière et le fermenteur')}
          </div>
          <div className="csvbar"><button className="add" onClick={() => setV({ ...FIELDS })}>Valeurs d’exemple</button></div>
        </section>
      </div>
      <div className="tcol">
        <section>
          <h2>Résultats</h2>
          {r ? (
            <>
              <div className="stkwrap">
                <table className="tbl tight">
                  <thead><tr><th>Étape</th><th>Grain</th><th>Liquide</th><th>Épaisseur</th><th>Moût recueilli</th><th>Densité</th></tr></thead>
                  <tbody>
                    <tr><td>Empâtage 1</td><td>{f(r.grain1Kg, 2)} kg</td><td>{f(r.water1L)} L d’eau</td><td>{f(r.water1L / r.grain1Kg, 2)} L/kg</td><td>{f(r.wort1L)} L</td><td>{f(r.gravity1, 3)}</td></tr>
                    <tr><td>Empâtage 2</td><td>{f(r.grain2Kg, 2)} kg</td><td>{f(r.liquor2L)} L de moût 1{r.extraWaterL > 0 ? ` + ${f(r.extraWaterL)} L d’eau` : ''}</td><td>{f(r.liquor2L / r.grain2Kg, 2)} L/kg</td><td>{f(r.wort2L)} L</td><td>{f(r.gravity2, 3)}</td></tr>
                    <tr><td>Rinçage du lit 2</td><td>–</td><td>{f(r.rinse2L)} L d’eau chaude</td><td>–</td><td>{f(r.rinse2L)} L</td><td>{r.rinse2L > 0 ? f(r.rinseGravity2, 3) : '–'}</td></tr>
                    <tr><td>Rinçage du lit 1</td><td>–</td><td>{f(r.rinse1L)} L d’eau chaude</td><td>–</td><td>{f(r.rinse1L)} L</td><td>{r.rinse1L > 0 ? f(r.rinseGravity1, 3) : '–'}</td></tr>
                    <tr><td><b>Avant ébullition</b></td><td>–</td><td>–</td><td>–</td><td><b>{f(r.preBoilL)} L</b></td><td><b>{f(r.preBoilGravity, 3)}</b></td></tr>
                  </tbody>
                </table>
              </div>
              <div className="rgrid">
                {kv('Densité initiale obtenue', f(r.og, 3), true)}
                {kv('Densité visée', Number.isFinite(targetOg) ? `${f(targetOg, 3)} (${reached ? 'atteinte' : `écart ${f((r.og - targetOg) * 1000, 0)} points`})` : '–')}
                {kv('Volume après ébullition', `${f(r.postBoilL)} L`)}
                {kv('Volume en fermenteur', `${f(r.fermenterL)} L`)}
                {kv(`Évaporation (${f(num(v.boilMin || '0'), 0)} min)`, `${f(r.evaporatedL)} L`)}
                {kv('Rendement global', `${f(r.efficiencyPct)} %`)}
                {kv('Eau totale', `${f(r.totalWaterL)} L`)}
                {kv('Cuve nécessaire', `${f(r.tunNeededL)} L`)}
                {kv('Densité max théorique', f(r.maxOg, 3))}
                {kv(`Ébullition pour ${Number.isFinite(targetOg) ? f(targetOg, 3) : '…'}`, needed === null ? 'hors de portée' : `${f(needed, 0)} min`)}
              </div>
              {!reached && Number.isFinite(targetOg) && (
                <p className="hint">
                  La densité visée n’est pas atteinte avec ces réglages.{' '}
                  {needed === null ? 'Même avec une très longue ébullition, elle reste hors de portée : essayez « Meilleure eau d’empâtage 1 », davantage de grain, ou vérifiez la densité maximale en cuve.' : `Il faudrait environ ${f(needed, 0)} min d’ébullition.`}
                </p>
              )}
              {r.warnings.map((w, i) => <p className="hint neg" key={i}>{w}</p>)}
            </>
          ) : <p className="hint">Renseignez le grain, la part de l’empâtage 1 (entre 0 et 100 %), l’eau d’empâtage (plus que l’absorption) et le volume visé.</p>}
          <p className="hint">
            Modèle simplifié : le sucre se répartit uniformément dans le liquide, le grain retient son absorption à la même densité, un rinçage récupère une part du sucre retenu qui croît avec l’eau
            utilisée, et l’eau de rinçage est partagée entre les deux lits pour récupérer le plus de sucre. Les valeurs réelles dépendent de votre matériel : mesurez la densité à chaque étape et corrigez.
          </p>
        </section>
      </div>
    </div>
  );
}
