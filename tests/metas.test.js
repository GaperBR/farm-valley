'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../js/regras.js');

const T0 = 1_800_000_000_000;
const DAY = 24 * 3600 * 1000;

function farm(helpers = 0) {
  const s = R.newGame(T0, 7);
  s.coins = 1e9;
  for (const c of R.CROPS) s.crops[c.id] = true;
  for (let i = 0; i < helpers; i++) R.buyUpgrade(s, 'ajudante', T0);
  return s;
}
const fill = (s, id, n) => { s.barn[id] = n; s.worth[id] = n; };
const meet = (s, ids) => { for (const g of R.seasonGoals(s)) if (ids.includes(g.id)) s.season[{ colheita: 'harvest', pedidos: 'orders', sementes: 'seeds' }[g.id]] = g.target; };

test('a fazenda nova já tem três pedidos que cabem no celeiro', () => {
  const s = R.newGame(T0, 3);
  assert.equal(s.orders.list.length, 3);
  assert.equal(new Set(s.orders.list.map((o) => o.who)).size, 3);
  for (const o of s.orders.list) {
    assert.equal(o.crop, 'alface');
    assert.ok(o.n >= 2);
  }
  assert.ok(s.orders.list.reduce((sum, o) => sum + o.n, 0) < R.capacity(s));
});

test('entregar tira as caixas e paga mais que a feira, uma vez só', () => {
  const s = farm();
  R.advance(s, T0 + DAY);
  const [order] = s.orders.list;
  assert.equal(R.deliver(s, 0, s.time), null);
  fill(s, order.crop, order.n + 2);
  const fair = R.quote(s, order.crop, order.n, s.time).coins;
  const before = s.coins;
  const got = R.deliver(s, 0, s.time);
  assert.ok(got.coins > fair);
  assert.equal(s.coins, before + got.coins);
  assert.equal(s.barn[order.crop], 2);
  assert.ok(Math.abs(s.worth[order.crop] - 2) < 1e-9);
  assert.equal(R.deliver(s, 0, s.time), null);
  assert.equal(s.season.orders, 1);
});

test('o pedido com lição ensina a planta e pode fazer nascer a semente', () => {
  const s = farm();
  const order = s.orders.list[2];
  assert.ok(order.lesson);
  fill(s, order.crop, 99);
  s.seeds[order.crop].learn[order.lesson] = R.CROP[order.crop].learn - 1;
  assert.deepEqual(R.deliver(s, 2, T0).born, [{ id: order.crop, variety: order.lesson }]);
  assert.equal(s.season.seeds, 1);
});

test('os pedidos mudam a cada dia e não mudam ao reabrir o jogo', () => {
  const s = farm();
  const first = JSON.stringify(s.orders.list);
  R.advance(s, T0 + DAY - 1);
  assert.equal(JSON.stringify(s.orders.list), first);
  assert.equal(R.ordersUntil(s, s.time), T0 + DAY);
  R.advance(s, T0 + DAY);
  assert.equal(s.orders.day, 1);
  assert.deepEqual(R.load(R.save(s), s.time).orders, s.orders);
});

test('quem está na feira não vende as caixas prometidas', () => {
  const s = farm(1);
  R.assign(s, s.helpers[0].id, 'feira');
  const { crop } = s.orders.list[0];
  fill(s, crop, 200);
  const kept = R.reserved(s, crop);
  assert.ok(kept > 0);
  R.advance(s, T0 + DAY - 1);
  assert.equal(s.barn[crop], kept);
});

test('a estação que acaba vira troféu, e a virada pode melhorar', () => {
  const s = farm();
  meet(s, ['colheita', 'pedidos', 'sementes']);
  const price = R.quality(s);
  const report = R.advance(s, T0 + R.SEASON + 1);
  assert.deepEqual(report.trophies, [{ n: 0, done: 3 }]);
  assert.equal(R.trophyOf(s.trophies[0]).id, 'prata');
  assert.ok(R.quality(s) > price);
  assert.equal(s.season.n, 1);
  assert.equal(s.season.harvest, 0);
  assert.equal(R.finishTurn(s, 3, s.time).trophy.done, 4);
  assert.equal(R.trophyOf(s.trophies[0]).id, 'ouro');
});

