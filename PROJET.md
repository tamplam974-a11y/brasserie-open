# PROJET : brasserie-open

Outils et application de gestion de brassage amateur. Gratuit, open source (MIT), en français d'abord.

## Décisions
- Licence MIT, projet gratuit pour la communauté.
- Stack prévue : TypeScript, Next.js (PWA hors-ligne), Supabase, Tailwind.
- Compte facultatif : tout doit fonctionner en local sans inscription.
- Unités : métrique par défaut, US en option.
- Aucune copie de code ou de base de données d'autres logiciels.

## Feuille de route
| Semaine | Livrable | État |
|---|---|---|
| 1 | Moteur de calcul testé | fait (v0.1) |
| 2 | Boîte à outils en ligne | v0.2 : réfractomètre, dilution, volume, amertume. Reste : eau, sucre de refermentation |
| 3-4 | Éditeur de recettes, équipements, ingrédients, diagramme multi-houblons | à faire |
| 5 | Mode jour de brassage | à faire |
| 6 | Journal de fermentation | à faire |
| 7 | Stocks et coûts | à faire |
| 8 | Hors-ligne, import/export BeerXML, tests finaux | à faire |

## Recadrage (v0.3)
Objectif principal : **calculateur de recettes** (malts, houblons, levures, styles BJCP, bilan comparé au style). Les outils (réfractomètre, dilution…) passent au second plan. Inspiration fonctionnelle : OpenMaltForge. Conception, code et données originaux, sans copie.

## v0.4
Thème gris clair, bilan à droite et sticky (mise à jour en direct), houblons : FWH et hopstand avec température (équivalent minutes par Arrhenius, à valider).

## v0.5
Thème sombre (gris foncé) avec bouton de bascule, choix mémorisé dans le navigateur. Défaut : thème clair.

## v0.6
Bouton Mémoriser (recette conservée dans le navigateur, rechargée à l’ouverture), en-têtes de colonnes des houblons et IBU par ligne (hopIbu dans calcRecipe).

## v0.7
Houblons : tableau resserré (plus de défilement horizontal sur ordinateur), température modifiable pour toutes les additions sauf le dry hop (100 °C par défaut en ébullition ; plus bas, l’utilisation diminue selon Arrhenius).

## v0.8
Température réservée au hopstand (ébullition, FWH et dry hop sans champ modifiable). FWH : +10 % d’IBU par rapport à la même durée d’ébullition (FWH_FACTOR). Malts : colonne de pourcentage.

## v0.9
Page de recette compactée : style, volume, rendement et levure sur une ligne, boutons d’ajout sur la ligne des titres, espacements réduits. Le bilan garde sa hauteur.

## v0.10
Module Levure restauré. Bilan : curseurs Densité initiale (met à l’échelle tous les malts) et Amertume (met à l’échelle les houblons amérisants, pas le dry hop), au pointeur et au clavier.

## v0.11
Boutons + et − sur les poids (malts 0,1 kg, houblons 5 g, aussi flèches haut/bas). Export et import de la recette en fichier JSON (la recette mémorisée vit dans le navigateur, adresse localhost:5173).

## v0.12
Bibliothèque de recettes nommées (liste, nouvelle, supprimer, indicateur « non mémorisé »), export et import de fiches HTML (données embarquées), module Empâtage et volumes d’eau (paliers, eau d’empâtage, température, rinçage, volume pré-ébullition). Les anciennes recettes uniques sont migrées. Styles BJCP : liste complète à faire (voir ci-dessous).

## À décider : styles BJCP
Les lignes directrices BJCP sont protégées. Ajouter les styles un par un à partir de la source officielle, ou prévoir un import de styles personnalisés.

## v0.13
Styles ajoutés : American Wheat Beer, Lichtenhainer, Berliner Weisse, Oud Bruin, Lambic, Imperial Stout, American Barleywine. Identifiants corrigés (Weissbier 10A, English Barleywine 17D) avec conversion des anciennes recettes. Plages à vérifier sur bjcp.org.

