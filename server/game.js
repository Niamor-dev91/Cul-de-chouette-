'use strict';

/* Logique pure du jeu (sans I/O) — testable unitairement. */

const DEFAULT_SETTINGS = {
  buzzerWindowSec: 5, // fenêtre d'activation des buzzers après validation du MJ
  bevuePoints: -5, // buzzer pressé hors fenêtre ou mauvais buzzer
  suitePenalty: -10, // Suite : dernier buzzé (ou non-buzzer) quand tout le monde a buzzé
  goal: 343,
};

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sans I/L/O/0/1

function makeCode() {
  let code = '';
  for (let i = 0; i < 4; i++) code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return code;
}

function detectCombo(d1, d2, d3) {
  const d = [d1, d2, d3].sort((a, b) => a - b);
  const [a, b, c] = d;

  if (a === b && b === c) {
    return { type: 'cdc', label: `Cul de chouette de ${a} !`, points: 40 + 10 * a };
  }
  let pair = null,
    third = null;
  if (a === b) {
    pair = a;
    third = c;
  } else if (b === c) {
    pair = b;
    third = a;
  }

  if (pair !== null && third === 2 * pair) {
    return { type: 'chouetteVelue', pair, label: `Chouette velue de ${third}`, points: 2 * third * third };
  }
  if (pair !== null) {
    return { type: 'chouette', pair, label: `Chouette de ${pair}`, points: pair * pair };
  }
  if (a + b === c) {
    return { type: 'velute', label: `Velute de ${c}`, points: 2 * c * c };
  }
  if (b === a + 1 && c === a + 2) {
    return { type: 'suite', label: 'Suite', points: 0 };
  }
  return { type: 'neant', label: 'Néant', points: 0 };
}

function createParty(hostId, hostName, settings) {
  return {
    code: makeCode(),
    createdAt: Date.now(),
    players: [{ id: hostId, name: hostName || 'Maître du jeu', score: 0, connected: true, isHost: true }],
    state: 'lobby', // lobby | playing | finished
    winnerId: null,
    current: null, // lancer en cours
    history: [], // lancers résolus
    log: [],
    settings: Object.assign({}, DEFAULT_SETTINGS, settings || {}),
  };
}

function byId(party, id) {
  return party.players.find((p) => p.id === id) || null;
}

function addPlayer(party, id, name) {
  const existing = party.players.find((p) => p.name.toLowerCase() === String(name).toLowerCase());
  if (existing) {
    existing.id = id;
    existing.connected = true;
    return existing;
  }
  const p = { id, name: String(name).slice(0, 24) || 'Joueur', score: 0, connected: true, isHost: false };
  party.players.push(p);
  return p;
}

function log(party, msg) {
  party.log.push({ at: Date.now(), msg });
  if (party.log.length > 200) party.log.shift();
}

function clampDice(dice) {
  if (!Array.isArray(dice) || dice.length !== 3) return null;
  const d = dice.map((v) => parseInt(v, 10));
  if (d.some((v) => isNaN(v) || v < 1 || v > 6)) return null;
  return d;
}

function submitThrow(party, rollerId, dice) {
  if (party.state !== 'playing' || party.current) return { ok: false, reason: 'not-possible' };
  const d = clampDice(dice);
  if (!d) return { ok: false, reason: 'bad-dice' };
  if (!byId(party, rollerId)) return { ok: false, reason: 'bad-roller' };
  party.current = {
    rollerId,
    dice: d,
    combo: detectCombo(d[0], d[1], d[2]),
    phase: 'pending', // pending | buzzer | done
    buzzerType: null,
    openedAt: null,
    buzzes: [],
    faulted: [],
  };
  log(
    party,
    `Lancer de ${byId(party, rollerId).name} : ${d.join('-')} (${party.current.combo.label}) — en attente de validation`,
  );
  return { ok: true };
}

function validateThrow(party) {
  const c = party.current;
  if (!c || c.phase !== 'pending') return { ok: false };
  if (c.combo.type === 'chouetteVelue' || c.combo.type === 'suite') {
    c.phase = 'buzzer';
    c.buzzerType = c.combo.type === 'chouetteVelue' ? 'caillou' : 'grelotte';
    c.openedAt = Date.now();
    log(
      party,
      c.buzzerType === 'caillou'
        ? 'Buzzer « PAS MOU LE CAILLOU ! » ouvert 5 s — 1er buzzé prend la velute'
        : 'Buzzer « GRELOTTE ÇA PICOTE ! » ouvert 5 s — les retardataires prennent −10',
    );
  } else {
    const roller = byId(party, c.rollerId);
    roller.score += c.combo.points;
    log(party, `${roller.name} marque ${c.combo.points} pts (${c.combo.label}) → ${roller.score} pts`);
    finishCurrent(party);
  }
  checkWinner(party);
  return { ok: true };
}

