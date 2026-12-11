// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import Hydrometer from './Hydrometer';
import { brixToSg, sgToBrix } from './engine';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
function type(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
const fr = (x: number, d: number) => x.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });

describe('convertisseur densité ↔ Brix', () => {
  localStorage.clear();
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  const sg = () => host.querySelector<HTMLInputElement>('input[aria-label="Densité spécifique (SG)"]')!;
  const bx = () => host.querySelector<HTMLInputElement>('input[aria-label="Brix (°Bx)"]')!;

  it('affiche un exemple cohérent au départ', async () => {
    await act(async () => { root.render(<Hydrometer recipe={null} />); });
    expect(sg().value).toBe('1,050');
    expect(bx().value).toBe(fr(sgToBrix(1.05), 1));
    expect(bx().value).toBe('12,4');
  });

  it('calcule le Brix quand on tape la densité', async () => {
    await act(async () => { type(sg(), '1,060'); });
    expect(bx().value).toBe(fr(sgToBrix(1.06), 1));
    await act(async () => { type(sg(), '1.072'); });
    expect(bx().value).toBe(fr(sgToBrix(1.072), 1));
    await act(async () => { type(sg(), '1040'); });
    expect(bx().value).toBe('10,0');
  });

  it('calcule la densité quand on tape le Brix', async () => {
    await act(async () => { type(bx(), '10'); });
    expect(sg().value).toBe('1,040');
    await act(async () => { type(bx(), '12,5'); });
    expect(sg().value).toBe(fr(brixToSg(12.5), 3));
    expect(sg().value).toBe('1,050');
  });

  it('vide l’autre champ si la valeur est impossible, sans toucher à la correction de température', async () => {
    await act(async () => { type(sg(), '5'); });
    expect(bx().value).toBe('');
    await act(async () => { type(bx(), '80'); });
    expect(sg().value).toBe('');
    await act(async () => { type(bx(), 'abc'); });
    expect(sg().value).toBe('');
    expect(host.querySelector('.result strong')!.textContent).toMatch(/^1,0\d\d$/); // la correction de température garde son propre résultat
    await act(async () => { root.unmount(); });
  });
});