## Moteur de calcul (src/engine)
- gravity.ts : alcool, atténuation, Plato/Brix/SG, correction de température, réfractomètre, dilution, recalibrage de volume
- bitterness.ts : IBU Tinseth, contributions par houblon
- recipe.ts : DI, DF, alcool, IBU, couleur d’une recette
- data/ : malts, houblons, levures, styles (valeurs typiques génériques, à vérifier)
- color.ts : couleur Morey (SRM, EBC)

## À valider avant publication
- Formule réfractomètre en fermentation : comparer avec au moins un calculateur de référence et des mesures réelles.
- Correction de température : comparer avec une table de référence du fabricant du densimètre.
- IBU : la formule ne distingue pas encore houblon en cônes et en pellets, ni le whirlpool.

## À faire ensuite
- Outils d'eau (sels, pH de mash), sucre de refermentation, calcul de la pression en keg.
- Plus de tests avec des recettes de référence réelles.

## Commandes
- `npm install` : installer les dépendances
- `npm test` : lancer les tests
- `npm run typecheck` : vérifier les types

## v0.14
Onglet Ingrédients (3 modules : malts, houblons, levures) avec ajout et suppression d’ingrédients personnalisés ; catalogues de départ Best Malz, Dingemans, Lallemand, Wyeast, White Labs, Kveik (valeurs indicatives à vérifier). Export et import BeerXML (ingrédients inconnus créés à l’import ; température du hopstand conservée via X_TEMP). Les vues restent montées : plus de perte des modifications au changement d’onglet.

## v0.15
Port fixe 5174 (strictPort) : les recettes mémorisées dépendent de l’adresse du navigateur. Adresse affichée en bas de page. 37 houblons américains et néo-zélandais ajoutés (valeurs indicatives). Jauges du bilan : vert dans la plage du style, puis dégradé jaune, rouge selon l’écart (gauge.ts).

## v0.16
Import de catalogues CSV (malts, houblons, levures) : séparateur ; , ou tabulation, virgule décimale, fourchettes (75-80) ramenées à la moyenne, en-têtes reconnus en français ou en anglais, modèles téléchargeables. Une marque importée qui correspond à un catalogue indicatif (Best Malz, Dingemans, Lallemand, Wyeast, White Labs, Kveik) le remplace. Jauges : barre dégradée rouge, jaune, vert, jaune, rouge.

## v0.17
Bouton Redimensionner (volume, malts et houblons multipliés dans la même proportion ; pertes et évaporation inchangées), bouton Notes (avant, pendant, après le brassage ; mémorisées avec la recette, présentes dans la fiche HTML et le champ NOTES du BeerXML), diagramme radar de l’association des arômes de houblon sous le bilan (aroma.ts : familles d’arômes pondérées par grammes et usage). Menu Fichiers regroupant exports et imports.

## v0.18
Diagrammes en couleur (houblons) et nouveau diagramme de la levure (profil estimé à partir du nom et du type : yeastProfile.ts). Onglet Amertume retiré ; nouvel onglet Taux d’alcool (DI, DF, sucre de ressucrage : formule simple, formule précise de Hall, alcool apporté par le sucre à 95 % du rendement théorique).

## v0.19
Diagrammes houblon et levure plus grands et plus proches de leur titre ; zone principale élargie (1280 px) ; EBC de chaque malt dans la recette ; bouton Retour (historique de 50 étapes, modifications rapprochées regroupées) ; bouton Enregistrer sous (clone de la recette, l’original reste tel que mémorisé).

## v0.20
Onglet Mes recettes (cartes et liste, recherche, tri, couleur de la bière, bouton Ouvrir) et onglet Houblons (comparaison de jusqu’à 5 houblons sur un même diagramme avec leur association, et tableau de tous les houblons). aroma.ts : hopProfile et combineProfiles ; beerColor.ts : couleur selon le SRM.

## v0.21
Recette : EBC des malts affiché dans une case grise (comme les champs) ; colonne % alpha-acides placée à gauche de la colonne grammes dans les houblons.

## v0.22
Recette : indicateurs DI, IBU et EBC entre le titre Malts et le bouton + Malt, colorés selon l’écart au style (mêmes teintes que le bilan).

