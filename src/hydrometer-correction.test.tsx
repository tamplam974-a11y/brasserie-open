// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import Hydrometer from './Hydrometer';
import { correctGravityForTemperature } from './engine';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
function type(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
const fr3 = (x: number) => x.toLocaleString('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });

describe('correction de température du densimètre', () => {
  localStorage.clear();
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  const field = (label: string) => host.querySelector<HTMLInputElement>(`[aria-label="${label}"]`)!;
  const result = () => host.querySelector('.result strong')!.textContent;

  it('corrige 1,050 lu à 25 °C pour un densimètre étalonné à 20 °C', async () => {
    await act(async () => { root.render(<Hydrometer recipe={null} />); });
    expect(result()).toBe(fr3(correctGravityForTemperature(1.05, 25, 20)));
    expect(Number(correctGravityForTemperature(1.05, 25, 20))).toBeGreaterThan(1.05);
    await act(async () => { type(field('Température de l’échantillon'), '30'); });
    expect(result()).toBe(fr3(correctGravityForTemperature(1.05, 30, 20)));
    expect(host.textContent).toContain('+');
  });

  it('ne corrige rien à la température d’étalonnage', async () => {
    await act(async () => { type(field('Température de l’échantillon'), '20'); });
    expect(result()).toBe('1,050');
    expect(host.textContent).toContain('0,0 point(s)');
  });

  it('donne le même résultat en °F et refuse une densité impossible', async () => {
    await act(async () => { type(field('Température de l’échantillon'), '30'); });
    const celsius = result();
    const select = field('Unité des températures') as unknown as HTMLSelectElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(select, 'F');
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(field('Température de l’échantillon').value).toBe('86');
    expect(field('Température d’étalonnage du densimètre').value).toBe('68');
    expect(result()).toBe(celsius);
    await act(async () => { type(field('Densité lue au densimètre'), '5'); });
    expect(host.querySelector('.result')).toBeNull();
    expect(host.textContent).toContain('entre 0,980 et 1,200');
  });

  it('ajoute le relevé corrigé aux relevés du densimètre', async () => {
    await act(async () => { type(field('Densité lue au densimètre'), '1,050'); });
    const add = [...host.querySelectorAll('button')].find((b) => b.textContent?.startsWith('Ajouter ce relevé corrigé'))!;
    await act(async () => { add.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    const saved = JSON.parse(localStorage.getItem('brasserie-open:densimetre')!);
    expect(saved).toHaveLength(1);
    expect(saved[0].sg).toBeCloseTo(correctGravityForTemperature(1.05, 30, 20), 6);
    expect(saved[0].tempC).toBeCloseTo(30, 6);
    await act(async () => { root.unmount(); });
  });
});
