/**
 * Styles de départ : liste fournie par le propriétaire du projet (fichier styles-depart.csv, même format que l’import de l’onglet Styles).
 * Les styles ajoutés ou importés par l’utilisateur s’y superposent (un numéro identique remplace le style de départ).
 */
export type Range = [number, number];
export interface Style { id: string; name: string; og: Range; fg: Range; ibu: Range; srm: Range; abv: Range; custom?: boolean }

const RAW: Style[] = [
  { id: '1A', name: 'American Light Lager', og: [1.028, 1.04], fg: [0.998, 1.008], ibu: [8, 12], srm: [2, 3], abv: [2.8, 4.2] },
  { id: '1B', name: 'American Lager', og: [1.04, 1.05], fg: [1.004, 1.01], ibu: [8, 18], srm: [2, 4], abv: [4.2, 5.3] },
  { id: '1C', name: 'Cream Ale', og: [1.042, 1.055], fg: [1.006, 1.012], ibu: [8, 20], srm: [2, 5], abv: [4.2, 5.6] },
  { id: '1D', name: 'American Wheat Beer', og: [1.04, 1.055], fg: [1.008, 1.013], ibu: [15, 30], srm: [3, 6], abv: [4, 5.5] },
  { id: '2A', name: 'International Pale Lager', og: [1.042, 1.05], fg: [1.008, 1.012], ibu: [18, 25], srm: [2, 6], abv: [4.5, 6] },
  { id: '2B', name: 'International Amber Lager', og: [1.042, 1.055], fg: [1.008, 1.014], ibu: [8, 25], srm: [6, 14], abv: [4.5, 6] },
  { id: '2C', name: 'International Dark Lager', og: [1.044, 1.056], fg: [1.008, 1.012], ibu: [8, 20], srm: [14, 30], abv: [4.2, 6] },
  { id: '3A', name: 'Czech Pale Lager', og: [1.028, 1.044], fg: [1.008, 1.014], ibu: [20, 35], srm: [3, 6], abv: [3, 4.1] },
  { id: '3B', name: 'Czech Premium Pale Lager', og: [1.044, 1.06], fg: [1.013, 1.017], ibu: [30, 45], srm: [4, 6], abv: [4.2, 5.8] },
  { id: '3C', name: 'Czech Amber Lager', og: [1.044, 1.06], fg: [1.013, 1.017], ibu: [20, 35], srm: [10, 16], abv: [4.4, 5.8] },
  { id: '3D', name: 'Czech Dark Lager', og: [1.044, 1.06], fg: [1.013, 1.017], ibu: [18, 34], srm: [17, 35], abv: [4.4, 5.8] },
  { id: '4A', name: 'Munich Helles', og: [1.044, 1.048], fg: [1.006, 1.012], ibu: [16, 22], srm: [3, 5], abv: [4.7, 5.4] },
  { id: '4B', name: 'Festbier', og: [1.054, 1.057], fg: [1.01, 1.012], ibu: [18, 25], srm: [4, 6], abv: [5.8, 6.3] },
  { id: '4C', name: 'Helles Bock', og: [1.064, 1.072], fg: [1.011, 1.018], ibu: [23, 35], srm: [6, 9], abv: [6.3, 7.4] },
  { id: '5A', name: 'German Leichtbier', og: [1.026, 1.034], fg: [1.006, 1.01], ibu: [15, 28], srm: [2, 4], abv: [2.4, 3.6] },
  { id: '5B', name: 'Kölsch', og: [1.044, 1.05], fg: [1.007, 1.011], ibu: [18, 30], srm: [4, 5], abv: [4.4, 5.2] },
  { id: '5C', name: 'German Helles Exportbier', og: [1.05, 1.058], fg: [1.008, 1.015], ibu: [20, 30], srm: [4, 6], abv: [5, 6] },
  { id: '5D', name: 'German Pils', og: [1.044, 1.05], fg: [1.008, 1.013], ibu: [22, 40], srm: [2, 4], abv: [4.4, 5.2] },
  { id: '6A', name: 'Märzen', og: [1.054, 1.06], fg: [1.01, 1.014], ibu: [18, 24], srm: [8, 17], abv: [5.6, 6.3] },
  { id: '6B', name: 'Rauchbier', og: [1.05, 1.057], fg: [1.012, 1.016], ibu: [20, 30], srm: [12, 22], abv: [4.8, 6] },
  { id: '6C', name: 'Dunkles Bock', og: [1.064, 1.072], fg: [1.013, 1.019], ibu: [20, 27], srm: [14, 22], abv: [6.3, 7.2] },
  { id: '7A', name: 'Vienna Lager', og: [1.048, 1.055], fg: [1.01, 1.014], ibu: [18, 30], srm: [9, 15], abv: [4.7, 5.5] },
  { id: '7B', name: 'Altbier', og: [1.044, 1.052], fg: [1.008, 1.014], ibu: [25, 50], srm: [9, 17], abv: [4.3, 5.5] },
  { id: '8A', name: 'Munich Dunkel', og: [1.048, 1.056], fg: [1.01, 1.016], ibu: [18, 28], srm: [17, 28], abv: [4.5, 5.6] },
  { id: '8B', name: 'Schwarzbier', og: [1.046, 1.052], fg: [1.01, 1.016], ibu: [20, 35], srm: [19, 30], abv: [4.4, 5.4] },
  { id: '9A', name: 'Doppelbock', og: [1.072, 1.112], fg: [1.016, 1.024], ibu: [16, 26], srm: [6, 25], abv: [7, 10] },
  { id: '9B', name: 'Eisbock', og: [1.078, 1.12], fg: [1.02, 1.035], ibu: [25, 35], srm: [17, 30], abv: [9, 14] },
  { id: '9C', name: 'Baltic Porter', og: [1.06, 1.09], fg: [1.016, 1.024], ibu: [20, 40], srm: [17, 30], abv: [6.5, 9.5] },
  { id: '10A', name: 'Weissbier', og: [1.044, 1.053], fg: [1.008, 1.014], ibu: [8, 15], srm: [2, 6], abv: [4.3, 5.6] },
  { id: '10B', name: 'Dunkles Weissbier', og: [1.044, 1.057], fg: [1.008, 1.014], ibu: [10, 18], srm: [14, 23], abv: [4.3, 5.6] },
  { id: '10C', name: 'Weizenbock', og: [1.064, 1.09], fg: [1.015, 1.022], ibu: [15, 30], srm: [6, 25], abv: [6.5, 9] },
  { id: '11A', name: 'Ordinary Bitter', og: [1.03, 1.039], fg: [1.007, 1.011], ibu: [25, 35], srm: [8, 14], abv: [3.2, 3.8] },
  { id: '11B', name: 'Best Bitter', og: [1.04, 1.048], fg: [1.008, 1.012], ibu: [25, 40], srm: [8, 16], abv: [3.8, 4.6] },
  { id: '11C', name: 'Strong Bitter', og: [1.048, 1.06], fg: [1.01, 1.016], ibu: [30, 50], srm: [8, 18], abv: [4.6, 6.2] },
  { id: '12A', name: 'British Golden Ale', og: [1.038, 1.053], fg: [1.006, 1.012], ibu: [20, 45], srm: [2, 5], abv: [3.8, 5] },
  { id: '12B', name: 'Australian Sparkling Ale', og: [1.038, 1.05], fg: [1.004, 1.006], ibu: [20, 35], srm: [4, 7], abv: [4.5, 6] },
  { id: '12C', name: 'English IPA', og: [1.05, 1.07], fg: [1.01, 1.015], ibu: [40, 60], srm: [6, 14], abv: [5, 7.5] },
  { id: '13A', name: 'Dark Mild', og: [1.03, 1.038], fg: [1.008, 1.013], ibu: [10, 25], srm: [14, 25], abv: [3, 3.8] },
  { id: '13B', name: 'British Brown Ale', og: [1.04, 1.052], fg: [1.008, 1.013], ibu: [20, 30], srm: [12, 22], abv: [4.2, 5.9] },
  { id: '13C', name: 'English Porter', og: [1.04, 1.052], fg: [1.008, 1.014], ibu: [18, 35], srm: [20, 30], abv: [4, 5.4] },
  { id: '14A', name: 'Scottish Light', og: [1.03, 1.035], fg: [1.01, 1.013], ibu: [10, 20], srm: [17, 25], abv: [2.5, 3.3] },
  { id: '14B', name: 'Scottish Heavy', og: [1.035, 1.04], fg: [1.01, 1.015], ibu: [10, 20], srm: [12, 20], abv: [3.3, 3.9] },
  { id: '14C', name: 'Scottish Export', og: [1.04, 1.06], fg: [1.01, 1.016], ibu: [15, 30], srm: [12, 20], abv: [3.9, 6] },
  { id: '15A', name: 'Irish Red Ale', og: [1.036, 1.046], fg: [1.01, 1.014], ibu: [18, 28], srm: [9, 14], abv: [3.8, 5] },
  { id: '15B', name: 'Irish Stout', og: [1.036, 1.044], fg: [1.007, 1.011], ibu: [25, 45], srm: [25, 40], abv: [3.8, 5] },
  { id: '15C', name: 'Irish Extra Stout', og: [1.052, 1.062], fg: [1.01, 1.014], ibu: [35, 50], srm: [30, 40], abv: [5, 6.5] },
  { id: '16A', name: 'Sweet Stout', og: [1.044, 1.06], fg: [1.012, 1.024], ibu: [20, 40], srm: [30, 40], abv: [4, 6] },
  { id: '16B', name: 'Oatmeal Stout', og: [1.045, 1.065], fg: [1.01, 1.018], ibu: [25, 40], srm: [22, 40], abv: [4.2, 5.9] },
  { id: '16C', name: 'Tropical Stout', og: [1.056, 1.075], fg: [1.01, 1.018], ibu: [30, 50], srm: [30, 40], abv: [5.5, 8] },
  { id: '16D', name: 'Foreign Extra Stout', og: [1.056, 1.075], fg: [1.01, 1.018], ibu: [50, 70], srm: [30, 40], abv: [6.3, 8] },
  { id: '17A', name: 'British Strong Ale', og: [1.055, 1.08], fg: [1.015, 1.022], ibu: [30, 60], srm: [8, 22], abv: [5.5, 8] },
  { id: '17B', name: 'Old Ale', og: [1.055, 1.088], fg: [1.015, 1.022], ibu: [30, 60], srm: [10, 22], abv: [5.5, 9] },
  { id: '17C', name: 'Wee Heavy', og: [1.07, 1.13], fg: [1.018, 1.04], ibu: [17, 35], srm: [14, 25], abv: [6.5, 10] },
  { id: '17D', name: 'English Barleywine', og: [1.08, 1.12], fg: [1.018, 1.03], ibu: [35, 70], srm: [8, 22], abv: [8, 12] },
  { id: '18A', name: 'Blonde Ale', og: [1.038, 1.054], fg: [1.008, 1.013], ibu: [15, 28], srm: [3, 6], abv: [3.8, 5.5] },
  { id: '18B', name: 'American Pale Ale', og: [1.045, 1.06], fg: [1.01, 1.015], ibu: [30, 50], srm: [5, 10], abv: [4.5, 6.2] },
  { id: '19A', name: 'American Amber Ale', og: [1.045, 1.06], fg: [1.01, 1.015], ibu: [25, 40], srm: [10, 17], abv: [4.5, 6.2] },
  { id: '19B', name: 'California Common', og: [1.048, 1.054], fg: [1.011, 1.014], ibu: [30, 45], srm: [9, 14], abv: [4.5, 5.5] },
  { id: '19C', name: 'American Brown Ale', og: [1.045, 1.06], fg: [1.01, 1.016], ibu: [20, 30], srm: [18, 35], abv: [4.3, 6.2] },
  { id: '20A', name: 'American Porter', og: [1.05, 1.07], fg: [1.012, 1.018], ibu: [25, 50], srm: [22, 40], abv: [4.8, 6.5] },
  { id: '20B', name: 'American Stout', og: [1.05, 1.075], fg: [1.01, 1.022], ibu: [35, 75], srm: [30, 40], abv: [5, 7] },
  { id: '20C', name: 'Imperial Stout', og: [1.075, 1.115], fg: [1.018, 1.03], ibu: [50, 90], srm: [30, 40], abv: [8, 12] },
  { id: '21A', name: 'American IPA', og: [1.056, 1.07], fg: [1.008, 1.014], ibu: [40, 70], srm: [6, 14], abv: [5.5, 7.5] },
  { id: '21B', name: 'Specialty IPA', og: [1.05, 1.085], fg: [1.01, 1.018], ibu: [50, 90], srm: [25, 40], abv: [5.5, 9] },
  { id: '21C', name: 'Hazy IPA', og: [1.06, 1.085], fg: [1.01, 1.015], ibu: [25, 60], srm: [3, 7], abv: [6, 9] },
  { id: '22A', name: 'Double IPA', og: [1.065, 1.085], fg: [1.008, 1.018], ibu: [60, 100], srm: [6, 14], abv: [7.5, 10] },
  { id: '22B', name: 'American Strong Ale', og: [1.062, 1.09], fg: [1.014, 1.024], ibu: [50, 100], srm: [7, 18], abv: [6.3, 10] },
  { id: '22C', name: 'American Barleywine', og: [1.08, 1.12], fg: [1.016, 1.03], ibu: [50, 100], srm: [9, 18], abv: [8, 12] },
  { id: '22D', name: 'Wheatwine', og: [1.08, 1.12], fg: [1.016, 1.03], ibu: [30, 60], srm: [6, 14], abv: [8, 12] },
  { id: '23A', name: 'Berliner Weisse', og: [1.028, 1.032], fg: [1.003, 1.006], ibu: [3, 8], srm: [2, 3], abv: [2.8, 3.8] },
  { id: '23B', name: 'Flanders Red Ale', og: [1.048, 1.057], fg: [1.002, 1.012], ibu: [10, 25], srm: [10, 17], abv: [4.6, 6.5] },
  { id: '23C', name: 'Oud Bruin', og: [1.04, 1.074], fg: [1.008, 1.012], ibu: [20, 25], srm: [17, 22], abv: [4, 8] },
  { id: '23D', name: 'Lambic', og: [1.04, 1.054], fg: [1.001, 1.01], ibu: [0, 10], srm: [3, 6], abv: [5, 6.5] },
  { id: '23E', name: 'Gueuze', og: [1.04, 1.054], fg: [1, 1.006], ibu: [0, 10], srm: [5, 6], abv: [5, 8] },
  { id: '23F', name: 'Fruit Lambic', og: [1.04, 1.06], fg: [1, 1.01], ibu: [0, 10], srm: [3, 7], abv: [5, 7] },
  { id: '23G', name: 'Gose', og: [1.036, 1.056], fg: [1.006, 1.01], ibu: [5, 12], srm: [3, 4], abv: [4.2, 4.8] },
  { id: '24A', name: 'Witbier', og: [1.044, 1.052], fg: [1.008, 1.012], ibu: [8, 20], srm: [2, 4], abv: [4.5, 5.5] },
  { id: '24B', name: 'Belgian Pale Ale', og: [1.048, 1.054], fg: [1.01, 1.014], ibu: [20, 30], srm: [8, 14], abv: [4.8, 5.5] },
  { id: '24C', name: 'Bière de Garde', og: [1.06, 1.08], fg: [1.008, 1.016], ibu: [18, 28], srm: [6, 19], abv: [6, 8.5] },
  { id: '25A', name: 'Belgian Blond Ale', og: [1.062, 1.075], fg: [1.008, 1.018], ibu: [15, 30], srm: [4, 6], abv: [6, 7.5] },
  { id: '25B', name: 'Saison', og: [1.048, 1.065], fg: [1.002, 1.008], ibu: [20, 35], srm: [5, 14], abv: [5, 7] },
  { id: '25C', name: 'Belgian Golden Strong Ale', og: [1.07, 1.095], fg: [1.005, 1.016], ibu: [22, 35], srm: [3, 6], abv: [7.5, 10.5] },
  { id: '26A', name: 'Belgian Single', og: [1.044, 1.054], fg: [1.004, 1.01], ibu: [25, 45], srm: [3, 5], abv: [4.8, 6] },
  { id: '26B', name: 'Belgian Dubbel', og: [1.062, 1.075], fg: [1.008, 1.018], ibu: [15, 25], srm: [10, 17], abv: [6, 7.6] },
  { id: '26C', name: 'Belgian Tripel', og: [1.075, 1.085], fg: [1.008, 1.014], ibu: [20, 40], srm: [5, 7], abv: [7.5, 9.5] },
  { id: '26D', name: 'Belgian Dark Strong Ale', og: [1.075, 1.11], fg: [1.01, 1.024], ibu: [20, 35], srm: [12, 22], abv: [8, 12] },
  { id: '28D', name: 'Straight Sour Beer', og: [1.048, 1.065], fg: [1.006, 1.013], ibu: [3, 8], srm: [2, 3], abv: [4.5, 7] },
  { id: '29D', name: 'Grape Ale', og: [1.059, 1.075], fg: [1.004, 1.013], ibu: [10, 30], srm: [4, 8], abv: [6, 8.5] },
  { id: 'X1', name: 'Dorada Pampeana', og: [1.042, 1.054], fg: [1.009, 1.013], ibu: [15, 22], srm: [3, 5], abv: [4.3, 5.5] },
  { id: 'X2', name: 'IPA Argenta', og: [1.055, 1.065], fg: [1.008, 1.015], ibu: [35, 60], srm: [6, 15], abv: [5, 6.5] },
  { id: 'X3', name: 'Italian Grape Ale', og: [1.045, 1.1], fg: [1.005, 1.015], ibu: [6, 30], srm: [14, 25], abv: [4.5, 12] },
  { id: 'X4', name: 'Catharina Sour', og: [1.039, 1.048], fg: [1.004, 1.012], ibu: [2, 8], srm: [2, 6], abv: [4, 5.5] },
  { id: 'X5', name: 'New Zealand Pilsner', og: [1.044, 1.056], fg: [1.009, 1.014], ibu: [25, 45], srm: [2, 6], abv: [4.5, 5.8] },
];