## v0.23
Indicateurs DI, DF, IBU, EBC, ABV en gros, chacun dans une case grise. Liste des recettes au nom fixe « Liste » (la case voisine porte le nom de la recette en cours). Appel rapide (recherche au clavier) pour malts, houblons et levure. Croix de suppression dans Mes recettes (via la recette en cours de l’éditeur, avec confirmation).

## v0.24
Mes recettes : bouton Supprimer visible dans les cartes. Recette : EBC modifiable pour chaque malt (propre à la recette, pris en compte dans le calcul, le BeerXML et le redimensionnement). Onglet Styles (liste, ajout, import CSV, remplacement par numéro ; styles personnalisés mémorisés). Onglet Fiche de brassage (imprimable, tirée de la recette en cours : ingrédients, eau, empâtage, chronologie des houblons, cases de mesures, notes).

## v0.25
Barre de la recette sur deux lignes (nom plus large). Onglet Carbonatation (style, volume, température de fermentation, sucre, volumes de CO2 visés ; pression en fût ; carbonation.ts). Onglet Densimètre : import CSV de relevés iSpindel, Tilt, RAPT et autres, chargement par adresse, saisie manuelle, analyse (alcool, atténuation, vitesse, stabilité) et courbe (hydrometer.ts). La réception directe d’un webhook demandera un petit relais en ligne.

## v0.26
Partage : `npm run partage` (site construit servi sur le port 5174, mêmes recettes mémorisées que `npm run dev`), `npm run reseau` (même chose, visible sur le Wi-Fi), tunnel cloudflared pour une adresse publique temporaire, workflow GitHub Pages prêt dans docs/. Guide complet : PARTAGE.md. Les données restent dans le navigateur de chaque visiteur.

## v0.27
Fiche de brassage compactée pour tenir sur une page A4. Houblons et liste des recettes : lignes serrées, sans séparateurs. Mes recettes : ordre manuel (glisser-déposer et flèches, cartes et liste), appliqué par l’éditeur. Réfractomètre : densité initiale en SG, Brix lu. Dilution et concentration : ajout de sucre pour monter la densité (volume ajouté pris en compte). Nom de la recette en gros et en gras. PARTAGE.md : sécurité du dépôt.

## v0.28
Réfractomètre : retrouver la densité initiale à partir de la densité lue au densimètre et du °Brix lu au réfractomètre (inversion de la formule cubique par dichotomie, originalGravityFromReadings).

## v0.29
Onglet Dilution et concentration : deux sections indépendantes, Dilution (volume, densité actuelle, densité souhaitée, recalibrage du volume) puis Concentration (volume, densité actuelle, densité souhaitée ; par évaporation et par ajout de sucre).

## v0.30
Export CSV des malts, houblons, levures et styles personnalisés (mêmes colonnes que l’import). Onglet Sauvegarde : export et import de toutes les données (recettes, ingrédients, styles, relevés), en fusion ou en remplacement. Fiche HTML d’une recette portable : les ingrédients et le style personnalisés qu’elle utilise y sont embarqués et recréés à l’import.

## v0.31
Mes recettes : menu Fichiers pour exporter et importer toute la bibliothèque en BeerXML (plusieurs recettes dans un fichier) et en CSV (une ligne par malt, houblon ou palier). Date de la dernière sauvegarde rappelée en bas de page et dans l’onglet Sauvegarde. README.md pour le dépôt, PARTAGE.md complété (partager le code, panne du PC).

## v0.32
Mes recettes : recherche par numéro de recette (le nombre au début du nom, par préfixe) et tri par numéro croissant ou décroissant (recipeNumber). Écarts d’IBU entre logiciels : à analyser avec les captures de l’utilisateur (forme du houblon, densité d’ébullition, volume, hopstand, formule).

## v0.33
Numéro de version affiché en bas de page (injecté par Vite depuis package.json). PARTAGE.md : dépannage « la version locale n’est pas à jour ».

## v0.34
Application installable (PWA) : manifeste, icônes (192, 512, adaptable, Apple), service worker (réseau d’abord pour les pages, mémoire d’abord pour /assets/), bouton Installer. Enregistré seulement hors localhost. Test de cohérence du manifeste et des icônes.

