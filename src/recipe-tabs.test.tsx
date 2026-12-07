// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import RecipeBuilder from './RecipeBuilder';
import { loadTabs } from './openTabs';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
function type(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));

describe('liste des onglets mémorisée', () => {
  it('ne garde que les recettes qui existent et inclut la recette ouverte', () => {
    localStorage.setItem('brasserie-open:onglets', JSON.stringify(['b', 'zzz', 'b', 7, 'a']));
    expect(loadTabs({ current: 'c', items: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] })).toEqual(['b', 'a', 'c']);
    localStorage.setItem('brasserie-open:onglets', 'pas du json');
    expect(loadTabs({ current: 'a', items: [{ id: 'a' }] })).toEqual(['a']);
    localStorage.removeItem('brasserie-open:onglets');
  });
});

describe('recettes ouvertes en onglets', () => {
  localStorage.setItem('brasserie-open:bibliotheque', JSON.stringify({
    current: 'r1',
    items: [{ id: 'r1', data: { name: 'Alpha' } }, { id: 'r2', data: { name: 'Bravo' } }, { id: 'r3', data: { name: 'Charlie' } }],
  }));
  localStorage.removeItem('brasserie-open:onglets');
  const host = document.createElement('div');
  document.body.appendChild(host);
  let root = createRoot(host);
  const nameField = () => host.querySelector<HTMLInputElement>('input[aria-label="Nom de la recette"]')!;
  const tabs = () => [...host.querySelectorAll('[role="tab"]')];
  const labels = () => tabs().map((t) => t.querySelector('.rtab-name')!.textContent);
  const active = () => tabs().find((t) => t.getAttribute('aria-selected') === 'true')!.querySelector('.rtab-name')!.textContent;
  const btn = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === text)!;
  const openFromList = async (query: string) => {
    const input = host.querySelector<HTMLInputElement>('input[aria-label="Liste des recettes"]')!;
    await act(async () => { input.focus(); input.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); });
    await act(async () => { type(input, query); });
    await act(async () => { host.querySelector('.pick-list li[role="option"]')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); });
  };

  it('commence avec un seul onglet, sans bouton de fermeture ni de comparaison', async () => {
    await act(async () => { root.render(<RecipeBuilder />); });
    expect(labels()).toEqual(['Alpha']);
    expect(host.querySelector('.rtab-x')).toBeNull();
    expect(btn('Comparer')).toBeUndefined();
  });

  it('ouvre une autre recette dans un nouvel onglet depuis « Liste »', async () => {
    await openFromList('bravo');
    expect(labels()).toEqual(['Alpha', 'Bravo']);
    expect(active()).toBe('Bravo');
    expect(nameField().value).toBe('Bravo');
    expect(host.querySelector('.rtab-x')).not.toBeNull();
    expect(btn('Comparer')).toBeDefined();
  });

  it('garde les modifications non mémorisées d’un onglet quand on passe à un autre', async () => {
    await act(async () => { click(tabs()[0]); });
    expect(active()).toBe('Alpha');
    await act(async () => { type(nameField(), 'Alpha 2'); });
    await act(async () => { click(tabs()[1]); });
    expect(nameField().value).toBe('Bravo');
    expect(labels()[0]).toBe('• Alpha 2');
    await act(async () => { click(tabs()[0]); });
    expect(nameField().value).toBe('Alpha 2');
    expect(active()).toBe('• Alpha 2');
  });

  it('mémoriser enlève la pastille et enregistre la recette', async () => {
    await act(async () => { click(btn('Mémoriser')); });
    expect(labels()[0]).toBe('Alpha 2');
    const saved = JSON.parse(localStorage.getItem('brasserie-open:bibliotheque')!);
    expect(saved.items.find((x: { id: string }) => x.id === 'r1').data.name).toBe('Alpha 2');
    expect(JSON.parse(localStorage.getItem('brasserie-open:onglets')!)).toEqual(['r1', 'r2']);
  });

  it('crée un nouvel onglet avec « Nouvelle » sans perdre les autres', async () => {
    await act(async () => { click(btn('Nouvelle')); });
    expect(labels()).toEqual(['Alpha 2', 'Bravo', 'Nouvelle recette']);
    expect(active()).toBe('Nouvelle recette');
  });

  it('compare les recettes ouvertes et ouvre celle dont on clique le nom', async () => {
    await act(async () => { click(btn('Comparer')); });
    const dialog = host.querySelector('[role="dialog"]')!;
    expect(dialog.getAttribute('aria-label')).toBe('Comparaison des recettes ouvertes');
    expect(dialog.querySelectorAll('tbody tr')).toHaveLength(3);
    expect(dialog.textContent).toContain('Bravo');
    await act(async () => { click([...dialog.querySelectorAll('button.linklike')].find((b) => b.textContent === 'Bravo')!); });
    expect(host.querySelector('[role="dialog"]')).toBeNull();
    expect(active()).toBe('Bravo');
  });

  it('ferme un onglet, en demandant confirmation s’il y a des modifications', async () => {
    await act(async () => { type(nameField(), 'Bravo modifiée'); });
    window.confirm = () => false;
    await act(async () => { click(host.querySelector('button[aria-label="Fermer Bravo modifiée"]')!); });
    expect(labels()).toHaveLength(3);
    window.confirm = () => true;
    await act(async () => { click(host.querySelector('button[aria-label="Fermer Bravo modifiée"]')!); });
    expect(labels()).toEqual(['Alpha 2', 'Nouvelle recette']);
    expect(nameField().value).toBe('Nouvelle recette');
    await act(async () => { click(host.querySelector('button[aria-label="Fermer Nouvelle recette"]')!); });
    expect(labels()).toEqual(['Alpha 2']);
    expect(nameField().value).toBe('Alpha 2');
    expect(host.querySelector('.rtab-x')).toBeNull();
  });

  it('retrouve les onglets ouverts au rechargement et supprime une recette de ses onglets', async () => {
    await openFromList('charlie');
    expect(labels()).toEqual(['Alpha 2', 'Charlie']);
    await act(async () => { root.unmount(); });
    root = createRoot(host);
    await act(async () => { root.render(<RecipeBuilder />); });
    expect(labels()).toEqual(['Alpha 2', 'Charlie']);
    expect(active()).toBe('Charlie');
    window.confirm = () => true;
    await act(async () => { click(btn('Supprimer')); });
    expect(labels()).toEqual(['Alpha 2']);
    expect(nameField().value).toBe('Alpha 2');
    await act(async () => { root.unmount(); });
  });
});