test('estação sem meta cumprida não tira nada nem dá troféu', () => {
  const s = farm();
  const report = R.advance(s, T0 + 3 * R.SEASON + 1);
  assert.deepEqual(report.trophies, []);
  assert.equal(R.trophyBonus(s), 0);
  assert.equal(s.season.n, 3);
});

test('planta da estação conta em dobro na meta', () => {
  const s = farm();
  for (const id of ['alface', 'tomate']) {
    s.season.harvest = 0;
    R.plant(s, 0, id, s.time);
    R.advance(s, s.plots[0].readyAt);
    assert.equal(R.harvest(s, 0, s.time).ok, true);
    assert.equal(s.season.harvest, id === 'tomate' ? 2 : 1);
    s.plots[0].crop = null;
  }
});

test('metas dão o mesmo resultado com o jogo aberto ou fechado', () => {
  const start = () => {
    const s = farm(3);
    R.assign(s, s.helpers[1].id, 'feira');
    s.plots.forEach((_, i) => R.plant(s, i, ['tomate', 'milho'][i % 2], T0));
    // Começa perto do fim da estação para passar pela troca.
    s.epoch = T0 - R.SEASON + 3600e3;
    s.season.harvest = s.season.target;
    return s;
  };
  const closed = start();
  R.advance(closed, T0 + 3 * 3600e3);
  const open = start();
  for (let t = T0; t <= T0 + 3 * 3600e3; t += 60e3) R.advance(open, t);
  assert.equal(closed.season.n, 1);
  assert.equal(R.save(open), R.save(closed));
});

test('o jogador dá nome à semente, e o nome fica salvo e limpo', () => {
  const s = farm();
  assert.equal(R.nameSeed(s, 'milho', 'sol', 'Dourado'), false);
  s.seeds.milho.have.push('sol');
  s.seeds.milho.born.sol = { at: T0, season: 'primavera', how: 'clima', name: '' };
  assert.equal(R.seedName(s, 'milho', 'sol'), 'Milho do sol');
  R.nameSeed(s, 'milho', 'sol', '  <b>Zé  Dourado"  ');
  assert.equal(R.seedName(s, 'milho', 'sol'), 'bZé Dourado');
  assert.equal(R.seedName(R.load(R.save(s), T0), 'milho', 'sol'), 'bZé Dourado');
  R.nameSeed(s, 'milho', 'sol', 'x'.repeat(50));
  assert.equal(R.seedName(s, 'milho', 'sol').length, R.NAME_MAX);
  R.nameSeed(s, 'milho', 'sol', ' ');
  assert.equal(R.seedName(s, 'milho', 'sol'), 'Milho do sol');
});

test('save de antes das metas abre, e save estragado não derruba', () => {
  const s = farm(2);
  R.advance(s, T0 + R.SEASON + 5);
  const old = JSON.parse(R.save(s));
  for (const key of ['orders', 'season', 'trophies']) delete old[key];
  const fresh = R.load(JSON.stringify(old), s.time);
  assert.equal(fresh.season.n, 1);
  assert.equal(fresh.orders.list.length, 3);
  assert.deepEqual(fresh.trophies, []);
  const broken = { ...old, orders: { day: 'x', list: [null, {}, 3] }, season: { n: -4, harvest: 'a' }, trophies: [null, { n: 0, done: 99 }, { n: 0, done: 2 }, { n: 50, done: 4 }] };
  const saved = R.load(JSON.stringify(broken), s.time);
  assert.equal(saved.orders.list.length, 3);
  assert.equal(saved.season.n, 1);
  assert.deepEqual(saved.trophies, [{ n: 0, done: 4 }]);
});
