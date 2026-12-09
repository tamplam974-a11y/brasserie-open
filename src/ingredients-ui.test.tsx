// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import Ingredients from './Ingredients';
import { HOPS, MALTS } from './data/ingredients';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
function type(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));

describe('onglet Ingrédients : modification', () => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  const edit = (label: string) => host.querySelector<HTMLInputElement>(`.irow.edit input[aria-label="${label}"]`)!;
  const button = (text: string) => [...host.querySelectorAll('.irow.edit button')].find((b) => b.textContent === text)!;

  it('modifie un malt du catalogue avec son potentiel, puis le rétablit', async () => {
    await act(async () => { root.render(<Ingredients />); });
    expect(host.textContent).toContain('Potentiel (ex. 1,037)'.slice(0, 0) + 'potentiel 1,037');
    expect(host.textContent).not.toContain('extrait');
    await act(async () => { click(host.querySelector('button[aria-label="Modifier BEST Pilsen"]')!); });
    expect(edit('Potentiel (ex. 1,037)').value).toBe('1,037');
    await act(async () => { type(edit('Nom'), 'Pilsner maison'); });
    await act(async () => { type(edit('Couleur (EBC)'), '4'); });
    await act(async () => { type(edit('Potentiel (ex. 1,037)'), '1,036'); });
    await act(async () => { click(button('Enregistrer')); });
    expect(MALTS.find((m) => m.id === 'best-malz-best-pilsen')).toMatchObject({ name: 'Pilsner maison', ebc: 4, extractPct: 78.1 });
    expect(host.textContent).toContain('Pilsner maison');
    expect(host.textContent).toContain('4 EBC · potentiel 1,036');
    expect(host.textContent).toContain('modifié');
    await act(async () => { click(host.querySelector('button[aria-label="Modifier Pilsner maison"]')!); });
    await act(async () => { click(button('Rétablir')); });
    expect(MALTS.find((m) => m.id === 'best-malz-best-pilsen')!.name).toBe('BEST Pilsen');
    expect(host.textContent).not.toContain('modifié');
  });

  it('refuse un potentiel invalide et garde le formulaire ouvert', async () => {
    await act(async () => { click(host.querySelector('button[aria-label="Modifier BEST Pilsen"]')!); });
    await act(async () => { type(edit('Potentiel (ex. 1,037)'), 'abc'); });
    await act(async () => { click(button('Enregistrer')); });
    expect(host.textContent).toContain('Modification refusée');
    expect(host.querySelector('.irow.edit')).not.toBeNull();
    expect(MALTS.find((m) => m.id === 'best-malz-best-pilsen')!.extractPct).toBeCloseTo(80.3, 5);
    await act(async () => { click(button('Annuler')); });
    expect(host.querySelector('.irow.edit')).toBeNull();
  });

  it('modifie un houblon', async () => {
    await act(async () => { click(host.querySelector('button[aria-label="Modifier Citra"]')!); });
    await act(async () => { type(edit('Alpha-acides (%)'), '13,4'); });
    await act(async () => { click(button('Enregistrer')); });
    expect(HOPS.find((h) => h.name === 'Citra')!.aa).toBe(13.4);
    expect(host.textContent).toContain('13.4 % AA');
    await act(async () => { root.unmount(); });
  });
});
