// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import TurbidMash from './TurbidMash';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
function type(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));

describe('onglet Turbid mash (programme de Cantillon)', () => {
  localStorage.clear();
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  const field = (label: string) => host.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
  const row = (n: number) => [...host.querySelectorAll('tbody tr')][n].textContent!;
  const kv = (label: string) => [...host.querySelectorAll('.result')].find((r) => r.textContent!.startsWith(label))!.textContent!;

  it('affiche le programme de Cantillon et ses volumes par kilo, en deux colonnes', async () => {
    await act(async () => { root.render(<TurbidMash />); });
    expect(host.querySelectorAll('.turbid > .tcol')).toHaveLength(2);
    expect(field('Grain total (kg)').value).toBe('3,63');
    expect(field('Eau du palier 2').value).toBe('0,91');
    expect(field('Soutirage du palier 2').value).toBe('0,26');
    expect(field('Soutirage du palier 3').value).toBe('1,05');
    expect(field('Eau du palier 3').value).toBe('1,29');
    expect(field('Température du palier 4').value).toBe('72');
    expect(host.textContent).toContain('Résultats pour 3,63 kg');
  });

  it('déduit les litres et les soutirages pour le grain saisi', async () => {
    expect(row(0)).toContain('2,29 L');
    expect(row(0)).toContain('eau à 61 °C');
    expect(row(1)).toContain('3,30 L bouillante');
    expect(row(1)).toContain('0,94 L');
    expect(row(2)).toContain('3,81 L');
    expect(row(2)).toContain('4,68 L bouillante');
    expect(kv('Moût trouble soutiré')).toContain('4,76 L');
    await act(async () => { type(field('Grain total (kg)'), '6'); });
    expect(host.textContent).toContain('Résultats pour 6,00 kg');
    expect(row(1)).toContain('5,46 L bouillante');
    expect(row(1)).toContain('1,56 L');
    expect(row(2)).toContain('6,30 L');
    expect(kv('Moût trouble soutiré')).toContain('7,86 L');
    expect(kv('Après le retour')).toMatch(/≈ 7\d,\d °C/);
  });

  it('accepte un programme modifié, le mémorise et revient au programme de Cantillon', async () => {
    await act(async () => { type(field('Soutirage du palier 2'), '0,3'); });
    expect(JSON.parse(localStorage.getItem('brasserie-open:turbid2')!).steps[1].draw).toBe('0,3');
    await act(async () => { click([...host.querySelectorAll('button')].find((b) => b.textContent === '+ Palier')!); });
    expect(host.querySelectorAll('tbody tr')).toHaveLength(6);
    await act(async () => { click(host.querySelector('button[aria-label="Supprimer le palier 5"]')!); });
    await act(async () => { click([...host.querySelectorAll('button')].find((b) => b.textContent === 'Programme de Cantillon')!); });
    expect(field('Soutirage du palier 2').value).toBe('0,26');
    expect(field('Grain total (kg)').value).toBe('3,63');
    await act(async () => { type(field('Grain total (kg)'), ''); });
    expect(host.textContent).toContain('Renseignez le grain');
    await act(async () => { root.unmount(); });
  });
});
