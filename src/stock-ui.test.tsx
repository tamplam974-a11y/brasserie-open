// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import SettingsTab from './SettingsTab';
import StockTab from './StockTab';
import { setSettings, settings, DEFAULT_SETTINGS } from './settings';
import { defaultRecipe } from './library';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
function type(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));

describe('onglet Stock', () => {
  it('retire une quantité du stock, puis annule le retrait', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => { root.render(<StockTab recipe={defaultRecipe()} />); });
    expect(host.textContent).not.toContain('Solde');
    const add = [...host.querySelectorAll('button')].filter((b) => b.textContent === '+ Lot')[0];
    await act(async () => { click(add); });
    const qty = () => host.querySelector<HTMLInputElement>('input[aria-label="Quantité"]')!;
    const out = () => host.querySelector<HTMLInputElement>('input[aria-label="Retrait"]')!;
    await act(async () => { type(qty(), '25'); });
    await act(async () => { type(out(), '4,5'); });
    await act(async () => { click([...host.querySelectorAll('button')].find((b) => b.textContent === 'Retirer')!); });
    expect(qty().value).toBe('20,5');
    expect(out().value).toBe('');
    expect(host.textContent).toContain('Total en stock : 20,5 kg');
    await act(async () => { click(host.querySelector('button[aria-label="Annuler le dernier retrait"]')!); });
    expect(qty().value).toBe('25');
    await act(async () => { root.unmount(); });
  });
});

describe('onglet Réglages', () => {
  it('applique un réglage prédéfini', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    let changes = 0;
    await act(async () => { root.render(<SettingsTab recipe={defaultRecipe()} onChange={() => { changes++; }} />); });
    const btn = [...host.querySelectorAll('button')].find((b) => b.textContent === 'Little Bock (approx.)')!;
    await act(async () => { click(btn); });
    expect(settings).toMatchObject({ pelletPct: 10, fwhPct: 25, gravityMode: 'og' });
    expect(changes).toBe(1);
    setSettings(DEFAULT_SETTINGS, false);
    await act(async () => { root.unmount(); });
  });
});
