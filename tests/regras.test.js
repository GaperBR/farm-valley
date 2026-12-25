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
  s.barn.milho = s.worth.milho = 200;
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
  const start = rich({ ajudante: 3, caminhao: 1 });
  R.assign(start, start.helpers[1].id, 'rega');
  R.assign(start, start.helpers[2].id, 'feira');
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
  assert.equal(new Set(r.jobs.map((j) => j.index)).size, 12);
});

test('salvar e carregar preserva a fazenda', () => {
  const s = rich({ ajudante: 2, adubo: 3 });
  R.plant(s, 0, 'cafe', T0);
  s.barn.milho = s.worth.milho = 7;
  s.seeds.cafe.have = ['geada'];
  s.seeds.cafe.born = { geada: { at: T0, season: 'inverno', how: 'clima' } };
  s.seeds.cafe.use = 'geada';
  s.fazendeiro = { nome: 'Teste' };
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
  assert.equal(new Set(s.helpers.map((h) => h.id)).size, R.UPGRADE.ajudante.max);
  R.advance(s, T0 + HOUR);
});

test('relógio que volta no tempo não congela a fazenda', () => {
  const s = R.newGame(T0);
  R.plant(s, 0, 'alface', T0);
  const back = R.load(R.save(s), T0 - 24 * HOUR);
  assert.equal(back.time, T0 - 24 * HOUR);
  assert.ok(R.isRipe(back.plots[0], back.time + 10 * SEC));
});

// Primeiro dia com um certo tempo, longe do começo do jogo.
const dayOf = (s, weather, season) => {
  for (let d = 2; ; d++) if (R.weatherOf(s, d).id === weather && (!season || R.seasonOf(d).id === season)) return R.spellStart(s, d);
};

test('o clima varia por fazenda, respeita a estação e não muda ao recarregar', () => {
  const a = R.newGame(T0, 1);
  const b = R.newGame(T0, 2);
  const days = Array.from({ length: (4 * R.SEASON) / R.SPELL }, (_, d) => d);
  const sky = (s) => days.map((d) => R.weatherOf(s, d).id).join();
  assert.notEqual(sky(a), sky(b));
  assert.equal(sky(R.load(R.save(a), T0)), sky(a));
  for (const [i, season] of R.SEASONS.entries()) {
    const own = days.filter((d) => d > 1 && R.seasonOf(d) === season);
    R.WEATHERS.forEach((w, j) => {
      const share = own.filter((d) => R.weatherOf(a, d) === w).length / own.length;
      assert.ok(Math.abs(share - season.odds[j] / 100) < 0.05, `${R.SEASONS[i].id} ${w.id} ${share}`);
    });
  }
});

test('chuva acelera, seca atrasa e a estação preferida ajuda', () => {
  const s = rich();
  assert.equal(R.timeToGrow(s, 'alface', T0), 10 * SEC);
  assert.equal(R.timeToGrow(s, 'alface', T0 + R.SPELL), 8 * SEC);
  assert.ok(R.timeToGrow(s, 'alface', dayOf(s, 'seca', 'outono')) > 14 * SEC);
  assert.equal(Math.round(R.timeToGrow(s, 'alface', dayOf(s, 'sol', 'inverno'))), 8 * SEC);
});

test('planta que atravessa a mudança do tempo cresce no ritmo de cada dia', () => {
  const s = rich();
  R.plant(s, 0, 'milho', T0 + R.SPELL - 10 * SEC);
  assert.equal(s.plots[0].readyAt, T0 + R.SPELL + 16 * SEC);
});

test('regar rende mais na seca e não faz nada na chuva', () => {
  const s = rich();
  const dry = dayOf(s, 'seca', 'outono');
  R.plant(s, 0, 'alface', dry);
  const left = s.plots[0].readyAt - dry;
  R.water(s, 0, dry);
  assert.ok(Math.abs((s.plots[0].readyAt - dry) / left - 0.6) < 1e-6);
  R.plant(s, 1, 'alface', T0 + R.SPELL);
  assert.equal(R.water(s, 1, T0 + R.SPELL).why, 'rain');
});