function buzz(party, playerId, buzzerType) {
  const c = party.current;
  const p = byId(party, playerId);
  if (!p) return { ok: false, reason: 'bad-player' };
  if (!c || c.phase !== 'buzzer' || c.buzzerType !== buzzerType) {
    if (c && c.phase === 'buzzer' && !c.faulted.includes(playerId)) {
      c.faulted.push(playerId);
      p.score += party.settings.bevuePoints;
      log(party, `Bévue de ${p.name} (mauvais buzzer) : ${party.settings.bevuePoints} pts → ${p.score} pts`);
    } else if (!c || c.phase !== 'buzzer') {
      p.score += party.settings.bevuePoints;
      log(party, `Bévue de ${p.name} (buzzer fermé) : ${party.settings.bevuePoints} pts → ${p.score} pts`);
    }
    return { ok: false, reason: 'bevuer' };
  }
  if (c.buzzes.some((b) => b.playerId === playerId)) return { ok: true, already: true };
  c.buzzes.push({ playerId, at: Date.now() });
  log(party, `${p.name} a buzzé ! (${buzzerType})`);
  if (c.buzzerType === 'caillou') finalizeCaillou(party); // le 1er buzzé gagne immédiatement
  return { ok: true };
}

function finalizeCaillou(party) {
  const c = party.current;
  if (!c || c.phase !== 'buzzer' || c.buzzerType !== 'caillou') return;
  const roller = byId(party, c.rollerId);
  roller.score += c.combo.pair * c.combo.pair; // le lanceur marque sa chouette
  const first = c.buzzes.slice().sort((a, b) => a.at - b.at)[0];
  if (first) {
    const winner = byId(party, first.playerId);
    if (winner && winner.id !== roller.id) {
      winner.score += c.combo.points; // la velute pour le 1er criard
      log(
        party,
        `Chouette velue : ${roller.name} +${c.combo.pair * c.combo.pair} (chouette), ${winner.name} +${c.combo.points} (velue, 1er buzzé)`,
      );
    } else {
      roller.score += c.combo.points;
      log(
        party,
        `Chouette velue : ${roller.name} +${c.combo.pair * c.combo.pair + c.combo.points} (chouette + velue, lui-même 1er)`,
      );
    }
  } else {
    log(
      party,
      `Chouette velue : personne n'a buzzé, ${roller.name} garde seulement sa chouette +${c.combo.pair * c.combo.pair}`,
    );
  }
  finishCurrent(party);
  checkWinner(party);
}

function finalizeGrelotte(party) {
  const c = party.current;
  if (!c || c.phase !== 'buzzer' || c.buzzerType !== 'grelotte') return;
  const buzzed = new Set(c.buzzes.map((b) => b.playerId));
  const penalty = party.settings.suitePenalty;
  if (buzzed.size === party.players.length) {
    const last = c.buzzes.slice().sort((a, b) => b.at - a.at)[0];
    const p = byId(party, last.playerId);
    p.score += penalty;
    log(party, `Suite : tout le monde a buzzé, le dernier (${p.name}) prend ${penalty} pts → ${p.score} pts`);
  } else {
    party.players.forEach((p) => {
      if (!buzzed.has(p.id)) {
        p.score += penalty;
        log(party, `Suite : ${p.name} n'a pas buzzé, ${penalty} pts → ${p.score} pts`);
      }
    });
  }
  finishCurrent(party);
  checkWinner(party);
}

function tick(party, now) {
  const c = party.current;
  if (!c || c.phase !== 'buzzer') return false;
  const elapsed = (now - c.openedAt) / 1000;
  if (elapsed < party.settings.buzzerWindowSec) return false;
  if (c.buzzerType === 'caillou') finalizeCaillou(party);
  else finalizeGrelotte(party);
  return true;
}

function finishCurrent(party) {
  if (party.current) {
    party.history.push({
      dice: party.current.dice,
      combo: party.current.combo,
      rollerId: party.current.rollerId,
      buzzes: party.current.buzzes,
      at: Date.now(),
    });
    if (party.history.length > 100) party.history.shift();
    party.current = null;
  }
}

function checkWinner(party) {
  if (party.state === 'finished') return;
  const w = party.players.find((p) => p.score >= party.settings.goal);
  if (w) {
    party.state = 'finished';
    party.winnerId = w.id;
    log(party, `🏆 ${w.name} atteint ${party.settings.goal} points : victoire !`);
  }
}

function editScore(party, playerId, score) {
  const p = byId(party, playerId);
  if (!p) return false;
  const v = parseInt(score, 10);
  if (isNaN(v)) return false;
  p.score = v;
  log(party, `Score de ${p.name} édité à ${v} pts`);
  checkWinner(party);
  return true;
}

function resetParty(party) {
  party.players.forEach((p) => {
    p.score = 0;
  });
  party.current = null;
  party.history = [];
  party.state = 'playing';
  party.winnerId = null;
  log(party, 'Nouvelle partie lancée, scores remis à zéro');
}

module.exports = {
  DEFAULT_SETTINGS,
  detectCombo,
  createParty,
  addPlayer,
  submitThrow,
  validateThrow,
  buzz,
  tick,
  editScore,
  resetParty,
  byId,
  log,
};
