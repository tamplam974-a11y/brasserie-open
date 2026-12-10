// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import Recipes from './Recipes';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));

describe('résumé d’une recette', () => {
  localStorage.setItem('brasserie-open:bibliotheque', JSON.stringify({
    current: 'r1',
    items: [
      { id: 'r1', data: { name: '113 Grape ale', mrows: [{ id: 'pale', kg: '5' }, { id: '', kg: '' }], hrows: [{ id: 'etats-unis-citra', grams: '30', aa: '12,5', use: 'dryhop', min: '0', temp: '80' }, { id: '', grams: '', aa: '', use: 'boil', min: '60', temp: '100' }], yeastId: 'fermentis-safale-us-05', notes: { before: 'Penser au zeste', during: '', after: '' } } },
      { id: 'r2', data: { name: '114 Stout' } },
    ],
  }));
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  const opened: string[] = [];
  const dialog = () => host.querySelector('[role="dialog"]');

  it('s’ouvre depuis une carte, montre la recette et se ferme avec Échap', async () => {
    await act(async () => {
      root.render(<Recipes onOpen={(id) => opened.push(id)} onDelete={() => {}} onReorder={() => {}} onImport={() => {}} sort="manual" onSort={() => {}} />);
    });
    expect(dialog()).toBeNull();
    await act(async () => { click(host.querySelector('button[aria-label="Voir le résumé de 113 Grape ale"]')!); });
    const text = dialog()!.textContent!;
    for (const part of ['113 Grape ale', 'Pale Ale', '5,00 kg', 'Citra', 'Dry hop', 'Penser au zeste', 'IBU', 'Malts (5,00 kg)', 'atténuation']) expect(text).toContain(part);
    expect(dialog()!.querySelectorAll('table')[0].querySelectorAll('tr')).toHaveLength(1);
    await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
    expect(dialog()).toBeNull();
  });

  it('s’ouvre depuis la liste, se ferme par un clic à côté, et ouvre la recette', async () => {
    await act(async () => { click([...host.querySelectorAll('.seg button')].find((b) => b.textContent === 'Liste')!); });
    await act(async () => { click(host.querySelector('button[aria-label="Voir le résumé de 114 Stout"]')!); });
    expect(dialog()!.textContent).toContain('114 Stout');
    await act(async () => { host.querySelector('.modal-back')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
    expect(dialog()).toBeNull();
    await act(async () => { click(host.querySelector('button[aria-label="Voir le résumé de 113 Grape ale"]')!); });
    await act(async () => { click([...host.querySelectorAll('.modal button')].find((b) => b.textContent === 'Ouvrir la recette')!); });
    expect(opened).toEqual(['r1']);
    expect(dialog()).toBeNull();
    await act(async () => { root.unmount(); });
  });
});
