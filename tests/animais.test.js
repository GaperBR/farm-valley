'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../js/regras.js');

const T0 = 1_800_000_000_000;
const MIN = 60 * 1000;

function farm(helpers = 0) {
  const s = R.newGame(T0, 7);
  s.coins = 1e9;
  for (const c of R.CROPS) s.crops[c.id] = true;
  for (let i = 0; i < helpers; i++) R.buyUpgrade(s, 'ajudante', T0);
  s.orders.list.forEach((o) => { o.done = true; });
  return s;
}
const fill = (s, id, n, worth = 1) => { s.barn[id] = n; s.worth[id] = n * worth; };

test('criação fechada não produz; aberta come, produz e recolher já alimenta de novo', () => {
  const s = farm();
  fill(s, 'alface', 8);
  assert.equal(R.tend(s, 'galinha', T0).why, 'closed');
  assert.equal(R.openPen(s, 'galinha'), true);
  assert.equal(R.openPen(s, 'galinha'), false);
  assert.equal(R.tend(s, 'galinha', T0).did, 'feed');
  assert.equal(s.barn.alface, 4);
  const { readyAt } = s.pens.galinha;
  assert.equal(R.collect(s, 'galinha', readyAt - 1), null);
  const got = R.tend(s, 'galinha', readyAt);
  assert.deepEqual([got.did, got.n, got.fed], ['collect', 2, true]);
  assert.equal(s.barn.ovo, 2);
  assert.equal(s.barn.alface, 0);
  assert.equal(R.tend(s, 'galinha', s.pens.galinha.readyAt).fed, false);
  assert.equal(R.tend(s, 'galinha', s.pens.galinha.readyAt).why, 'food');
});

test('comida especial deixa o produto mais valioso', () => {
  const s = farm();
  R.openPen(s, 'galinha');
  fill(s, 'alface', 4, 1.5);
  R.feed(s, 'galinha', T0);
  R.collect(s, 'galinha', s.pens.galinha.readyAt);
  assert.equal(s.worth.ovo, 3);
});

test('carinho corta 25% do que falta, uma vez por rodada; o tempo muda o ritmo', () => {
  const s = farm();
  R.openPen(s, 'galinha');
  fill(s, 'alface', 4);
  R.feed(s, 'galinha', T0); // os primeiros 10 minutos são de sol, que as galinhas adoram
  assert.ok(Math.abs(s.pens.galinha.readyAt - T0 - (2 * MIN) / 1.3) < 1);
  const left = s.pens.galinha.readyAt - T0;
  assert.equal(R.tend(s, 'galinha', T0).did, 'pet');
  assert.ok(Math.abs(s.pens.galinha.readyAt - T0 - left * 0.75) < 1);
  assert.equal(R.tend(s, 'galinha', T0).why, 'wait');
});

test('celeiro cheio guarda o resto com os animais, e o caminhão resolve', () => {
  const s = farm();
  R.openPen(s, 'galinha');
  fill(s, 'alface', 4);
  R.feed(s, 'galinha', T0);
  const t = s.pens.galinha.readyAt;
  fill(s, 'cacau', R.capacity(s) - 1);
  assert.equal(R.collect(s, 'galinha', t).n, 1);
  assert.equal(R.tend(s, 'galinha', t).why, 'barn');
  assert.equal(s.pens.galinha.load, 1);
  s.up.caminhao = 1;
  assert.ok(R.collect(s, 'galinha', t).coins > 0);
});

test('comprar animais aumenta a produção até o limite', () => {
  const s = farm();
  assert.equal(R.buyAnimal(s, 'vaca'), false);
  R.openPen(s, 'vaca');
  while (R.buyAnimal(s, 'vaca'));
  assert.equal(s.pens.vaca.n, R.ANIMAL.vaca.max);
  fill(s, 'milho', 7);
  assert.equal(R.feed(s, 'vaca', T0), true);
  assert.equal(s.pens.vaca.load, 2);
  assert.equal(s.barn.milho, 1);
});

test('todo produto vale bem mais que a comida, mesmo no pior preço', () => {
  for (const a of R.ANIMALS) assert.ok(R.GOOD[a.gives].price * (1 - R.WAVE_SIZE) * R.DEMAND_MIN > a.eats * R.CROP[a.feed].price, a.id);
});

