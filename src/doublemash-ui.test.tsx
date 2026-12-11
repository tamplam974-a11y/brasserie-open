// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import DoubleMash from './DoubleMash';
import { bestRatio1, bestShare, calcDoubleMash } from './doublemash';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
function type(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
const fr = (x: number, d: number) => x.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const base = { grainKg: 17, share1Pct: 50, extractPct: 80, efficiencyPct: 85, ratio1: 3, minRatio2: 1.6, absorbLPerKg: 1, maxGravity: 1.12, targetVolumeL: 23, lossL: 1.5, boilMin: 90, evapLPerH: 3.5 };

describe('onglet Double mash', () => {
  localStorage.clear();
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  const field = (label: string) => host.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
  const btn = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === text)!;
  const kv = (label: string) => [...host.querySelectorAll('.result')].find((r) => r.textContent!.startsWith(label))!.textContent!;
  const row = (n: number) => [...host.querySelectorAll('tbody tr')][n].textContent!;

  it('affiche le cas du barleywine (17 kg, 23 L, 1,135) en deux colonnes', async () => {
    await act(async () => { root.render(<DoubleMash />); });
    expect(host.querySelectorAll('.turbid > .tcol')).toHaveLength(2);
    expect(field('Grain total (kg)').value).toBe('17');
    expect(field('Densité initiale visée').value).toBe('1,135');
    const r = calcDoubleMash(base)!;
    expect(row(0)).toContain('8,50 kg');
    expect(row(0)).toContain('25,5 L d’eau');
    expect(row(1)).toContain('17,0 L de moût 1');
    expect(kv('Densité initiale obtenue')).toContain(fr(r.og, 3));
    expect(kv('Volume en fermenteur')).toContain('23,0 L');
    expect(kv('Densité visée')).toContain('écart');
    expect(host.textContent).toContain('n’est pas atteinte');
  });

  it('se recalcule à la saisie', async () => {
    await act(async () => { type(field('Eau empâtage 1 (L/kg)'), '4'); });
    const r = calcDoubleMash({ ...base, ratio1: 4 })!;
    expect(row(0)).toContain('34,0 L d’eau');
    expect(kv('Densité initiale obtenue')).toContain(fr(r.og, 3));
    await act(async () => { type(field('Grain total (kg)'), ''); });
    expect(host.textContent).toContain('Renseignez le grain');
    expect(host.querySelectorAll('tbody tr')).toHaveLength(0);
    await act(async () => { type(field('Grain total (kg)'), '17'); });
  });

  it('applique la meilleure répartition et la meilleure eau d’empâtage 1', async () => {
    await act(async () => { click(btn('Valeurs d’exemple')); });
    expect(field('Eau empâtage 1 (L/kg)').value).toBe('3');
    await act(async () => { click(btn('Meilleure répartition')); });
    expect(field('Part de l’empâtage 1 (%)').value).toBe(String(bestShare(base)));
    await act(async () => { click(btn('Meilleure eau d’empâtage 1')); });
    const share = bestShare(base)!;
    expect(field('Eau empâtage 1 (L/kg)').value).toBe(String(bestRatio1({ ...base, share1Pct: share })).replace('.', ','));
    const ogApres = parseFloat(kv('Densité initiale obtenue').replace(/[^\d,]/g, '').replace(',', '.'));
    expect(ogApres).toBeGreaterThan(calcDoubleMash(base)!.og);
  });

  it('signale une cuve trop petite et donne l’ébullition nécessaire quand la densité est atteignable', async () => {
    await act(async () => { click(btn('Valeurs d’exemple')); });
    await act(async () => { type(field('Cuve d’empâtage (L)'), '20'); });
    expect(host.textContent).toContain('Cuve d\'empâtage trop petite');
    await act(async () => { type(field('Cuve d’empâtage (L)'), ''); type(field('Densité initiale visée'), '1,095'); });
    expect(kv('Ébullition pour')).toMatch(/\d+ min/);
    expect(kv('Densité visée')).toMatch(/atteinte|écart/);
    await act(async () => { type(field('Densité initiale visée'), '1,3'); });
    expect(kv('Ébullition pour')).toContain('hors de portée');
  });

  it('mémorise la saisie dans le navigateur', async () => {
    await act(async () => { type(field('Grain total (kg)'), '12'); });
    expect(JSON.parse(localStorage.getItem('brasserie-open:doublemash')!).grain).toBe('12');
    await act(async () => { root.unmount(); });
  });
});
