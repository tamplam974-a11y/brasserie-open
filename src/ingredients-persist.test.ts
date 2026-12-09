// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

describe('modifications du catalogue mémorisées dans le navigateur', () => {
  it('se retrouvent au rechargement, et le rétablissement aussi', async () => {
    localStorage.clear();
    vi.resetModules();
    const a = await import('./data/ingredients');
    a.updateMalt('best-malz-best-pilsen', { name: 'Pilsner du brasseur', extractPct: 79 });
    a.updateHop('etats-unis-citra', { aa: 13 });
    const saved = JSON.parse(localStorage.getItem('brasserie-open:ingredients')!);
    expect(saved.overrides.malts['best-malz-best-pilsen']).toEqual({ name: 'Pilsner du brasseur', extractPct: 79 });

    vi.resetModules();
    const b = await import('./data/ingredients');
    expect(b.MALTS.find((m) => m.id === 'best-malz-best-pilsen')).toMatchObject({ name: 'Pilsner du brasseur', extractPct: 79 });
    expect(b.HOPS.find((h) => h.id === 'etats-unis-citra')!.aa).toBe(13);
    expect(b.isModified('malts', 'best-malz-best-pilsen')).toBe(true);
    b.resetIngredient('malts', 'best-malz-best-pilsen');

    vi.resetModules();
    const c = await import('./data/ingredients');
    expect(c.MALTS.find((m) => m.id === 'best-malz-best-pilsen')!.name).toBe('BEST Pilsen');
    expect(c.isModified('malts', 'best-malz-best-pilsen')).toBe(false);
    expect(c.isModified('hops', 'etats-unis-citra')).toBe(true);
  });
  it('ignore des modifications corrompues', async () => {
    localStorage.setItem('brasserie-open:ingredients', JSON.stringify({ overrides: { malts: { 'best-malz-best-pilsen': { ebc: 'x', nom: 5, extractPct: 80 }, absent: { ebc: 1 } }, hops: 'oups' } }));
    vi.resetModules();
    const d = await import('./data/ingredients');
    expect(d.MALTS.find((m) => m.id === 'best-malz-best-pilsen')).toMatchObject({ ebc: 4, extractPct: 80 }); // la valeur valide s'applique, la valeur corrompue est ignorée
    expect(d.isModified('malts', 'absent')).toBe(false);
  });
});
