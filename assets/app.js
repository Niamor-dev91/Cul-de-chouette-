/* Le Cul de chouette — feuille de scores (logique locale, sans serveur) */
(function () {
  "use strict";

  var MAX_PLAYERS = 12;
  var GOAL = 343;
  var STORAGE_KEY = "cul-de-chouette-v1";

  var state = {
    players: [], // { id, name }
    rounds: [],  // rounds[r][p] = { points, combo } | null
    activeCell: null // { player, round } — case visée, toujours subordonnée au joueur sélectionné
  };

  var els = {
    playerList: document.getElementById("player-list"),
    playerCount: document.getElementById("player-count"),
    addPlayer: document.getElementById("add-player"),
    throwPlayer: document.getElementById("throw-player"),
    applyTo: document.getElementById("throw-applyto"),
    die1: document.getElementById("die1"),
    die2: document.getElementById("die2"),
    die3: document.getElementById("die3"),
    rollRandom: document.getElementById("roll-random"),
    comboResult: document.getElementById("combo-result"),
    throwPoints: document.getElementById("throw-points"),
    throwApply: document.getElementById("throw-apply"),
    throwTarget: document.getElementById("throw-target"),
    addRound: document.getElementById("add-round"),
    resetGame: document.getElementById("reset-game"),
    winnerBanner: document.getElementById("winner-banner"),
    table: document.getElementById("score-table")
  };

  /* ---------- Combinaisons (règles Kaamelott) ---------- */
  function detectCombo(d1, d2, d3) {
    var d = [d1, d2, d3].sort(function (a, b) { return a - b; });
    var a = d[0], b = d[1], c = d[2];

    if (a === b && b === c) {
      return { type: "cdc", label: "Cul de chouette de " + a + " !", points: 40 + 10 * a, cls: "jackpot" };
    }
    var pair = null, third = null;
    if (a === b) { pair = a; third = c; }
    else if (b === c) { pair = b; third = a; }

    if (pair !== null && third === 2 * pair) {
      return { type: "chouetteVelue", pair: pair, label: "Chouette velue de " + third + " — « Pas mou, le caillou ! »", points: 2 * third * third, cls: "hit" };
    }
    if (pair !== null) {
      return { type: "chouette", pair: pair, label: "Chouette de " + pair, points: pair * pair, cls: "hit" };
    }
    if (a + b === c) {
      return { type: "velute", label: "Velute de " + c, points: 2 * c * c, cls: "hit" };
    }
    if (b === a + 1 && c === a + 2) {
      return { type: "suite", label: "Suite — « Grelotte ça picote ! » (dernier à réagir : −10)", points: -10, cls: "hit" };
    }
    return { type: "neant", label: "Néant — le joueur gagne une Grelottine", points: 0, cls: "" };
  }

  /* ---------- Persistance ---------- */
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* stockage indisponible */ }
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      var data = JSON.parse(raw);
      if (!data || !Array.isArray(data.players) || !Array.isArray(data.rounds)) return false;
      state = data;
      return true;
    } catch (e) { return false; }
  }

  /* ---------- Utilitaires ---------- */
  function nextId() {
    var max = 0;
    state.players.forEach(function (p) { if (p.id > max) max = p.id; });
    return max + 1;
  }

  function playerName(p) { return p.name || "Joueur " + p.id; }

  function total(playerIdx) {
    var sum = 0;
    state.rounds.forEach(function (round) {
      var cell = round[playerIdx];
      if (cell && typeof cell.points === "number") sum += cell.points;
    });
    return sum;
  }

  function clampDie(v) {
    v = parseInt(v, 10);
    if (isNaN(v)) v = 1;
    return Math.min(6, Math.max(1, v));
  }

  function readDice() {
    return [clampDie(els.die1.value), clampDie(els.die2.value), clampDie(els.die3.value)];
  }

  /* ---------- Rendu partiel (sans reconstruire le DOM saisi) ---------- */
  function markActiveCell() {
    var rows = els.table.querySelectorAll("tbody tr");
    rows.forEach(function (tr) {
      tr.querySelectorAll(".score-cell").forEach(function (td) { td.classList.remove("active"); });
    });
    if (state.activeCell) {
      var tr = rows[state.activeCell.player];
      if (tr) {
        var tds = tr.querySelectorAll(".score-cell");
        if (tds[state.activeCell.round]) tds[state.activeCell.round].classList.add("active");
      }
    }
  }

  function updateThrowTarget() {
    if (!state.activeCell) {
      els.throwTarget.textContent = "Case visée : aucune (cliquez sur une case du tableau)";
      return;
    }
    var p = state.players[state.activeCell.player];
    els.throwTarget.textContent = "Case visée : " + playerName(p) + " — tour " + (state.activeCell.round + 1);
  }

  function updateTotals() {
    var totals = state.players.map(function (_, i) { return total(i); });
    var best = totals.length ? Math.max.apply(null, totals) : 0;
    var rows = els.table.querySelectorAll("tbody tr");
    state.players.forEach(function (p, i) {
      var tr = rows[i];
      if (!tr) return;
      tr.className = "";
      if (totals[i] >= GOAL) tr.className = "winner-row";
      else if (totals[i] === best && best > 0 && state.players.length > 1) tr.classList.add("leader");
      var totalTd = tr.querySelector(".total-cell");
      if (totalTd) totalTd.textContent = totals[i] + (totals[i] >= GOAL ? " 🏆" : "");
    });
    var winNames = state.players.filter(function (_, i) { return totals[i] >= GOAL; }).map(playerName);
    if (winNames.length) {
      els.winnerBanner.hidden = false;
      els.winnerBanner.textContent = "🏆 " + winNames.join(", ") + " atteint " + GOAL + " points : victoire au Cul de chouette !";
    } else {
      els.winnerBanner.hidden = true;
    }
  }

  function updatePlayerNames() {
    var rows = els.table.querySelectorAll("tbody tr");
    state.players.forEach(function (p, i) {
      var tr = rows[i];
      if (tr) {
        var td = tr.querySelector(".player-cell");
        if (td) { td.textContent = playerName(p); td.title = playerName(p); }
      }
    });
    for (var i = 0; i < els.throwPlayer.options.length; i++) {
      if (state.players[i]) els.throwPlayer.options[i].textContent = playerName(state.players[i]);
    }
  }

  /* ---------- Rendu complet ---------- */
  function renderPlayers() {
    els.playerList.innerHTML = "";
    state.players.forEach(function (p, idx) {
      var li = document.createElement("li");

      var num = document.createElement("span");
      num.className = "pnum";
      num.textContent = (idx + 1) + ".";
      li.appendChild(num);

      var input = document.createElement("input");
      input.type = "text";
      input.maxLength = 24;
      input.placeholder = "Nom du joueur";
      input.value = p.name;
      input.addEventListener("input", function () {
        p.name = input.value;
        save();
        updatePlayerNames();
      });
      li.appendChild(input);

      var del = document.createElement("button");
      del.type = "button";
      del.className = "remove-player";
      del.title = "Retirer " + playerName(p);
      del.textContent = "✕";
      del.addEventListener("click", function () {
        state.players.splice(idx, 1);
        state.rounds.forEach(function (round) { round.splice(idx, 1); });
        if (state.activeCell && state.activeCell.player === idx) state.activeCell = null;
        else if (state.activeCell && state.activeCell.player > idx) state.activeCell.player -= 1;
        save();
        renderAll();
      });
      li.appendChild(del);

      els.playerList.appendChild(li);
    });

    els.playerCount.textContent = state.players.length + " / " + MAX_PLAYERS + " joueur(s)";
    els.addPlayer.disabled = state.players.length >= MAX_PLAYERS;
  }

  function fillPlayerSelect(sel, keepValue) {
    var current = keepValue ? sel.value : "";
    sel.innerHTML = "";
    if (state.players.length === 0) {
      var opt0 = document.createElement("option");
      opt0.textContent = "— ajoutez d'abord un joueur —";
      opt0.value = "";
      sel.appendChild(opt0);
      return;
    }
    state.players.forEach(function (p, idx) {
      var opt = document.createElement("option");
      opt.value = String(idx);
      opt.textContent = playerName(p);
      sel.appendChild(opt);
    });
    if (current !== "" && state.players[Number(current)]) sel.value = current;
  }

  function renderThrowPlayer() {
    fillPlayerSelect(els.throwPlayer, true);
    fillPlayerSelect(els.applyTo, true);
    if (els.applyTo.value === "" || !state.players[Number(els.applyTo.value)]) {
      els.applyTo.value = els.throwPlayer.value;
    }
  }

  function renderTable() {
    var thead = els.table.querySelector("thead");
    var tbody = els.table.querySelector("tbody");
    thead.innerHTML = "";
    tbody.innerHTML = "";

    var headRow = document.createElement("tr");
    var thP = document.createElement("th");
    thP.textContent = "Joueur";
    headRow.appendChild(thP);
    state.rounds.forEach(function (_, r) {
      var th = document.createElement("th");
      th.textContent = "Tour " + (r + 1);
      headRow.appendChild(th);
    });
    var thT = document.createElement("th");
    thT.textContent = "Total";
    headRow.appendChild(thT);
    thead.appendChild(headRow);

    state.players.forEach(function (p, pIdx) {
      var tr = document.createElement("tr");

      var nameTd = document.createElement("td");
      nameTd.className = "player-cell";
      nameTd.textContent = playerName(p);
      nameTd.title = playerName(p);
      tr.appendChild(nameTd);

      state.rounds.forEach(function (round, rIdx) {
        var td = document.createElement("td");
        td.className = "score-cell";
        var cell = round[pIdx] || { points: 0, combo: "" };

        var input = document.createElement("input");
        input.type = "number";
        input.value = cell.points || 0;
        input.setAttribute("aria-label", "Points de " + playerName(p) + " au tour " + (rIdx + 1));
        input.addEventListener("focus", function () {
          state.activeCell = { player: pIdx, round: rIdx };
          save();
          markActiveCell();
          updateThrowTarget();
        });
        input.addEventListener("input", function () {
          var v = parseInt(input.value, 10);
          if (isNaN(v)) v = 0;
          round[pIdx] = { points: v, combo: cell.combo || "" };
          save();
          updateTotals();
        });
        td.appendChild(input);

        if (cell.combo) {
          var badge = document.createElement("span");
          badge.className = "combo-badge";
          badge.textContent = cell.combo;
          td.appendChild(badge);
        }

        td.addEventListener("click", function (ev) {
          if (ev.target === input) return;
          state.activeCell = { player: pIdx, round: rIdx };
          save();
          markActiveCell();
          updateThrowTarget();
          input.focus();
        });

        tr.appendChild(td);
      });

      var totalTd = document.createElement("td");
      totalTd.className = "total-cell";
      tr.appendChild(totalTd);

      tbody.appendChild(tr);
    });

    if (state.players.length === 0) {
      var tr = document.createElement("tr");
      var td = document.createElement("td");
      td.colSpan = Math.max(2, state.rounds.length + 2);
      td.textContent = "Aucun joueur pour l'instant — ajoutez des joueurs ci-dessus.";
      td.style.fontStyle = "italic";
      tr.appendChild(td);
      tbody.appendChild(tr);
    }

    updateTotals();
    markActiveCell();
    updateThrowTarget();
  }

  function renderCombo() {
    var dice = readDice();
    var combo = detectCombo(dice[0], dice[1], dice[2]);
    els.comboResult.textContent = combo.label;
    els.comboResult.className = "combo-result" + (combo.cls ? " " + combo.cls : "");
    els.throwPoints.value = combo.points;
  }

  function renderAll() {
    renderPlayers();
    renderThrowPlayer();
    renderTable();
    renderCombo();
  }

  /* ---------- Actions ---------- */
  function addPlayer() {
    if (state.players.length >= MAX_PLAYERS) return;
    state.players.push({ id: nextId(), name: "" });
    state.rounds.forEach(function (round) { round.push(null); });
    save();
    renderAll();
  }

  function addRound() {
    if (state.players.length === 0) return;
    var round = state.players.map(function () { return null; });
    state.rounds.push(round);
    save();
    renderTable();
  }

  function applyThrow() {
    // Le lanceur est informatif ; c'est le destinataire des points qui compte
    // (Suite −10 au dernier à réagir, Chouette velue au premier à crier).
    var rollerIdx = Number(els.throwPlayer.value);
    var targetIdx = Number(els.applyTo.value);
    if (isNaN(targetIdx) || !state.players[targetIdx]) return;
    if (isNaN(rollerIdx) || !state.players[rollerIdx]) rollerIdx = targetIdx;

    var dice = readDice();
    var combo = detectCombo(dice[0], dice[1], dice[2]);
    var pts = parseInt(els.throwPoints.value, 10);
    if (isNaN(pts)) pts = combo.points;

    // Tour de référence : case active du lanceur si elle existe, sinon
    // son premier tour vide, sinon un nouveau tour.
    var baseRound = -1;
    if (state.activeCell && state.activeCell.player === rollerIdx) {
      baseRound = state.activeCell.round;
    } else {
      for (var r = 0; r < state.rounds.length; r++) {
        if (!state.rounds[r][rollerIdx]) { baseRound = r; break; }
      }
      if (baseRound === -1) {
        addRound();
        baseRound = state.rounds.length - 1;
      }
    }

    function cellRound(pIdx) {
      if (state.activeCell && state.activeCell.player === pIdx) return state.activeCell.round;
      if (baseRound < state.rounds.length && !state.rounds[baseRound][pIdx]) return baseRound;
      for (var r = 0; r < state.rounds.length; r++) {
        if (!state.rounds[r][pIdx]) return r;
      }
      addRound();
      return state.rounds.length - 1;
    }

    function writeCell(pIdx, points, label) {
      var r = cellRound(pIdx);
      state.rounds[r][pIdx] = { points: points, combo: label };
      state.activeCell = { player: pIdx, round: r };
    }

    var shortLabel = combo.label.split(" — ")[0].split(" !")[0];
    if (combo.type === "chouetteVelue" && targetIdx !== rollerIdx) {
      // Deux écritures : le lanceur marque sa Chouette, le criard marque la Velute.
      writeCell(rollerIdx, combo.pair * combo.pair, "Chouette de " + combo.pair);
      writeCell(targetIdx, pts, shortLabel);
    } else {
      writeCell(targetIdx, pts, shortLabel);
    }
    save();
    renderAll();
  }

  /* ---------- Événements ---------- */
  els.addPlayer.addEventListener("click", addPlayer);
  els.addRound.addEventListener("click", addRound);
  els.throwApply.addEventListener("click", applyThrow);

  els.throwPlayer.addEventListener("change", function () {
    // Par défaut, les points vont au lanceur.
    if (state.players[Number(els.throwPlayer.value)]) {
      els.applyTo.value = els.throwPlayer.value;
    }
    clearActiveCellIfMismatch();
    updateThrowTarget();
  });

  els.applyTo.addEventListener("change", function () {
    clearActiveCellIfMismatch();
    updateThrowTarget();
  });

  function clearActiveCellIfMismatch() {
    var targetIdx = Number(els.applyTo.value);
    if (!isNaN(targetIdx) && state.activeCell && state.activeCell.player !== targetIdx) {
      state.activeCell = null;
      save();
      markActiveCell();
    }
  }

  els.resetGame.addEventListener("click", function () {
    if (!window.confirm("Commencer une nouvelle partie ? Les joueurs et les scores actuels seront perdus.")) return;
    state = { players: [], rounds: [], activeCell: null };
    save();
    renderAll();
  });

  els.rollRandom.addEventListener("click", function () {
    [els.die1, els.die2, els.die3].forEach(function (die) {
      die.value = 1 + Math.floor(Math.random() * 6);
    });
    renderCombo();
  });

  [els.die1, els.die2, els.die3].forEach(function (die) {
    die.addEventListener("input", renderCombo);
  });

  /* ---------- Init ---------- */
  if (!load() || state.players.length === 0) {
    state.players.push({ id: 1, name: "" });
    state.rounds = state.rounds || [];
    state.activeCell = null;
  }
  renderAll();
})();
