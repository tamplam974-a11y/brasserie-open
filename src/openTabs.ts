/** Recettes ouvertes en onglets dans l’éditeur : seule la liste des identifiants est mémorisée (les modifications non mémorisées ne le sont pas). */
const KEY = 'brasserie-open:onglets';

export function loadTabs(lib: { current: string; items: { id: string }[] }): string[] {
  let ids: string[] = [];
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    if (Array.isArray(v)) ids = v.filter((x): x is string => typeof x === 'string');
  } catch { /* liste illisible : on repart de la recette ouverte */ }
  const known = new Set(lib.items.map((x) => x.id));
  const out = [...new Set(ids)].filter((id) => known.has(id));
  if (!out.includes(lib.current)) out.push(lib.current);
  return out;
}

export function saveTabs(ids: string[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* stockage indisponible */ }
}