test('a semente aprende o tempo que viveu e passa a render mais nele', () => {
  const s = rich();
  const dry = dayOf(s, 'seca', 'outono');
  const common = R.timeToGrow(s, 'milho', dry);
  let born = [];
  let t = dry;
  for (let i = 0; i < R.CROP.milho.learn; i++) {
    R.plant(s, 0, 'milho', dry);
    t = s.plots[0].readyAt;
    assert.equal(born.length, 0);
    s.barn.milho = s.worth.milho = 0;
    born = R.harvest(s, 0, t).born;
    s.plots[0].crop = null;
  }
  assert.deepEqual(born, [{ id: 'milho', variety: 'seca' }]);
  assert.deepEqual(s.seeds.milho.born.seca, { at: t, season: 'outono', how: 'clima' });
  assert.equal(R.chooseSeed(s, 'milho', 'geada'), false);
  assert.equal(R.chooseSeed(s, 'milho', 'seca'), true);
  assert.ok(R.timeToGrow(s, 'milho', dry) < common);
  const before = R.unitPrice(s, 'milho', dry);
  s.barn.milho = s.worth.milho = 0;
  R.plant(s, 0, 'milho', dry);
  R.harvest(s, 0, s.plots[0].readyAt);
  assert.ok(R.unitPrice(s, 'milho', dry) > before);
});

test('cruzar exige as duas sementes e moedas, e junta as duas vantagens', () => {
  const s = rich();
  assert.equal(R.cross(s, 'milho', 'seca', 'chuva', T0), false);
  s.seeds.milho.have = ['seca', 'chuva'];
  s.coins = 0;
  assert.equal(R.cross(s, 'milho', 'seca', 'chuva', T0), false);
  s.coins = R.crossCost('milho');
  assert.equal(R.cross(s, 'milho', 'seca', 'chuva', T0), true);
  assert.equal(s.coins, 0);
  assert.equal(R.cross(s, 'milho', 'seca', 'seca', T0), false);
  assert.equal(R.varietyName('milho', 'chuva+seca'), 'Milho da caatinga');
  assert.ok(R.varietyWorth('chuva+seca') > R.varietyWorth('seca'));
});

test('misturar caixas comuns e especiais não cria nem perde valor', () => {
  const s = rich();
  s.barn.milho = 4;
  s.worth.milho = 4.5;
  R.sell(s, 'milho', 2, T0);
  assert.equal(s.worth.milho, 2.25);
  R.sell(s, 'milho', 2, T0);
  assert.equal(s.worth.milho, 0);
});

test('save de antes do clima continua abrindo', () => {
  const old = JSON.parse(R.save(rich({ ajudante: 1 })));
  old.barn.milho = 3;
  old.v = 1;
  old.helpers = [T0 + 5 * SEC];
  delete old.turned;
  for (const p of old.plots) delete p.terrain;
  for (const key of ['seed', 'epoch', 'worth', 'seeds']) delete old[key];
  const s = R.load(JSON.stringify(old), T0 + HOUR);
  assert.equal(s.worth.milho, 3);
  assert.equal(R.discovered(s), 0);
  R.plant(s, 0, 'alface', s.time);
  R.advance(s, T0 + HOUR);
  assert.equal(s.time, T0 + HOUR);
});

test('ajudante rende mais no tempo e na tarefa de que gosta', () => {
  const s = rich();
  assert.equal(R.hire(s, 'nair', T0), true);
  assert.equal(R.hire(s, 'nair', T0), false);
  const [nair] = s.helpers;
  const normal = R.helperSpeed(s, nair, T0);
  assert.ok(R.helperSpeed(s, nair, T0 + R.SPELL) > normal);
  assert.ok(R.helperSpeed(s, nair, dayOf(s, 'geada')) < normal);
  assert.equal(R.assign(s, 'nair', 'feira'), true);
  assert.ok(R.helperSpeed(s, nair, T0) > normal);
  assert.equal(R.assign(s, 'nair', 'dormir'), false);
});

