// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import RecipeBuilder from './RecipeBuilder';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('bilan comparé', () => {
  it('place l’amertume en deuxième position, après la densité initiale', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => { root.render(<RecipeBuilder />); });
    const text = host.querySelector('.bilan')!.textContent!;
    const labels = ['Densité initiale', 'Amertume (IBU)', 'Densité finale', 'Alcool (% vol.)', 'Couleur (EBC)'];
    const at = labels.map((l) => text.indexOf(l));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    await act(async () => { root.unmount(); });
  });
});