## v0.35
Le tri choisi dans Mes recettes (ordre manuel, nom, numéro, alcool…) est mémorisé et appliqué aussi à la liste déroulante « Liste » de la recette (recipeSort.ts). 15 styles ajoutés : American Amber, Belgian Dubbel, Tripel, Dark Strong, Blond, Irish Red, Foreign Extra Stout, British Brown, Wee Heavy, Rauchbier, Flanders Red, Belgian IPA, Black IPA, Rye IPA, Braggot (indicatif). L’ancien alias 15A vers Weissbier est supprimé : 15A est maintenant Irish Red Ale.

## v0.36
Houblons : usage « Mash hopping » (houblon ajouté à l’empâtage). Amertume = 20 % de celle du même houblon bouilli aussi longtemps (MASH_FACTOR, réglage par défaut de BeerSmith), arôme à 20 % du poids ; présent dans la fiche de brassage (« Dans l’empâtage »), le BeerXML (USE Mash) et le CSV. Comparaison des IBU avec BeerSmith, Brewfather et Little Bock : Brasserie Open est à 1-2 % de BeerSmith à alpha égal.

## v0.37
Onglet « Recette » renommé « Accueil ». Appel rapide des ingrédients (malts, houblons, levure) : liste complète défilante, flèche indiquant que le champ est cherchable ; test automatique du clavier et du clic pour les trois (picker.test.tsx).

## v0.38
Réglages de calibrage de l’amertume (onglet Réglages) : bonus granulés, bonus du premier moût, densité utilisée dans Tinseth (initiale, moyenne, avant ébullition), avec réglages « BeerSmith », « Little Bock (approx.) » et « Brewfather (approx.) » ajustés sur une recette comparée. Onglet Stock : lots de malts (kg) et de houblons (g) avec EBC ou AA, date d’achat, quantité initiale, retrait, solde ; retrait automatique de la recette en cours (premier entré, premier sorti). Stock et réglages inclus dans la sauvegarde.

## v0.39
Stock simplifié : une colonne Quantité (la quantité en stock, modifiable), un champ Retrait avec bouton Retirer (ou Entrée) qui soustrait de la quantité, bouton ↶ pour annuler le dernier retrait, historique conservé par ligne, case « Masquer les lots épuisés ». Colonne Solde supprimée. Les anciens lots sont convertis (quantité = initiale moins retrait).

## v0.40
Stock : un nom tapé à la main (hors catalogue) est conservé ; le retrait de la recette retrouve aussi ces lignes par leur nom. Nouvelle recette vierge : une seule ligne vide de malt, de houblon et de levure (sans levure : atténuation de 75 % supposée) ; « + Malt » et « + Houblon » ajoutent aussi des lignes vides. Densité pré-ébullition sous le volume pré-ébullition (module, fiche de brassage, fiche HTML).

## v0.41
Appel rapide pour « Liste » (recherche d’une recette par son nom ou son numéro, la case affiche toujours « Liste ») et pour « Style » (par numéro ou par nom) dans l’éditeur de recette.

## v0.42
Malts : le potentiel (1,037 pour un malt de base courant) remplace le rendement en extrait dans l’onglet Ingrédients, le CSV (colonne potentiel ; la colonne extrait reste acceptée) et les modèles. Les ingrédients enregistrés se modifient avec le crayon, y compris ceux du catalogue de départ (modification mémorisée, bouton Rétablir), pour les malts, houblons et levures ; modifications incluses dans la sauvegarde.

## v0.43
Appel rapide : plus de limite de 120 éléments dans les listes (recettes, malts, houblons, levures, styles) ; le nombre de résultats est affiché en haut de la liste, qui est plus haute.

## v0.44
Mes recettes : un œil sur chaque recette (cartes et liste) ouvre une fenêtre de résumé (chiffres clés, malts, houblons avec IBU, levure, empâtage et eau, notes), avec Ouvrir la recette ; se ferme par ×, Fermer, Échap ou un clic à côté.

## v0.45
Densimètre : module de correction de la densité lue selon la température de l’échantillon et la température d’étalonnage du densimètre (°C ou °F), avec ajout du relevé corrigé aux relevés.