test('equipe com rega e feira trabalha sozinha, e rega espera a chuva passar', () => {
  const s = rich({ ajudante: 2 });
  R.assign(s, s.helpers[0].id, 'feira');
  R.assign(s, s.helpers[1].id, 'rega');
  s.barn.milho = s.worth.milho = 12;
  R.plant(s, 0, 'cacau', T0 + R.SPELL);
  s.time = T0 + R.SPELL;
  const r = R.advance(s, T0 + R.SPELL + 60 * SEC);
  assert.equal(s.barn.milho, 0);
  assert.ok(r.stallCoins > 0);
  assert.equal(s.plots[0].watered, false);
  let t = s.time;
  while (R.weatherOf(s, R.spellAt(s, t)).id === 'chuva') t += R.SPELL;
  R.advance(s, t);
  R.advance(s, t + 60 * SEC);
  assert.equal(s.plots[0].watered, true);
});

test('ajudante parado não trava os outros', () => {
  const s = rich({ ajudante: 2, caminhao: 1 });
  R.assign(s, s.helpers[0].id, 'rega');
  R.plant(s, 0, 'alface', T0 + R.SPELL);
  s.time = T0 + R.SPELL;
  assert.ok(R.advance(s, T0 + R.SPELL + 60 * SEC).harvested.alface > 3);
});

test('a virada espera um dia e muda canteiros conforme as estrelas', () => {
  const s = rich();
  const end = T0 + R.SEASON;
  assert.equal(R.pendingTurn(s, end - 1), null);
  assert.equal(R.finishTurn(s, 3, end - 1), null);
  R.advance(s, end + 1);
  assert.equal(R.pendingTurn(s, s.time).id, 'enchente');
  const coins = s.coins;
  const done = R.finishTurn(s, 3, s.time);
  assert.equal(done.changed.length, 3);
  assert.equal(s.plots.filter((p) => p.terrain === 'lago').length, 3);
  assert.ok(s.coins > coins);
  assert.equal(R.finishTurn(s, 3, s.time), null);
  assert.deepEqual(R.load(R.save(s), s.time), s);
});

test('quem não joga a virada recebe o resultado dos ajudantes, sem perder nada', () => {
  const s = rich({ ajudante: 1 });
  R.plant(s, 0, 'cacau', T0);
  const { turns } = R.advance(s, T0 + 2 * R.SEASON + R.TURN_WINDOW);
  assert.deepEqual(turns.map((t) => [t.turn.id, t.stars]), [['enchente', 1], ['seca', 1]]);
  assert.equal(s.plots.length, 4);
  assert.equal(s.plots.filter((p) => p.terrain).length, 2);
  for (let n = 3; n < 12; n++) R.advance(s, T0 + n * R.SEASON + R.TURN_WINDOW);
  assert.equal(s.plots.every((p) => p.terrain), true);
});

test('virada no meio do trabalho dá o mesmo resultado aberto ou fechado', () => {
  const start = rich({ ajudante: 2, caminhao: 1 });
  start.time = T0 + R.SEASON + R.TURN_WINDOW - 60 * SEC;
  for (const i of [0, 1, 2, 3]) R.plant(start, i, 'alface', start.time);
  const end = start.time + 5 * 60 * SEC;
  const open = structuredClone(start);
  for (let t = open.time + 500; t <= end; t += 500) R.advance(open, t);
  R.advance(start, end);
  assert.equal(start.turned, 1);
  assert.deepEqual(open, start);
});

test('cada terreno dá a sua vantagem e continua depois da colheita', () => {
  const grow = (terrain) => {
    const s = rich();
    s.plots[0].terrain = terrain;
    R.plant(s, 0, 'milho', T0);
    const ms = s.plots[0].readyAt - T0;
    R.harvest(s, 0, s.plots[0].readyAt);
    assert.equal(s.plots[0].terrain, terrain);
    return { ms, worth: s.worth.milho, learn: s.seeds.milho.learn.sol };
  };
  assert.deepEqual(grow(''), { ms: 30 * SEC, worth: 1, learn: 1 });
  assert.equal(grow('lago').ms, 24 * SEC);
  assert.equal(grow('forte').worth, 1.2);
  assert.equal(grow('escura').learn, 2);
  assert.equal(grow('nova').ms, 22.5 * SEC);
});

test('objetivo só paga quando cumprido, e uma vez', () => {
  const s = R.newGame(T0);
  assert.equal(R.claimGoal(s), 0);
  s.stats.harvested.alface = 4;
  assert.equal(R.claimGoal(s), 10);
  assert.equal(R.claimGoal(s), 0);
});
