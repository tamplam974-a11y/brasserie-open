// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import RecipeBuilder from './RecipeBuilder';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
function type(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('liste des recettes sans limite de nombre', () => {
  it('propose les 300 recettes enregistrées et filtre par numéro', async () => {
    const items = Array.from({ length: 300 }, (_, i) => ({ id: `r${i}`, data: { name: `${i + 1} Recette numéro ${i + 1}` } }));
    localStorage.setItem('brasserie-open:bibliotheque', JSON.stringify({ current: 'r0', items }));
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => { root.render(<RecipeBuilder />); });
    const input = host.querySelector<HTMLInputElement>('input[aria-label="Liste des recettes"]')!;
    await act(async () => { input.focus(); input.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); });
    expect(host.querySelectorAll('.pick-list li[role="option"]')).toHaveLength(300);
    expect(host.querySelector('.pick-info')!.textContent).toBe('300 résultats');
    await act(async () => { type(input, '299'); });
    const names = [...host.querySelectorAll('.pick-list li[role="option"]')].map((li) => li.textContent ?? '');
    expect(names).toHaveLength(1);
    expect(names[0]).toContain('299 Recette');
    expect(host.querySelector('.pick-info')!.textContent).toBe('1 résultat');
    await act(async () => { root.unmount(); });
  });
});