## v0.46
Recettes ouvertes en onglets dans l’éditeur, comme dans BeerSmith : « Liste », « Nouvelle », « Ouvrir » (Mes recettes) ou une importation ouvrent la recette dans un nouvel onglet sans perdre les modifications non mémorisées des autres (pastille •, détail des chiffres en info-bulle) ; × ferme un onglet (confirmation s’il y a des modifications) ; bouton Comparer : tableau DI, DF, alcool, IBU, EBC des recettes ouvertes. La liste des onglets ouverts est mémorisée dans le navigateur.

## v0.47
Bilan de la recette : une choppe à la couleur estimée de la bière (SRM/EBC), à droite du rapport IBU/DI (BeerMug.tsx).

## v0.48
Onglet « Turbid mash » : calculateur indépendant des recettes pour l’empâtage traditionnel du lambic (turbid.ts) : eau d’empâtage, eaux bouillantes à ajouter à chaque palier, moût trouble prélevé puis remis (température après retour), eau de rinçage, volume après ébullition. Valeurs d’exemple inspirées d’un déroulé publié ; saisies mémorisées dans le navigateur.

## v0.49
Date de brassage (mois/année, « 11/26 ») : champ à droite du nom de la recette, enregistré avec elle, affiché dans Mes recettes (cartes et liste), le résumé, la comparaison des onglets, la fiche de brassage et la fiche HTML ; tri « Date de brassage » ; exportée et relue en BeerXML (DATE) et en CSV (colonne date). Boutons Mémoriser et Enregistrer sous plus étroits. Une nouvelle recette prend le mois en cours.

## v0.50
Bilan comparé : le curseur Amertume (IBU) passe en deuxième position, juste après la densité initiale.

## v0.51
Éditeur de recette : les cases DI et IBU sont cliquables et ouvrent une fenêtre d’ajustement (boutons − et +, Maj pour ×10, flèches du clavier, saisie d’une nouvelle valeur). Mêmes calculs que le glissement des curseurs du bilan : malts ou houblons amérisants mis à l’échelle ; Valider garde, Annuler (ou Échap) rétablit la recette d’avant.

## v0.52
Turbid mash refondu d’après le programme de Cantillon : les volumes sont exprimés par kilo de grain (empâtage épais 0,63 L/kg à 45 °C ; eau bouillante 0,91 L/kg vers 58 °C avec 0,26 L/kg de moût trouble soutiré ; 1,29 L/kg vers 65 °C avec 1,05 L/kg soutirés ; 1,29 L/kg vers 72 °C ; retour du moût trouble vers 75 °C) et l’appli en déduit les litres, y compris les soutirages, pour le grain saisi. Page resserrée en deux colonnes (programme à gauche, résultats à droite). Les saisies de la version précédente (clé turbid) ne sont plus utilisées.

## v0.53
Recette : plusieurs levures (bouton + Levure sous la levure principale ; × pour retirer). Modèle : yeastId (principale) + extraYeasts ; yeastIds(d) les liste. Densité finale : atténuation la plus élevée ; profil de levure : valeur la plus forte de chaque famille ; exportées en BeerXML (plusieurs YEAST), CSV (« A + B »), fiche HTML, fiche de brassage et résumé.

## v0.54
Styles de départ remplacés par la liste fournie (src/data/styles-depart.csv, 93 styles : 1A à 26D, 28D, 29D, X1 à X5). Migration unique des recettes déjà enregistrées : 24C (ancienne Belgian Pale Ale) devient 24B, les IPA spéciales (21B-BE, 21B-BK, 21B-RY) deviennent 21B, la Lichtenhainer (27L) devient 23A ; le Braggot, sans équivalent, retombe sur le style par défaut. Un test vérifie que le catalogue intégré est identique au fichier CSV.

## v0.55
Malts de départ remplacés par la liste fournie (src/data/malts-depart.csv converti en src/data/malts.ts : 250 malts, marques Best Malz, Castle Malting, Dingemans et Personnalisés ; potentiel converti en rendement en extrait, EBC arrondis au dixième). Les anciens identifiants (malts génériques, anciennes listes Best Malz et Dingemans) renvoient au malt qui les remplace (src/data/malts-legacy.ts) : recettes et stocks suivent. Au premier chargement, les malts personnalisés identiques à un malt de départ (même nom et même marque) sont fusionnés avec lui (correspondance mémorisée), les marques remplacées et les modifications de l’ancien catalogue sont ignorées. Import CSV : un extrait à partir de 20 % est accepté (fruits, adjuvants) et la marque Personnalisés ne remplace plus de catalogue. Recette de départ : BEST Pale Ale et BEST Caramel Hell.

