// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeAll, describe, expect, it } from 'vitest';
import RecipeBuilder from './RecipeBuilder';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
function type(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
const click = (el: Element, init: MouseEventInit = {}) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, ...init }));

describe('ajustement de la DI et de l’IBU par fenêtre', () => {
  beforeAll(() => { localStorage.clear(); });
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  const chip = (label: string) => [...host.querySelectorAll('.chip')].find((c) => c.querySelector('small')!.textContent === label)!.querySelector('b')!.textContent!;
  const dialog = () => host.querySelector('[role="dialog"]')!;
  const field = () => dialog().querySelector<HTMLInputElement>('input[aria-label="Nouvelle valeur"]')!;
  const btn = (label: string) => dialog().querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
  const textBtn = (text: string) => [...dialog().querySelectorAll('button')].find((b) => b.textContent === text)!;
  const num = (s: string) => parseFloat(s.replace(',', '.'));
  let og0 = 0, ibu0 = 0;

  it('ouvre la fenêtre en cliquant sur DI, avec la valeur actuelle', async () => {
    await act(async () => { root.render(<RecipeBuilder />); });
    og0 = num(chip('DI')); ibu0 = num(chip('IBU'));
    expect(host.querySelector('[role="dialog"]')).toBeNull();
    await act(async () => { click(host.querySelector('button[aria-label="Ajuster la densité initiale"]')!); });
    expect(field().value).toBe(chip('DI'));
    expect(dialog().textContent).toContain('attendu pour le style');
  });

  it('augmente et diminue de 0,001, et de 0,010 avec Maj', async () => {
    await act(async () => { click(btn('Augmenter')); });
    expect(num(field().value)).toBeCloseTo(og0 + 0.001, 6);
    expect(num(chip('DI'))).toBeGreaterThan(og0);
    await act(async () => { click(btn('Augmenter'), { shiftKey: true }); });
    expect(num(field().value)).toBeCloseTo(og0 + 0.011, 6);
    await act(async () => { click(btn('Diminuer')); });
    expect(num(field().value)).toBeCloseTo(og0 + 0.01, 6);
    expect(Math.abs(num(chip('DI')) - (og0 + 0.01))).toBeLessThan(0.0015);
  });

  it('accepte une valeur saisie (virgule ou points) et refuse une valeur impossible', async () => {
    await act(async () => { type(field(), '1,070'); field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
    expect(field().value).toBe('1,070');
    expect(Math.abs(num(chip('DI')) - 1.07)).toBeLessThan(0.0015);
    await act(async () => { type(field(), '1062'); field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
    expect(field().value).toBe('1,062');
    await act(async () => { type(field(), 'abc'); field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
    expect(field().value).toBe('1,062');
    await act(async () => { type(field(), '5'); field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
    expect(field().value).toBe('1,062');
  });

  it('rétablit la recette avec Annuler, et la garde avec Valider', async () => {
    await act(async () => { click(textBtn('Annuler')); });
    expect(host.querySelector('[role="dialog"]')).toBeNull();
    expect(num(chip('DI'))).toBeCloseTo(og0, 6);
    await act(async () => { click(host.querySelector('button[aria-label="Ajuster la densité initiale"]')!); });
    await act(async () => { click(btn('Augmenter'), { shiftKey: true }); });
    await act(async () => { click(textBtn('Valider')); });
    expect(host.querySelector('[role="dialog"]')).toBeNull();
    expect(num(chip('DI'))).toBeGreaterThan(og0 + 0.005);
    expect(host.querySelector('.rtab-name')!.textContent!.startsWith('•')).toBe(true);
  });

  it('Échap annule', async () => {
    const before = num(chip('DI'));
    await act(async () => { click(host.querySelector('button[aria-label="Ajuster la densité initiale"]')!); });
    await act(async () => { click(btn('Diminuer'), { shiftKey: true }); });
    expect(num(chip('DI'))).toBeLessThan(before);
    await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
    expect(host.querySelector('[role="dialog"]')).toBeNull();
    expect(num(chip('DI'))).toBeCloseTo(before, 6);
  });

  it('ajuste l’amertume par pas de 1 IBU ou par saisie', async () => {
    ibu0 = num(chip('IBU'));
    await act(async () => { click(host.querySelector('button[aria-label="Ajuster l’amertume"]')!); });
    expect(num(field().value)).toBe(ibu0);
    await act(async () => { click(btn('Augmenter')); });
    expect(num(field().value)).toBe(ibu0 + 1);
    expect(Math.abs(num(chip('IBU')) - (ibu0 + 1))).toBeLessThanOrEqual(1);
    await act(async () => { type(field(), '45'); field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
    expect(Math.abs(num(chip('IBU')) - 45)).toBeLessThanOrEqual(1);
    await act(async () => { click(textBtn('Annuler')); });
    expect(num(chip('IBU'))).toBe(ibu0);
    await act(async () => { root.unmount(); });
  });

  it('prévient et bloque les boutons quand il n’y a rien à ajuster', async () => {
    localStorage.clear();
    localStorage.setItem('brasserie-open:bibliotheque', JSON.stringify({ current: 'v', items: [{ id: 'v', data: { name: 'Vide', mrows: [{ id: '', kg: '' }], hrows: [{ id: '', grams: '', aa: '', use: 'boil', min: '60', temp: '100' }], yeastId: '' } }] }));
    const host2 = document.createElement('div');
    document.body.appendChild(host2);
    const root2 = createRoot(host2);
    await act(async () => { root2.render(<RecipeBuilder />); });
    const open = async (aria: string) => { await act(async () => { click(host2.querySelector(`button[aria-label="${aria}"]`)!); }); };
    await open('Ajuster la densité initiale');
    let d = host2.querySelector('[role="dialog"]')!;
    expect(d.textContent).toContain('Ajoutez des malts');
    expect(d.querySelector<HTMLButtonElement>('button[aria-label="Augmenter"]')!.disabled).toBe(true);
    expect(d.querySelector<HTMLInputElement>('input[aria-label="Nouvelle valeur"]')!.disabled).toBe(true);
    await act(async () => { [...d.querySelectorAll('button')].find((b) => b.textContent === 'Annuler')!.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    await open('Ajuster l’amertume');
    d = host2.querySelector('[role="dialog"]')!;
    expect(d.textContent).toContain('Ajoutez des houblons amérisants');
    expect(d.querySelector<HTMLButtonElement>('button[aria-label="Diminuer"]')!.disabled).toBe(true);
    await act(async () => { root2.unmount(); });
  });
});
