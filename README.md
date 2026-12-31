# Cul de chouette

> Site non officiel créé par des fans — non affilié à Kaamelott ni à CALT (© Alexandre Astier / CALT).

Jeu de dés de _Kaamelott_ — deux versions :

- **V1 (statique)** — branche [`v1-statique`](https://github.com/Niamor-dev91/Cul-de-chouette-/tree/v1-statique), tag `v1.0.0`, servie par GitHub Pages : https://niamor-dev91.github.io/Cul-de-chouette-/ — feuille de scores solo (jusqu'à 12 joueurs, `localStorage`) + feuille A4 imprimable dans `feuille-a4/`.
- **V2 (multijoueur temps réel)** — branche `main` : serveur Node.js + WebSocket, déployé sur VPS (OVHcloud, HTTPS Let's Encrypt). Voir [CONTEXT.md](CONTEXT.md) pour l'architecture et les conventions.

## V2 — démarrer en local

```bash
npm install
npm run dev     # http://localhost:8080
npm test        # tests unitaires de la logique de jeu
npm run lint    # ESLint
```

## V2 — règles multijoueur

- Le **maître du jeu** crée la partie (code à 4 lettres) et valide chaque lancer de dés (saisie manuelle ou lancer aléatoire proposé depuis un téléphone).
- Chouette velue → buzzer « **Pas mou le caillou !** » ouvert 5 s : le 1er buzzé prend la velute, le lanceur garde sa chouette.
- Suite → buzzer « **Grelotte ça picote !** » ouvert 5 s : les non-buzzés prennent −10 ; si tous ont buzzé, le dernier prend −10.
- Buzzer pressé hors fenêtre ou mauvais buzzer = **bévue −5**.
- Objectif : **343 points**. Scores visibles en live par tous les joueurs ; le MJ peut éditer les scores.

## Déploiement V2 (VPS)

```bash
docker-compose up -d --build   # derrière nginx + certbot (voir CONTEXT.md)
```
