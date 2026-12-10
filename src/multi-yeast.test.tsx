// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { YEASTS } from './data/ingredients';
import RecipeBuilder from './RecipeBuilder';
import RecipeSummary from './RecipeSummary';
import { defaultRecipe } from './library';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
function type(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));

describe('plusieurs levures dans la recette', () => {
  localStorage.clear();
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  const field = (label: string) => host.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`);
  const btn = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === text)!;
  const chip = (label: string) => [...host.querySelectorAll('.chip')].find((c) => c.querySelector('small')!.textContent === label)!.querySelector('b')!.textContent!;
  const high = YEASTS.filter((y) => y.attenuationPct !== undefined).sort((a, b) => b.attenuationPct! - a.attenuationPct!)[0];
  let fg0 = 0;

  it('commence avec une seule levure et propose « + Levure »', async () => {
    await act(async () => { root.render(<RecipeBuilder />); });
    fg0 = parseFloat(chip('DF').replace(',', '.'));
    expect(field('Levure')).not.toBeNull();
    expect(field('Levure 2')).toBeNull();
    expect(btn('+ Levure')).toBeDefined();
    expect(host.textContent).not.toContain('Plusieurs levures');
  });

  it('ajoute une deuxième levure, qu’on choisit comme la première', async () => {
    await act(async () => { click(btn('+ Levure')); });
    const input = field('Levure 2')!;
    expect(input.value).toBe('');
    await act(async () => { input.focus(); input.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); });
    await act(async () => { type(input, high.name); });
    await act(async () => { host.querySelector('.pick-list li[role="option"]')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); });
    expect(field('Levure 2')!.value).toBe(high.name);
    expect(host.querySelector('output[aria-label="Atténuation de la levure 2"]')!.textContent).toBe(`${high.attenuationPct} %`);
    expect(host.textContent).toContain('Plusieurs levures');
    expect(parseFloat(chip('DF').replace(',', '.'))).toBeLessThanOrEqual(fg0);
  });

  it('s’enregistre avec la recette, puis se retire avec ×', async () => {
    await act(async () => { click(btn('Mémoriser')); });
    const stored = JSON.parse(localStorage.getItem('brasserie-open:bibliotheque')!).items[0].data;
    expect(stored.extraYeasts).toEqual([high.id === stored.yeastId ? '' : high.id].filter(Boolean));
    await act(async () => { click(host.querySelector('button[aria-label="Supprimer la levure 2"]')!); });
    expect(field('Levure 2')).toBeNull();
    expect(parseFloat(chip('DF').replace(',', '.'))).toBeCloseTo(fg0, 6);
    await act(async () => { root.unmount(); });
  });

  it('figurent toutes dans le résumé de la recette', async () => {
    const host2 = document.createElement('div');
    document.body.appendChild(host2);
    const root2 = createRoot(host2);
    await act(async () => { root2.render(<RecipeSummary data={{ ...defaultRecipe('Mixte'), yeastId: 'fermentis-safale-us-05', extraYeasts: [high.id] }} onClose={() => {}} onOpen={() => {}} />); });
    const text = host2.textContent!;
    expect(text).toContain('Levures');
    expect(text).toContain(high.name);
    expect(text).toContain(YEASTS.find((y) => y.id === 'fermentis-safale-us-05')!.name);
    await act(async () => { root2.unmount(); });
  });
});
