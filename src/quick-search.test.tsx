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
const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));

describe('appel rapide pour la liste des recettes et le style', () => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  const field = (label: string) => host.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
  const focus = async (input: HTMLInputElement) => { await act(async () => { input.focus(); input.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); }); };
  const choose = async (label: string, query: string) => {
    await focus(field(label));
    await act(async () => { type(field(label), query); });
    await act(async () => { host.querySelector('.pick-list li[role="option"]')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); });
  };

  it('cherche un style par son nom ou son numéro', async () => {
    await act(async () => { root.render(<RecipeBuilder />); });
    await choose('Style', 'rauch');
    expect(field('Style').value).toBe('6B – Rauchbier');
    expect(host.textContent).toContain('Bilan comparé au style 6B');
    await choose('Style', '26c');
    expect(field('Style').value).toBe('26C – Belgian Tripel');
  });

  it('affiche toujours « Liste » et change de recette en tapant son nom', async () => {
    window.confirm = () => true; // le style a été modifié sans mémoriser : on accepte d'abandonner ces modifications
    expect(field('Liste des recettes').value).toBe('Liste');
    await act(async () => { click([...host.querySelectorAll('button')].find((b) => b.textContent === 'Nouvelle')!); });
    expect(field('Nom de la recette').value).toBe('Nouvelle recette');
    expect(field('Liste des recettes').value).toBe('Liste');
    await choose('Liste des recettes', 'ma rec');
    expect(field('Nom de la recette').value).toBe('Ma recette');
    expect(field('Liste des recettes').value).toBe('Liste');
    await focus(field('Liste des recettes'));
    expect([...host.querySelectorAll('.pick-list li[role="option"]')].map((li) => li.textContent).join('|')).toContain('Nouvelle recette');
    await act(async () => { root.unmount(); });
  });
});
