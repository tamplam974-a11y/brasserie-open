// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeAll, describe, expect, it } from 'vitest';
import RecipeBuilder from './RecipeBuilder';
import Recipes from './Recipes';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
function type(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
const stored = () => JSON.parse(localStorage.getItem('brasserie-open:bibliotheque')!).items.map((x: { data: { name: string; brewDate: string } }) => [x.data.name, x.data.brewDate]);

describe('date de brassage dans l’éditeur', () => {
  beforeAll(() => {
    localStorage.removeItem('brasserie-open:onglets');
    localStorage.setItem('brasserie-open:bibliotheque', JSON.stringify({ current: 'a', items: [{ id: 'a', data: { name: 'Alpha' } }, { id: 'b', data: { name: 'Bravo', brewDate: '03/25' } }] }));
  });
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  const date = () => host.querySelector<HTMLInputElement>('input[aria-label="Date de brassage (mois/année)"]')!;
  const btn = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === text)!;
  const focusOut = async (el: HTMLInputElement) => { await act(async () => { el.focus(); el.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); }); await act(async () => { el.blur(); el.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); }); };

  it('est vide pour une recette sans date, placée après le nom de la recette', async () => {
    await act(async () => { root.render(<RecipeBuilder />); });
    expect(date().value).toBe('');
    expect(date().placeholder).toBe('MM/AA');
    expect(date().previousElementSibling!.getAttribute('aria-label')).toBe('Nom de la recette');
  });

  it('se normalise à la sortie du champ et s’enregistre avec Mémoriser', async () => {
    await act(async () => { type(date(), '11/2026'); });
    await focusOut(date());
    expect(date().value).toBe('11/26');
    await act(async () => { click(btn('Mémoriser')); });
    expect(stored()).toEqual([['Alpha', '11/26'], ['Bravo', '03/25']]);
  });

  it('refuse d’enregistrer une date invalide et la signale', async () => {
    await act(async () => { type(date(), '13/26'); });
    expect(date().className).toContain('bad');
    await act(async () => { click(btn('Mémoriser')); });
    expect(host.textContent).toContain('Date de brassage invalide');
    expect(stored()[0]).toEqual(['Alpha', '11/26']);
    await act(async () => { type(date(), '12/26'); });
    expect(date().className).not.toContain('bad');
    await act(async () => { type(date(), ''); });
    await act(async () => { click(btn('Mémoriser')); });
    expect(stored()[0]).toEqual(['Alpha', '']);
  });

  it('suit la recette ouverte quand on change d’onglet', async () => {
    const input = host.querySelector<HTMLInputElement>('input[aria-label="Liste des recettes"]')!;
    await act(async () => { input.focus(); input.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); });
    await act(async () => { type(input, 'bravo'); });
    await act(async () => { host.querySelector('.pick-list li[role="option"]')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); });
    expect(date().value).toBe('03/25');
    await act(async () => { root.unmount(); });
  });
});

describe('date de brassage dans Mes recettes', () => {
  beforeAll(() => {
    localStorage.setItem('brasserie-open:bibliotheque', JSON.stringify({ current: 'a', items: [
      { id: 'a', data: { name: 'Alpha', brewDate: '03/25' } }, { id: 'b', data: { name: 'Bravo', brewDate: '11/26' } }, { id: 'c', data: { name: 'Charlie' } },
    ] }));
  });
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  const render = (sort: 'manual' | 'date') => root.render(<Recipes onOpen={() => {}} onDelete={() => {}} onReorder={() => {}} onImport={() => {}} sort={sort} onSort={() => {}} />);

  it('s’affiche sur les cartes, dans la liste et dans le résumé', async () => {
    await act(async () => { render('manual'); });
    const cards = [...host.querySelectorAll('.rcard')].map((c) => c.querySelector('.sub')!.textContent!);
    expect(cards[0]).toContain('brassage 03/25');
    expect(cards[1]).toContain('brassage 11/26');
    expect(cards[2]).not.toContain('brassage');
    await act(async () => { click([...host.querySelectorAll('.seg button')].find((b) => b.textContent === 'Liste')!); });
    expect([...host.querySelectorAll('thead th')].map((th) => th.textContent)).toContain('Date');
    const row = [...host.querySelectorAll('tbody tr')].find((tr) => tr.textContent!.includes('Bravo'))!;
    expect([...row.querySelectorAll('td')].map((td) => td.textContent)).toContain('11/26');
    await act(async () => { click(host.querySelector('button[aria-label="Voir le résumé de Bravo"]')!); });
    expect(host.querySelector('[role="dialog"]')!.textContent).toContain('brassage 11/26');
  });

  it('se trie par date, les plus récentes d’abord', async () => {
    await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
    await act(async () => { render('date'); });
    const names = [...host.querySelectorAll('tbody tr td:nth-child(2) b')].map((b) => b.textContent);
    expect(names).toEqual(['Bravo', 'Alpha', 'Charlie']);
    await act(async () => { root.unmount(); });
  });
});
