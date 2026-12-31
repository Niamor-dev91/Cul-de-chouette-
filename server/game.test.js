'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const game = require('./game');

function makeParty() {
  const p = game.createParty('host1', 'MJ', { buzzerWindowSec: 5, bevuePoints: -5, suitePenalty: -10, goal: 343 });
  game.addPlayer(p, 'j1', 'Alice');
  game.addPlayer(p, 'j2', 'Bob');
  p.state = 'playing';
  return p;
}

test('detectCombo : cul de chouette', () => {
  assert.equal(game.detectCombo(6, 6, 6).points, 100);
  assert.equal(game.detectCombo(1, 1, 1).points, 50);
});

test('detectCombo : chouette = carre de la paire', () => {
  assert.deepEqual([game.detectCombo(5, 5, 2).points, game.detectCombo(3, 3, 1).points], [25, 9]);
});

test('detectCombo : chouette velue = 2 x cul^2 (3-3-6 -> 72)', () => {
  const c = game.detectCombo(6, 3, 3);
  assert.equal(c.type, 'chouetteVelue');
  assert.equal(c.points, 72);
});

test('detectCombo : velute (2-3-5 -> velute de 5 = 50), 1-2-3 est une velute', () => {
  assert.equal(game.detectCombo(2, 3, 5).points, 50);
  assert.equal(game.detectCombo(1, 2, 3).type, 'velute');
});

test('detectCombo : suite et neant', () => {
  assert.equal(game.detectCombo(2, 3, 4).type, 'suite');
  assert.equal(game.detectCombo(3, 4, 6).type, 'neant');
});

test('chouette velue : 1er buzzer prend la velute, le lanceur sa chouette', () => {
  const p = makeParty();
  game.submitThrow(p, 'j1', [3, 3, 6]);
  game.validateThrow(p);
  assert.equal(p.current.phase, 'buzzer');
  game.buzz(p, 'j2', 'caillou');
  assert.equal(game.byId(p, 'j1').score, 9);
  assert.equal(game.byId(p, 'j2').score, 72);
  assert.equal(p.current, null);
});

test('buzzer fermé = bevue -5', () => {
  const p = makeParty();
  game.buzz(p, 'j1', 'caillou');
  assert.equal(game.byId(p, 'j1').score, -5);
});

test('mauvais buzzer pendant une fenetre = bevue -5 (une fois par lancer)', () => {
  const p = makeParty();
  game.submitThrow(p, 'j1', [3, 3, 6]);
  game.validateThrow(p);
  game.buzz(p, 'j2', 'grelotte');
  assert.equal(game.byId(p, 'j2').score, -5);
  game.buzz(p, 'j2', 'grelotte');
  assert.equal(game.byId(p, 'j2').score, -5);
});

test('suite : les non-buzzes prennent -10 a la fin de la fenetre', () => {
  const p = makeParty();
  game.submitThrow(p, 'j1', [2, 3, 4]);
  game.validateThrow(p);
  game.buzz(p, 'j2', 'grelotte');
  game.tick(p, Date.now() + 6000);
  assert.equal(p.current, null);
  assert.equal(game.byId(p, 'j1').score, -10);
  assert.equal(game.byId(p, 'j2').score, 0);
});

test('suite : si tout le monde a buzze, le dernier prend -10', () => {
  const p = makeParty();
  game.submitThrow(p, 'j1', [4, 5, 6]);
  game.validateThrow(p);
  const t0 = Date.now();
  game.buzz(p, 'j1', 'grelotte');
  game.buzz(p, 'j2', 'grelotte');
  game.buzz(p, 'host1', 'grelotte');
  p.current.buzzes[0].at = t0;
  p.current.buzzes[1].at = t0 + 50;
  p.current.buzzes[2].at = t0 + 100;
  game.tick(p, t0 + 6000);
  assert.equal(game.byId(p, 'host1').score, -10);
  assert.equal(game.byId(p, 'j1').score, 0);
  assert.equal(game.byId(p, 'j2').score, 0);
});

test('victoire a 343 points', () => {
  const p = makeParty();
  game.submitThrow(p, 'j1', [6, 6, 6]);
  game.validateThrow(p);
  game.editScore(p, 'j1', 343);
  assert.equal(p.state, 'finished');
  assert.equal(p.winnerId, 'j1');
});
