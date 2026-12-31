# CONTEXT — Cul de Chouette

## Vue d'ensemble

Deux versions du même jeu de dés (règles Kaamelott, 3 dés, objectif 343 points) :

- **V1 — statique** : branche `v1-statique` (tag `v1.0.0`), servie par GitHub Pages
  (https://niamor-dev91.github.io/Cul-de-chouette-/). Feuille de scores solo en `localStorage`, feuille A4 imprimable. **Ne plus modifier cette branche.**
- **V2 — multijoueur temps réel** : branche `main`, déployée sur un VPS OVHcloud (HTTPS via Let's Encrypt).
  Serveur Node.js + WebSocket, buzzers « Pas mou le caillou ! » et « Grelotte ça picote ! ».

## Stack

- Node.js 20+, Express (statique + healthcheck), `ws` (WebSocket), zéro base de données
  (parties en mémoire + snapshot JSON dans `server/data/`).
- Frontend vanilla (HTML/CSS/JS) servi depuis `public/`, thème parchemin/or « Kaamelott ».

## Arborescence

```
server/
  index.js        serveur HTTP + WebSocket, gestion des parties, snapshots
  game.js         logique pure du jeu (testable sans I/O)
  game.test.js    tests unitaires (node --test)
  data/           snapshots JSON (gitignoré)
public/           frontend (index.html, app.js, style.css)
feuille-a4/       feuille A4 imprimable (commun V1/V2)
docker-compose.yml, Dockerfile   déploiement identique en local et en prod
.env.example      variables d'environnement (ne JAMAIS committer .env)
```

## Règles implémentées (V2)

- Combinaisons : Cul de chouette (40+10×valeur), Chouette (carré), Chouette velue (velute = 2×cul²),
  Velute (2×cul²), Suite, Néant.
- Le **maître du jeu (MJ)** crée la partie (code à 4 caractères), valide chaque lancer de dés
  (saisi à la main ou proposé aléatoirement depuis un téléphone) et peut éditer les scores.
- À la validation d'une **chouette velue** ou d'une **suite**, les buzzers s'ouvrent **5 s** :
  - chouette velue : le **1er buzzé** prend la velute, le lanceur garde sa chouette ;
  - suite : les non-buzzés prennent **−10** ; si tout le monde a buzzé, le **dernier** prend −10 ;
  - buzzer pressé hors fenêtre ou mauvais buzzer = **bévue −5**.

## Conventions de code

- JavaScript strict (`'use strict'`), `const`/`let`, fonctions nommées, noms explicites en anglais
  côté serveur, textes d'UI en français.
- Fonctions pures dans `server/game.js` (aucun accès réseau/DOM) ; I/O uniquement dans `server/index.js`.
- JSDoc succinct sur les fonctions exportées ; pas de commentaires parasites.
- Un test par règle métier dans `server/game.test.js` (`npm test`).
- `npm run lint` (ESLint) et `npm run format` (Prettier) obligatoires avant commit.
- Pas de secrets dans le dépôt : config via variables d'environnement (voir `.env.example`).

## Commandes

```
npm install
npm run dev       # serveur local avec rechargement (node --watch)
npm start         # production
npm test          # tests unitaires
npm run lint      # ESLint
npm run format    # Prettier
```

## Déploiement (VPS OVHcloud)

1. Acheter domaine + VPS SSD chez OVHcloud.
2. `docker-compose up -d --build` derrière nginx (reverse proxy) + certbot (Let's Encrypt).
3. Variables d'environnement injectées via `.env` sur le serveur (voir `.env.example`).
