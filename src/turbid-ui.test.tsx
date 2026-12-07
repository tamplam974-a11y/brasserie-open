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

describe('onglet Turbid mash', () => {
  localStorage.clear();
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  const field = (label: string) => host.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
  const strike = () => [...host.querySelectorAll('.result')].find((r) => r.textContent!.startsWith('Eau d’empâtage'))!.textContent!;

  it('affiche un exemple complet et se recalcule à la saisie', async () => {
    await act(async () => { root.render(<TurbidMash />); });
    expect(strike()).toContain('3,6 L à 62,1 °C');
    expect(host.querySelectorAll('tbody tr')).toHaveLength(4);
    expect(host.textContent).toContain('Moût trouble prélevé (total)');
    await act(async () => { type(field('Grain total (kg)'), '8'); });
    expect(strike()).toContain('4,8 L');
    await act(async () => { type(field('Grain total (kg)'), ''); });
    expect(host.textContent).toContain('Renseignez le grain');
    expect(host.querySelectorAll('tbody tr')).toHaveLength(0);
  });

  it('ajoute et supprime des paliers, et mémorise la saisie', async () => {
    await act(async () => { type(field('Grain total (kg)'), '6'); });
    await act(async () => { click([...host.querySelectorAll('button')].find((b) => b.textContent === '+ Palier')!); });
    expect(host.querySelectorAll('tbody tr')).toHaveLength(5);
    expect(field('Température du palier 5').value).toBe('77');
    await act(async () => { click(host.querySelector('button[aria-label="Supprimer le palier 5"]')!); });
    expect(host.querySelectorAll('tbody tr')).toHaveLength(4);
    await act(async () => { type(field('Prélèvement du palier 4'), '2'); });
    expect(JSON.parse(localStorage.getItem('brasserie-open:turbid')!).steps[3].draw).toBe('2');
  });

  it('revient aux valeurs d’exemple', async () => {
    await act(async () => { click([...host.querySelectorAll('button')].find((b) => b.textContent === 'Valeurs d’exemple')!); });
    expect(field('Prélèvement du palier 4').value).toBe('');
    expect(strike()).toContain('3,6 L à 62,1 °C');
    await act(async () => { root.unmount(); });
  });
});
