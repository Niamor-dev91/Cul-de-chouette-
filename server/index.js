'use strict';

/* Serveur V2 : Express (static) + WebSocket (temps réel) + parties en mémoire. */

const path = require('path');
const fs = require('fs');
const http = require('http');
const crypto = require('crypto');
const express = require('express');
const { WebSocketServer } = require('ws');
const game = require('./game');

const PORT = parseInt(process.env.PORT || '8080', 10);
const SETTINGS = {
  buzzerWindowSec: parseInt(process.env.BUZZER_WINDOW_SEC || '5', 10),
  bevuePoints: parseInt(process.env.BEVUE_POINTS || '-5', 10),
  suitePenalty: parseInt(process.env.SUITE_PENALTY || '-10', 10),
  goal: parseInt(process.env.GOAL || '343', 10),
};
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const SNAPSHOT_FILE = path.join(DATA_DIR, 'parties.json');

const app = express();
app.use(express.json());
app.get('/healthz', (req, res) => res.json({ ok: true, parties: parties.size }));
app.use(express.static(path.join(__dirname, '..', 'public')));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

const parties = new Map(); // code -> party
const sockets = new Map(); // playerId -> ws

function uid() {
  return crypto.randomUUID();
}

function loadSnapshot() {
  try {
    const raw = fs.readFileSync(SNAPSHOT_FILE, 'utf8');
    const data = JSON.parse(raw);
    Object.entries(data.parties || {}).forEach(([code, p]) => parties.set(code, p));
    console.log(`[snapshot] ${parties.size} partie(s) restaurée(s)`);
  } catch {
    /* pas de snapshot */
  }
}

let snapshotTimer = null;
function saveSnapshot() {
  clearTimeout(snapshotTimer);
  snapshotTimer = setTimeout(() => {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const data = { parties: Object.fromEntries(parties) };
      fs.writeFileSync(SNAPSHOT_FILE, JSON.stringify(data));
    } catch {
      console.error('[snapshot] échec');
    }
  }, 500);
}

function broadcast(party) {
  party.players.forEach((p) => {
    const ws = sockets.get(p.id);
    if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'state', youId: p.id, party: publicParty(party) }));
  });
}

function publicParty(party) {
  return party; // pas de secret côté client dans ce jeu entre amis
}

function send(ws, msg) {
  if (ws.readyState === 1) ws.send(JSON.stringify(msg));
}

function handleMessage(ws, raw) {
  let msg;
  try {
    msg = JSON.parse(raw);
  } catch {
    return;
  }
  const playerId = ws.playerId;
  const party = ws.code ? parties.get(ws.code) : null;

  switch (msg.type) {
    case 'create': {
      const id = uid();
      const p = game.createParty(id, msg.name, SETTINGS);
      parties.set(p.code, p);
      ws.playerId = id;
      ws.code = p.code;
      sockets.set(id, ws);
      game.log(p, `${game.byId(p, id).name} a créé la partie ${p.code}`);
      send(ws, { type: 'joined', youId: id, code: p.code, party: publicParty(p) });
      broadcast(p);
      saveSnapshot();
      break;
    }
    case 'join': {
      const code = String(msg.code || '')
        .toUpperCase()
        .trim();
      const p = parties.get(code);
      if (!p) return send(ws, { type: 'error', message: 'Code de partie introuvable.' });
      const id = uid();
      const player = game.addPlayer(p, id, msg.name);
      ws.playerId = id;
      ws.code = code;
      sockets.set(id, ws);
      game.log(p, `${player.name} a rejoint la partie`);
      send(ws, { type: 'joined', youId: id, code, party: publicParty(p) });
      broadcast(p);
      saveSnapshot();
      break;
    }
    case 'start': {
      if (!party || playerId !== party.players.find((p) => p.isHost)?.id) return;
      party.state = 'playing';
      game.log(party, 'La partie commence ! Objectif : ' + party.settings.goal + ' points');
      broadcast(party);
      saveSnapshot();
      break;
    }
    case 'throw:submit': {
      if (!party) return;
      const rollerId = msg.rollerId || playerId;
      const res = game.submitThrow(party, rollerId, msg.dice);
      if (!res.ok) return send(ws, { type: 'error', message: 'Lancer invalide.' });
      broadcast(party);
      saveSnapshot();
      break;
    }
    case 'throw:validate': {
      if (!party || playerId !== party.players.find((p) => p.isHost)?.id) return;
      game.validateThrow(party);
      broadcast(party);
      saveSnapshot();
      break;
    }
    case 'buzz': {
      if (!party) return;
      game.buzz(party, playerId, msg.buzzer === 'grelotte' ? 'grelotte' : 'caillou');
      broadcast(party);
      saveSnapshot();
      break;
    }
    case 'score:edit': {
      if (!party || playerId !== party.players.find((p) => p.isHost)?.id) return;
      if (game.editScore(party, msg.playerId, msg.score)) {
        broadcast(party);
        saveSnapshot();
      }
      break;
    }
    case 'reset': {
      if (!party || playerId !== party.players.find((p) => p.isHost)?.id) return;
      game.resetParty(party);
      broadcast(party);
      saveSnapshot();
      break;
    }
    default:
      break;
  }
}

wss.on('connection', (ws) => {
  ws.on('message', (raw) => {
    try {
      handleMessage(ws, raw);
    } catch (err) {
      console.error('[ws]', err);
    }
  });
  ws.on('close', () => {
    const id = ws.playerId;
    if (id && sockets.get(id) === ws) {
      sockets.delete(id);
      const party = ws.code ? parties.get(ws.code) : null;
      if (party) {
        const p = game.byId(party, id);
        if (p) {
          p.connected = false;
          game.log(party, `${p.name} s'est déconnecté`);
          broadcast(party);
          saveSnapshot();
        }
      }
    }
  });
});

// Boucle de tick : ferme les fenêtres de buzzer expirées.
setInterval(() => {
  let changed = false;
  parties.forEach((party) => {
    if (party.state === 'playing' && game.tick(party, Date.now())) {
      broadcast(party);
      changed = true;
    }
  });
  if (changed) saveSnapshot();
  // Nettoyage des parties inactives (> 6 h sans activité)
  const SIX_H = 6 * 3600 * 1000;
  parties.forEach((p, code) => {
    const last = p.log.length ? p.log[p.log.length - 1].at : p.createdAt;
    if (Date.now() - last > SIX_H) parties.delete(code);
  });
}, 200);

loadSnapshot();
server.listen(PORT, () => {
  console.log(`Cul de chouette V2 — http://localhost:${PORT} (ws: /ws)`);
});
