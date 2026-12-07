import { srmColor } from './beerColor';

/** Choppe de bière dont le liquide a la couleur estimée de la recette (SRM), sous une mousse claire. */
export default function BeerMug({ srm, ebc, size = 58 }: { srm: number; ebc: number; size?: number }) {
  const beer = srmColor(srm);
  const foam = '#fbf6ea';
  const label = `Couleur estimée : ${Math.round(ebc)} EBC`;
  return (
    <svg className="beermug" viewBox="0 0 80 84" width={size} height={Math.round((size * 84) / 80)} role="img" aria-label={label}>
      <title>{label}</title>
      <path d="M60 28h7a9 9 0 0 1 9 9v18a9 9 0 0 1-9 9h-7" fill="none" stroke="var(--muted)" strokeWidth="5" strokeLinecap="round" />
      <rect x="8" y="14" width="54" height="66" rx="7" fill="var(--card)" />
      <rect x="12" y="26" width="46" height="50" rx="4" fill={beer} />
      <rect x="17" y="32" width="5" height="38" rx="2.5" fill="#fff" opacity=".28" />
      <rect x="12" y="20" width="46" height="12" fill={foam} />
      <circle cx="20" cy="21" r="9" fill={foam} />
      <circle cx="33" cy="16" r="11" fill={foam} />
      <circle cx="47" cy="19" r="10" fill={foam} />
      <circle cx="56" cy="23" r="6" fill={foam} />
      <rect x="8" y="14" width="54" height="66" rx="7" fill="none" stroke="var(--muted)" strokeWidth="3" />
    </svg>
  );
}
