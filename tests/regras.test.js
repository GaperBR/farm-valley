'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../js/regras.js');

const T0 = 1_800_000_000_000;
const SEC = 1000;
const HOUR = 3600 * SEC;

function rich(setup = {}) {
  const s = R.newGame(T0);
  s.coins = 1e9;
  for (const c of R.CROPS) s.crops[c.id] = true;
  for (const [id, n] of Object.entries(setup)) for (let i = 0; i < n; i++) R.buyUpgrade(s, id, T0);
  s.coins = 1e6;
  return s;
}

test('plantar, esperar, colher e vender rende moedas', () => {
  const s = R.newGame(T0);
  assert.equal(R.touch(s, 0, 'alface', T0).did, 'plant');
  assert.equal(R.harvest(s, 0, T0 + 9 * SEC).ok, false);
  const got = R.touch(s, 0, 'alface', T0 + 10 * SEC);
  assert.equal(got.did, 'harvest');
  assert.equal(got.replanted, true);
  assert.equal(s.barn.alface, 1);
  assert.ok(R.sell(s, 'alface', 99, T0 + 10 * SEC) > 0);
  assert.equal(s.barn.alface, 0);
  assert.equal(R.sell(s, 'alface', 1, T0 + 10 * SEC), 0);
});

test('sem moedas não planta semente paga nem compra nada', () => {
  const s = R.newGame(T0);
  s.crops.milho = true;
  assert.equal(R.plant(s, 0, 'milho', T0).why, 'coins');
  assert.equal(R.buyPlot(s), false);
  assert.equal(R.buyCrop(s, 'tomate'), false);
  assert.equal(R.buyUpgrade(s, 'celeiro', T0), false);
  assert.equal(s.coins, 0);
});

test('plantas são liberadas em ordem', () => {
  const s = R.newGame(T0);
  s.coins = 1e6;
  assert.equal(R.buyCrop(s, 'cafe'), false);
  assert.equal(R.buyCrop(s, 'milho'), true);
  assert.equal(R.buyCrop(s, 'milho'), false);
});

test('regar corta 25% do tempo restante, uma vez por plantio', () => {
  const s = R.newGame(T0);
  R.plant(s, 0, 'alface', T0);
  assert.equal(R.water(s, 0, T0 + 2 * SEC).ok, true);
  assert.equal(s.plots[0].readyAt, T0 + 8 * SEC);
  assert.equal(R.water(s, 0, T0 + 3 * SEC).ok, false);
});

test('outra semente em planta crescendo só muda o próximo plantio', () => {
  const s = rich();
  R.plant(s, 0, 'alface', T0);
  assert.equal(R.touch(s, 0, 'milho', T0 + 1).did, 'plan');
  assert.equal(s.plots[0].crop, 'alface');
  R.touch(s, 0, 'cuidar', T0 + 10 * SEC);
  assert.equal(s.plots[0].crop, 'milho');
});

test('celeiro cheio segura a colheita sem perder a planta; o caminhão resolve', () => {
  const s = rich();
  s.barn.alface = R.capacity(s);
  R.plant(s, 0, 'milho', T0);
  const t = T0 + 30 * SEC;
  assert.equal(R.harvest(s, 0, t).why, 'barn');
  assert.equal(s.plots[0].crop, 'milho');
  R.buyUpgrade(s, 'caminhao', t);
  assert.equal(R.harvest(s, 0, t).coins, 15);
  assert.equal(R.stored(s), R.capacity(s));
});

test('vender muito derruba o preço, que depois se recupera', () => {
  const s = rich();
  s.barn.milho = 200;
  R.sell(s, 'milho', 200, T0);
  assert.equal(R.demandAt(s, 'milho', T0), R.DEMAND_MIN);
  assert.ok(R.demandAt(s, 'milho', T0 + HOUR) > 0.99);
});

test('nenhuma planta dá prejuízo, nem no pior preço', () => {
  const s = rich({ caminhao: 1 });
  for (const c of R.CROPS) {
    assert.ok(c.price * (1 - R.WAVE_SIZE) * R.DEMAND_MIN > c.seed, c.id);
    assert.ok(R.truckPrice(s, c.id) > c.seed, c.id);
  }
});

test('ajudantes colhem e replantam com o jogo fechado até encher o celeiro', () => {
  const s = rich({ ajudante: 1 });
  R.plant(s, 0, 'alface', T0);
  const r = R.advance(s, T0 + HOUR);
  assert.equal(r.harvested.alface, 20);
  assert.equal(R.stored(s), 20);
  assert.equal(s.time, T0 + HOUR);
  assert.ok(R.isRipe(s.plots[0], s.time));
});

test('com caminhão os ganhos offline continuam, até 12 horas', () => {
  const run = (ms) => {
    const s = rich({ ajudante: 1, caminhao: 1 });
    R.plant(s, 0, 'milho', T0);
    return R.advance(s, T0 + ms).truckCoins;
  };
  assert.ok(run(2 * HOUR) > run(HOUR));
  assert.equal(run(48 * HOUR), run(12 * HOUR));
});

test('offline dá o mesmo resultado que o jogo aberto', () => {
  const start = rich({ ajudante: 2, caminhao: 1 });
  ['alface', 'milho', 'tomate', 'alface'].forEach((id, i) => R.plant(start, i, id, T0));
  const open = structuredClone(start);
  const closed = structuredClone(start);
  for (let t = T0 + 250; t <= T0 + HOUR; t += 250) R.advance(open, t);
  R.advance(closed, T0 + HOUR);
  assert.deepEqual(open, closed);
});

test('um ajudante sobrecarregado atende todos os canteiros', () => {
  const s = rich({ ajudante: 1, caminhao: 1 });
  while (s.plots.length < 12) R.buyPlot(s);
  s.plots.forEach((_, i) => R.plant(s, i, 'alface', T0));
  const r = R.advance(s, T0 + 10 * 60 * SEC);
  assert.equal(new Set(r.jobs).size, 12);
});

test('salvar e carregar preserva a fazenda', () => {
  const s = rich({ ajudante: 2, adubo: 3 });
  R.plant(s, 0, 'cafe', T0);
  s.barn.milho = 7;
  assert.deepEqual(R.load(R.save(s), T0 + 5 * SEC), s);
});

test('save estragado é recusado ou consertado', () => {
  assert.equal(R.load('{oops', T0), null);
  assert.equal(R.load('null', T0), null);
  assert.equal(R.load('{"v":99,"plots":[]}', T0), null);
  const s = R.load('{"v":1,"coins":"x","plots":[{"crop":"constructor"},null],"up":{"ajudante":999}}', T0);
  assert.equal(s.coins, 0);
  assert.equal(s.plots.length, R.START_PLOTS);
  assert.equal(s.plots[0].crop, null);
  assert.equal(s.helpers.length, R.UPGRADE.ajudante.max);
  R.advance(s, T0 + HOUR);
});

test('relógio que volta no tempo não congela a fazenda', () => {
  const s = R.newGame(T0);
  R.plant(s, 0, 'alface', T0);
  const back = R.load(R.save(s), T0 - 24 * HOUR);
  assert.equal(back.time, T0 - 24 * HOUR);
  assert.ok(R.isRipe(back.plots[0], back.time + 10 * SEC));
});

test('objetivo só paga quando cumprido, e uma vez', () => {
  const s = R.newGame(T0);
  assert.equal(R.claimGoal(s), 0);
  s.stats.harvested.alface = 4;
  assert.equal(R.claimGoal(s), 10);
  assert.equal(R.claimGoal(s), 0);
});