test('sozinha a fazenda não gasta o que é dos pedidos, e a feira deixa a comida dos animais', () => {
  const s = farm(1);
  R.openPen(s, 'galinha');
  fill(s, 'alface', 60);
  Object.assign(s.orders.list[0], { crop: 'alface', n: 5, done: false });
  R.assign(s, s.helpers[0].id, 'feira');
  R.advance(s, T0 + 5 * MIN);
  assert.equal(s.barn.alface, 5 + R.mealSize(s, 'galinha'));
  R.feed(s, 'galinha', s.time);
  assert.equal(s.barn.alface, 5);
  // Recolher não realimenta com o prometido, mas um toque do jogador, sim.
  const t = s.pens.galinha.readyAt;
  assert.equal(R.tend(s, 'galinha', t).fed, false);
  assert.equal(R.tend(s, 'galinha', t).did, 'feed');
  assert.equal(s.barn.alface, 1);
});

test('com criação aberta, um vizinho pede produto dos animais', () => {
  const s = farm();
  R.openPen(s, 'galinha');
  R.advance(s, T0 + 24 * 60 * MIN);
  const order = s.orders.list[1];
  assert.equal(order.crop, 'ovo');
  assert.deepEqual(R.load(R.save(s), s.time).orders, s.orders);
  fill(s, 'ovo', order.n);
  assert.ok(R.deliver(s, 1, s.time).coins > 0);
});

test('ajudante dos bichos cuida sozinho, igual com o jogo aberto ou fechado', () => {
  const start = () => {
    const s = farm(4);
    for (let i = 0; i < 6; i++) R.buyUpgrade(s, 'celeiro', T0);
    ['lavoura', 'lavoura', 'bichos', 'feira'].forEach((task, i) => R.assign(s, s.helpers[i].id, task));
    for (const a of R.ANIMALS) R.openPen(s, a.id);
    s.plots.forEach((_, i) => R.plant(s, i, ['alface', 'milho', 'tomate', 'alface'][i], T0));
    return s;
  };
  const closed = start();
  const report = R.advance(closed, T0 + 180 * MIN);
  const open = start();
  for (let t = T0; t <= T0 + 180 * MIN; t += MIN) R.advance(open, t);
  assert.equal(R.save(open), R.save(closed));
  for (const p of R.PRODUCTS) assert.ok(report.made[p.id] > 0, p.id);
});

test('salvar preserva as criações, e save estragado é consertado', () => {
  const s = farm();
  for (const a of R.ANIMALS) R.openPen(s, a.id);
  R.buyAnimal(s, 'galinha');
  fill(s, 'alface', 20, 1.2);
  R.feed(s, 'galinha', T0);
  assert.deepEqual(R.load(R.save(s), T0), s);
  const bad = JSON.parse(R.save(s));
  bad.pens = { galinha: { open: true, n: 99, load: 500, worth: 'x', readyAt: 1e300 }, vaca: 3 };
  const got = R.load(JSON.stringify(bad), T0);
  assert.equal(got.pens.galinha.n, R.ANIMAL.galinha.max);
  assert.equal(got.pens.galinha.load, R.ANIMAL.galinha.max);
  assert.ok(got.pens.galinha.readyAt < T0 + 10 * MIN);
  assert.equal(got.pens.vaca.open, false);
});

test('save de antes dos animais abre com tudo no lugar e no mesmo objetivo', () => {
  const s = farm(2);
  fill(s, 'milho', 7);
  for (const text of ['Colha 4 alfaces', 'Libere o tomate', 'Compre o caminhão', 'Colha 40 abóboras', '']) {
    const list = R.GOALS.filter((g) => !g.pen);
    const old = JSON.parse(R.save(s));
    old.goal = text ? list.findIndex((g) => g.text === text) : list.length;
    delete old.pens;
    delete old.stats.made;
    for (const p of R.PRODUCTS) for (const key of ['barn', 'worth', 'demand']) delete old[key][p.id];
    const got = R.load(JSON.stringify(old), T0);
    assert.equal(got.barn.milho, 7);
    assert.equal(got.coins, s.coins);
    assert.equal(got.pens.galinha.open, false);
    // Quem ainda não passou do ponto recebe antes os objetivos dos animais.
    const rest = R.GOALS.slice(got.goal).filter((g) => !g.pen);
    assert.equal(rest[0]?.text || '', text);
  }
});
