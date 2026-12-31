# Le Cul de Chouette — Feuille de scores

Page GitHub Pages pour saisir les scores du **cul de chouette**, jeu de dés à 3 dés (objectif 343 points) popularisé par la série *Kaamelott*.

> Site non officiel créé par des fans — non affilié à Kaamelott ni à CALT (© Alexandre Astier / CALT).

## Fonctionnalités

- Jusqu'à **12 joueurs**, noms personnalisables.
- Tableau de scores par tour, modifiable à la main ou via le **lancer de dés** (détection automatique de la combinaison : Cul de chouette, Chouette, Chouette velue, Velute, Suite, Néant).
- Objectif **343 points** mis en évidence, bannière de victoire.
- **Règles du jeu** intégrées (combinaisons, points, Sirotage, Civet, Grelottine).
- Scores enregistrés localement dans le navigateur (localStorage).

## Utilisation

Ouvrir `index.html` dans un navigateur, ou visiter la GitHub Page du dépôt.

## Règles (résumé)

3 dés, objectif 343 points. À son tour, le joueur lance deux dés (les chouettes) puis le troisième (le cul) :

| Combinaison | Exemple | Points |
|---|---|---|
| Cul de chouette (3 dés identiques) | trois 6 | 40 + 10 × valeur (50 à 100) |
| Chouette velue (chouette + velute) | 3-3-6 | 2 × cul² — « Pas mou, le caillou ! » |
| Chouette (paire) | 5-5-2 | carré de la chouette (1 à 36) |
| Velute (a + b = c) | 2-3-5 | double du carré du cul (8 à 72) |
| Suite (3 dés qui se suivent) | 2-3-4 | −10 pour le dernier à crier « Grelotte ça picote ! » |
| Néant | 3-4-6 | 0 point, gagne une Grelottine |
