'use strict';

(function () {
  const els = {
    viewHome: document.getElementById('view-home'),
    viewGame: document.getElementById('view-game'),
    hostName: document.getElementById('host-name'),
    joinCode: document.getElementById('join-code'),
    joinName: document.getElementById('join-name'),
    btnCreate: document.getElementById('btn-create'),
    btnJoin: document.getElementById('btn-join'),
    homeError: document.getElementById('home-error'),
    partyCode: document.getElementById('party-code'),
    btnCopyLink: document.getElementById('btn-copy-link'),
    gameStatus: document.getElementById('game-status'),
    winnerBanner: document.getElementById('winner-banner'),
    scoreBody: document.querySelector('#score-table tbody'),
    currentThrow: document.getElementById('current-throw'),
    throwInfo: document.getElementById('throw-info'),
    buzzerStatus: document.getElementById('buzzer-status'),
    panelMj: document.getElementById('panel-mj'),
    panelPlayer: document.getElementById('panel-player'),
    mjRoller: document.getElementById('mj-roller'),
    mjD1: document.getElementById('mj-d1'),
    mjD2: document.getElementById('mj-d2'),
    mjD3: document.getElementById('mj-d3'),
    btnRandom: document.getElementById('btn-random'),
    btnValidate: document.getElementById('btn-validate'),
    btnStart: document.getElementById('btn-start'),
    btnReset: document.getElementById('btn-reset'),
    buzzCaillou: document.getElementById('buzz-caillou'),
    buzzGrelotte: document.getElementById('buzz-grelotte'),
    buzzFeedback: document.getElementById('buzz-feedback'),
    btnRoll: document.getElementById('btn-roll'),
    log: document.getElementById('log'),
  };

  let ws = null;
  let meId = null;
  let party = null;
  let buzzTimer = null;

  function connect() {
    const proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
    ws = new WebSocket(proto + location.host + '/ws');
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.type === 'joined') {
        meId = msg.youId;
        party = msg.party;
        showGame();
        render();
      } else if (msg.type === 'state') {
        meId = msg.youId || meId;
        party = msg.party;
        if (els.viewGame.hidden) showGame();
        render();
      } else if (msg.type === 'error') {
        showHomeError(msg.message);
      }
    };
    ws.onclose = () => {
      if (party) gameStatus(`Connexion perdue — reconnexion…`);
      setTimeout(connect, 1500);
    };
  }

  function send(msg) {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg));
  }

  function showHomeError(text) {
    els.homeError.textContent = text;
    els.homeError.hidden = false;
  }

  function gameStatus(text) {
    els.gameStatus.textContent = text;
  }

  function showGame() {
    els.viewHome.hidden = true;
    els.viewGame.hidden = false;
  }

  function isHost() {
    return party && party.players.some((p) => p.id === meId && p.isHost);
  }

  function myBuzz(type) {
    return party && party.current && party.current.buzzes.some((b) => b.playerId === meId && b.type === type);
  }

  function render() {
    if (!party) return;
    els.partyCode.textContent = party.code;
    const host = party.players.find((p) => p.isHost);
    gameStatus(
      party.state === 'lobby'
        ? `En attente de joueurs… MJ : ${host ? host.name : ''}`
        : party.state === 'finished'
          ? 'Partie terminée.'
          : `En cours — objectif ${party.settings.goal} pts`,
    );

    els.winnerBanner.hidden = party.state !== 'finished';
    if (party.state === 'finished') {
      const w = party.players.find((p) => p.id === party.winnerId);
      els.winnerBanner.textContent = `🏆 ${w ? w.name : ''} remporte la partie avec ${w ? w.score : ''} points !`;
    }

    renderScores();
    renderCurrent();
    renderPanels();
    renderLog();
  }

  function renderScores() {
    const sorted = party.players.slice().sort((a, b) => b.score - a.score);
    const best = sorted.length ? sorted[0].score : 0;
    els.scoreBody.innerHTML = '';
    sorted.forEach((p) => {
      const tr = document.createElement('tr');
      if (party.state === 'finished' && p.id === party.winnerId) tr.className = 'winner-row';
      else if (p.score === best && best > 0 && party.players.length > 1) tr.classList.add('leader');

      const nameTd = document.createElement('td');
      nameTd.textContent = p.name + (p.isHost ? ' 👑' : '') + (p.id === meId ? ' (vous)' : '');
      if (!p.connected) nameTd.classList.add('offline');
      tr.appendChild(nameTd);

      const scoreTd = document.createElement('td');
      if (isHost() && party.state !== 'finished') {
        const input = document.createElement('input');
        input.type = 'number';
        input.value = p.score;
        input.addEventListener('change', () => send({ type: 'score:edit', playerId: p.id, score: input.value }));
        scoreTd.appendChild(input);
      } else {
        scoreTd.textContent = p.score;
      }
      tr.appendChild(scoreTd);

      const etatTd = document.createElement('td');
      etatTd.textContent = p.connected ? 'en ligne' : 'hors ligne';
      tr.appendChild(etatTd);

      els.scoreBody.appendChild(tr);
    });
  }

  function renderCurrent() {
    const c = party.current;
    els.currentThrow.hidden = !c;
    clearInterval(buzzTimer);
    if (!c) return;
    const roller = party.players.find((p) => p.id === c.rollerId);
    els.throwInfo.textContent =
      `Lancer de ${roller ? roller.name : '?'} : ${c.dice.join(' - ')} → ${c.combo.label} (${c.combo.points} pts)` +
      (c.phase === 'pending' ? ' — en attente de validation du MJ' : '');

    if (c.phase === 'buzzer') {
      const remaining = Math.max(0, c.openedAt + party.settings.buzzerWindowSec * 1000 - Date.now());
      els.buzzerStatus.textContent =
        c.buzzerType === 'caillou'
          ? `🪨 Buzzer « PAS MOU LE CAILLOU ! » ouvert — ${Math.ceil(remaining / 1000)} s`
          : `🔔 Buzzer « GRELOTTE ÇA PICOTE ! » ouvert — ${Math.ceil(remaining / 1000)} s`;
      buzzTimer = setInterval(() => {
        const left = Math.max(0, c.openedAt + party.settings.buzzerWindowSec * 1000 - Date.now());
        els.buzzerStatus.textContent =
          c.buzzerType === 'caillou'
            ? `🪨 Buzzer « PAS MOU LE CAILLOU ! » ouvert — ${Math.ceil(left / 1000)} s`
            : `🔔 Buzzer « GRELOTTE ÇA PICOTE ! » ouvert — ${Math.ceil(left / 1000)} s`;
      }, 250);
    } else {
      els.buzzerStatus.textContent = '';
    }
  }

  function renderPanels() {
    const host = isHost();
    els.panelMj.hidden = !host;
    els.panelPlayer.hidden = host;
    els.btnStart.hidden = party.state !== 'lobby';
    els.btnValidate.disabled = !(party.current && party.current.phase === 'pending');

    if (host && els.mjRoller.options.length !== party.players.length) {
      els.mjRoller.innerHTML = '';
      party.players.forEach((p) => {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = p.name;
        els.mjRoller.appendChild(opt);
      });
    }

    const c = party.current;
    const open = c && c.phase === 'buzzer';
    els.buzzCaillou.disabled = !(open && c.buzzerType === 'caillou') || myBuzz('caillou');
    els.buzzGrelotte.disabled = !(open && c.buzzerType === 'grelotte') || myBuzz('grelotte');
    els.buzzCaillou.classList.toggle('armed', !els.buzzCaillou.disabled);
    els.buzzGrelotte.classList.toggle('armed', !els.buzzGrelotte.disabled);
    if (open) {
      els.buzzFeedback.textContent = myBuzz(c.buzzerType) ? 'Buzz enregistré !' : 'À vos buzzers !';
    } else {
      els.buzzFeedback.textContent = '';
    }
  }

  function renderLog() {
    els.log.innerHTML = '';
    party.log.slice(-40).forEach((entry) => {
      const li = document.createElement('li');
      li.textContent = entry.msg;
      els.log.appendChild(li);
    });
    els.log.scrollTop = els.log.scrollHeight;
  }

  function readDice() {
    return [els.mjD1.value, els.mjD2.value, els.mjD3.value].map((v) => Math.min(6, Math.max(1, parseInt(v, 10) || 1)));
  }

  els.btnCreate.addEventListener('click', () => send({ type: 'create', name: els.hostName.value.trim() }));
  els.btnJoin.addEventListener('click', () =>
    send({ type: 'join', code: els.joinCode.value.trim(), name: els.joinName.value.trim() }),
  );
  els.btnCopyLink.addEventListener('click', async () => {
    const url = `${location.origin}${location.pathname}?code=${party.code}`;
    try {
      await navigator.clipboard.writeText(url);
      els.btnCopyLink.textContent = 'Lien copié !';
    } catch {
      els.btnCopyLink.textContent = url;
    }
    setTimeout(() => (els.btnCopyLink.textContent = "Copier le lien d'invitation"), 2000);
  });
  els.btnStart.addEventListener('click', () => send({ type: 'start' }));
  els.btnReset.addEventListener('click', () => {
    if (window.confirm('Nouvelle partie ? Scores remis à zéro.')) send({ type: 'reset' });
  });
  els.btnRandom.addEventListener('click', () => {
    [els.mjD1, els.mjD2, els.mjD3].forEach((d) => (d.value = 1 + Math.floor(Math.random() * 6)));
  });
  els.btnValidate.addEventListener('click', () => {
    send({ type: 'throw:submit', dice: readDice(), rollerId: els.mjRoller.value });
    setTimeout(() => send({ type: 'throw:validate' }), 150);
  });
  els.btnRoll.addEventListener('click', () => {
    const dice = [1, 2, 3].map(() => 1 + Math.floor(Math.random() * 6));
    send({ type: 'throw:submit', dice, rollerId: meId });
  });
  els.buzzCaillou.addEventListener('click', () => send({ type: 'buzz', buzzer: 'caillou' }));
  els.buzzGrelotte.addEventListener('click', () => send({ type: 'buzz', buzzer: 'grelotte' }));

  const params = new URLSearchParams(location.search);
  if (params.get('code')) els.joinCode.value = params.get('code').toUpperCase();

  connect();
})();
