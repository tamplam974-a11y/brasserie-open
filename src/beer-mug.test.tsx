// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import BeerMug from './BeerMug';
import RecipeBuilder from './RecipeBuilder';
import { srmColor } from './beerColor';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('choppe de couleur', () => {
  it('prend la couleur de la bière et l’annonce en EBC', () => {
    const blonde = renderToStaticMarkup(<BeerMug srm={4} ebc={8} />);
    const stout = renderToStaticMarkup(<BeerMug srm={40} ebc={79} />);
    expect(blonde).toContain(`fill="${srmColor(4)}"`);
    expect(stout).toContain(`fill="${srmColor(40)}"`);
    expect(srmColor(4)).not.toBe(srmColor(40));
    expect(blonde).toContain('Couleur estimée : 8 EBC');
    expect(blonde).toContain('role="img"');
  });

  it('s’affiche dans le bilan, à droite du rapport IBU/DI', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => { root.render(<RecipeBuilder />); });
    const row = host.querySelector('.ratiorow')!;
    expect(row.firstElementChild!.textContent).toContain('Rapport IBU/DI');
    expect(row.lastElementChild!.tagName.toLowerCase()).toBe('svg');
    expect(row.querySelector('title')!.textContent).toMatch(/^Couleur estimée : \d+ EBC$/);
    await act(async () => { root.unmount(); });
  });
});