## v0.56
Houblons de départ remplacés par la liste fournie (src/data/hops-depart.csv converti en src/data/hops.ts : 264 houblons, 11 pays et Personnalisés ; 174 avec arômes ; 6 lignes à 0 % d’alpha-acides conservées telles quelles). Les anciens identifiants (houblons génériques, anciennes listes américaine et néo-zélandaise) renvoient au houblon qui les remplace (src/data/hops-legacy.ts) : recettes et stocks suivent ; sans équivalent (Liberty, Azacca, Santiam) : houblon du même pays à l’alpha-acide le plus proche, l’alpha-acide de la ligne de recette ne change pas. Au premier chargement, les houblons personnalisés identiques à un houblon de départ sont fusionnés avec lui, comme pour les malts. Arômes : goyave, yuzu, pomelo, myrtille, thé, cannabis, lavande, camomille, gingembre, menthol et réglisse sont reconnus ; « fruité » (générique) ne l’est pas. Recette de départ : Magnum et Citra (États-Unis).

## v0.57
Houblons de départ : le fichier définitif remplace celui de la version 0.56 (226 houblons au lieu de 264 : les 38 lignes de combinaisons, cryo, hopstand et récupérations de « Personnalisés » ne figurent plus dans la liste de départ ; 174 avec arômes ; seul « Houblon suranné » est à 0 % d’alpha-acides). Les 38 houblons retirés sont gardés dans src/data/hops-retires.ts : un utilisateur qui avait déjà installé la version 0.56 (houblons personnalisés fusionnés avec eux) les retrouve comme houblons personnalisés, avec le même identifiant, et ses recettes les gardent.

## v0.58
Levures de départ remplacées par la liste fournie (src/data/yeasts-depart.csv converti en src/data/yeasts.ts : 257 levures, marques Fermentis, Lallemand, Wyeast, White Labs, Mangrove Jack’s, WHC et Personnalisés). L’atténuation devient facultative (173 levures du fichier n’en ont pas) : elle s’affiche « non précisée » et le calcul suppose 75 %, comme sans levure ; l’import CSV accepte une atténuation vide (valeur lue à partir de 10 %). Plages d’atténuation et de température (« 78-82 », « 18-24° ») ramenées à leur milieu et à « 18–24 ». Les anciens identifiants (génériques, Wyeast, White Labs, Lallemand, Kveik) renvoient à la levure qui les remplace (src/data/yeasts-legacy.ts) ; au premier chargement, les levures personnalisées identiques à une levure de départ sont fusionnées avec elle, comme pour les malts et les houblons. Recette de départ : SafAle US-05.

## v0.59
Densimètre : convertisseur densité spécifique ↔ Brix (on tape l’une des valeurs, l’autre se calcule ; moût non fermenté).

## v0.60
Onglet « Double mash » : calculateur indépendant des recettes (doublemash.ts). Le moût du premier empâtage sert de liquide au second ; bilan de sucre avec limite de densité en cuve, rinçage des deux lits réparti au mieux, volumes avant et après ébullition, densité et rendement obtenus, cuve nécessaire ; l’appli cherche la meilleure répartition du grain, la meilleure eau du premier empâtage et la durée d’ébullition nécessaire pour la densité visée. Même mise en page à deux colonnes que le turbid mash.

## v0.61
Adresse du site : le compte GitHub est renommé en « brasseur-amateur » ; le site devient https://brasseur-amateur.github.io/brasserie-open/ et le dépôt https://github.com/brasseur-amateur/brasserie-open. README.md et PARTAGE.md mis à jour. Les données mémorisées dans le navigateur ne suivent pas d’une adresse à l’autre : sauvegarde à exporter avant le renommage et à importer sur la nouvelle adresse.