const KEY = 'brasserie-open:styles';
let custom: Style[] = [];

/** Liste vivante : styles de départ (sauf ceux remplacés) + styles personnalisés, triée par numéro. */
export const STYLES: Style[] = [];

function rebuild(): void {
  const ids = new Set(custom.map((c) => c.id.toLowerCase()));
  STYLES.splice(0, STYLES.length, ...RAW.filter((x) => !ids.has(x.id.toLowerCase())), ...custom);
  STYLES.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
}

function persist(): void {
  try { localStorage.setItem(KEY, JSON.stringify(custom)); } catch { /* stockage indisponible */ }
}

function load(): void {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Style[];
    const okRange = (r: unknown) => Array.isArray(r) && r.length === 2 && r.every((x) => Number.isFinite(x));
    custom = (Array.isArray(raw) ? raw : [])
      .filter((x) => typeof x?.id === 'string' && typeof x.name === 'string' && [x.og, x.fg, x.ibu, x.srm, x.abv].every(okRange))
      .map((x) => ({ id: x.id, name: x.name, og: x.og, fg: x.fg, ibu: x.ibu, srm: x.srm, abv: x.abv, custom: true }));
  } catch { custom = []; }
}
load();
rebuild();

export type StyleIn = Omit<Style, 'custom'>;

/** Ajoute des styles ; un numéro déjà présent (de départ ou personnalisé) est remplacé. */
export function upsertStyles(rows: StyleIn[]): { added: number; replaced: number } {
  let added = 0, replaced = 0;
  for (const r of rows) {
    const key = r.id.toLowerCase();
    if (STYLES.some((x) => x.id.toLowerCase() === key)) replaced++; else added++;
    custom = custom.filter((c) => c.id.toLowerCase() !== key);
    custom.push({ ...r, custom: true });
    rebuild();
  }
  persist();
  return { added, replaced };
}

/** Supprime un style personnalisé (le style de départ de même numéro, s’il existe, réapparaît). */
export function removeStyle(id: string): void {
  custom = custom.filter((c) => c.id !== id);
  rebuild();
  persist();
}
