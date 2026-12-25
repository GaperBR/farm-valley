// Regras do jogo. Não toca na tela nem no relógio: quem chama informa a hora.
// Por isso o mesmo código roda no jogo aberto, no cálculo offline e nos testes.
(function (root) {
  'use strict';

  const SEC = 1000;
  const MIN = 60 * SEC;
  const HOUR = 60 * MIN;

  // price é o valor base de uma caixa; cada colheita rende uma caixa.
  // A semente de alface é gratuita para o jogador nunca ficar sem saída.
  const CROPS = [
    { id: 'alface', name: 'Alface', seed: 0, price: 4, grow: 10 * SEC, unlock: 0, wave: 8 * MIN },
    { id: 'milho', name: 'Milho', seed: 12, price: 30, grow: 30 * SEC, unlock: 150, wave: 11 * MIN },
    { id: 'tomate', name: 'Tomate', seed: 60, price: 200, grow: 2 * MIN, unlock: 1200, wave: 14 * MIN },
    { id: 'cafe', name: 'Café', seed: 500, price: 1900, grow: 10 * MIN, unlock: 9000, wave: 19 * MIN },
    { id: 'abobora', name: 'Abóbora', seed: 2800, price: 11500, grow: 30 * MIN, unlock: 60000, wave: 26 * MIN },
    { id: 'cacau', name: 'Cacau', seed: 20000, price: 95000, grow: 2 * HOUR, unlock: 400000, wave: 37 * MIN },
  ];
  const CROP = Object.fromEntries(CROPS.map((c) => [c.id, c]));

  const UPGRADES = [
    { id: 'ajudante', name: 'Ajudante', base: 250, factor: 2.6, max: 8 },
    { id: 'caminhao', name: 'Caminhão', base: 500, factor: 3, max: 5 },
    { id: 'celeiro', name: 'Celeiro', base: 60, factor: 1.8, max: 15 },
    { id: 'adubo', name: 'Adubo', base: 100, factor: 2.2, max: 10 },
    { id: 'selecao', name: 'Sementes selecionadas', base: 150, factor: 2.3, max: 15 },
  ];
  const UPGRADE = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

  const MAX_PLOTS = 24;
  const START_PLOTS = 4;
  const HELPER_MS = 8 * SEC; // tempo de um ajudante por canteiro
  const OFFLINE_CAP = 12 * HOUR; // por quanto tempo os ajudantes trabalham sozinhos
  const WATER_CUT = 0.25; // regar corta 25% do tempo que falta
  const WAVE_SIZE = 0.2; // o preço sobe e desce até 20%
  const DEMAND_DROP = 0.985; // cada caixa vendida baixa o preço em 1,5%
  const DEMAND_MIN = 0.6;
  const DEMAND_TAU = 8 * MIN; // ritmo em que a procura se recupera

  const total = (counts) => Object.values(counts).reduce((a, b) => a + b, 0);
  const zeroCounts = () => Object.fromEntries(CROPS.map((c) => [c.id, 0]));

  const GOALS = [
    { text: 'Colha 4 alfaces', target: 4, reward: 10, value: (s) => s.stats.harvested.alface },
    { text: 'Venda 4 caixas na feira', target: 4, reward: 15, value: (s) => s.stats.sold },
    { text: 'Regue 5 plantas', target: 5, reward: 20, value: (s) => s.stats.watered },
    { text: 'Tenha 5 canteiros', target: 5, reward: 30, value: (s) => s.plots.length },
    { text: 'Libere o milho', target: 1, reward: 60, value: (s) => +s.crops.milho },
    { text: 'Colha 20 milhos', target: 20, reward: 150, value: (s) => s.stats.harvested.milho },
    { text: 'Contrate um ajudante', target: 1, reward: 200, value: (s) => s.up.ajudante },
    { text: 'Tenha 8 canteiros', target: 8, reward: 300, value: (s) => s.plots.length },
    { text: 'Libere o tomate', target: 1, reward: 400, value: (s) => +s.crops.tomate },
    { text: 'Compre o caminhão', target: 1, reward: 600, value: (s) => s.up.caminhao },
    { text: 'Colha 30 tomates', target: 30, reward: 1500, value: (s) => s.stats.harvested.tomate },
    { text: 'Libere o café', target: 1, reward: 2500, value: (s) => +s.crops.cafe },
    { text: 'Tenha 12 canteiros', target: 12, reward: 5000, value: (s) => s.plots.length },
    { text: 'Colha 40 cafés', target: 40, reward: 15000, value: (s) => s.stats.harvested.cafe },
    { text: 'Libere a abóbora', target: 1, reward: 20000, value: (s) => +s.crops.abobora },
    { text: 'Colha 40 abóboras', target: 40, reward: 90000, value: (s) => s.stats.harvested.abobora },
    { text: 'Libere o cacau', target: 1, reward: 100000, value: (s) => +s.crops.cacau },
    { text: 'Tenha os 24 canteiros', target: 24, reward: 500000, value: (s) => s.plots.length },
  ];

  const emptyPlot = () => ({ crop: null, plantedAt: 0, readyAt: 0, watered: false, plan: null });

  function newGame(now) {
    return {
      v: 1,
      time: now,
      coins: 0,
      plots: Array.from({ length: START_PLOTS }, emptyPlot),
      crops: Object.fromEntries(CROPS.map((c) => [c.id, c.unlock === 0])),
      barn: zeroCounts(),
      demand: Object.fromEntries(CROPS.map((c) => [c.id, { v: 1, at: now }])),
      up: Object.fromEntries(UPGRADES.map((u) => [u.id, 0])),
      helpers: [],
      goal: 0,
      stats: { harvested: zeroCounts(), sold: 0, earned: 0, watered: 0 },
    };
  }

  // ---- valores derivados ----
  const capacity = (s) => 20 + 15 * s.up.celeiro;
  const stored = (s) => total(s.barn);
  const growMs = (s, id) => CROP[id].grow / (1 + 0.12 * s.up.adubo);
  const quality = (s) => 1 + 0.15 * s.up.selecao;
  const truckRate = (s) => (s.up.caminhao ? 0.4 + 0.1 * s.up.caminhao : 0);
  const truckPrice = (s, id) => Math.round(CROP[id].price * quality(s) * truckRate(s));
  const upgradeCost = (s, id) => Math.round(UPGRADE[id].base * UPGRADE[id].factor ** s.up[id]);
  const plotCost = (s) => Math.round(30 * 1.7 ** (s.plots.length - START_PLOTS));
  const isRipe = (p, now) => !!p.crop && now >= p.readyAt;
  const nextCrop = (s) => CROPS.find((c) => !s.crops[c.id]) || null;

  // ---- feira ----
  const wave = (id, now) => 1 + WAVE_SIZE * Math.sin((now / CROP[id].wave) * 2 * Math.PI);
  const rising = (id, now) => Math.cos((now / CROP[id].wave) * 2 * Math.PI) > 0;

  function demandAt(s, id, now) {
    const d = s.demand[id];
    return 1 - (1 - d.v) * Math.exp(-Math.max(0, now - d.at) / DEMAND_TAU);
  }

  const unitPrice = (s, id, now) => CROP[id].price * quality(s) * wave(id, now) * demandAt(s, id, now);

  // Quanto rende vender n caixas agora, já com o preço caindo a cada caixa.
  function quote(s, id, n, now) {
    const base = CROP[id].price * quality(s) * wave(id, now);
    let demand = demandAt(s, id, now);
    let sum = 0;
    for (let i = 0; i < n; i++) {
      sum += base * demand;
      demand = Math.min(demand, Math.max(DEMAND_MIN, demand * DEMAND_DROP));
    }
    return { coins: Math.round(sum), demand };
  }

  function earn(s, coins) {
    s.coins += coins;
    s.stats.earned += coins;
  }

  function sell(s, id, n, now) {
    const count = Math.min(n, s.barn[id]);
    if (count <= 0) return 0;
    const q = quote(s, id, count, now);
    s.barn[id] -= count;
    s.demand[id] = { v: q.demand, at: now };
    s.stats.sold += count;
    earn(s, q.coins);
    return q.coins;
  }

  // ---- canteiros ----
  function sow(s, plot, id, now) {
    plot.plan = id;
    if (s.coins < CROP[id].seed) return false;
    s.coins -= CROP[id].seed;
    Object.assign(plot, { crop: id, plantedAt: now, readyAt: now + growMs(s, id), watered: false });
    return true;
  }

  const canStore = (s) => stored(s) < capacity(s);

  // Guarda no celeiro ou, se ele encheu, despacha no caminhão.
  function gather(s, plot) {
    const id = plot.crop;
    let coins = 0;
    if (canStore(s)) {
      s.barn[id] += 1;
    } else if (s.up.caminhao) {
      coins = truckPrice(s, id);
      s.stats.sold += 1;
      earn(s, coins);
    } else {
      return null;
    }
    s.stats.harvested[id] += 1;
    Object.assign(plot, emptyPlot(), { plan: id });
    return { id, coins };
  }

  function plant(s, i, id, now) {
    const plot = s.plots[i];
    if (!plot || plot.crop || !s.crops[id]) return { ok: false };
    return sow(s, plot, id, now) ? { ok: true, did: 'plant', id } : { ok: false, why: 'coins' };
  }

  // Colhe e já replanta: a semente escolhida ou a que estava prevista.
  function harvest(s, i, now, nextId) {
    const plot = s.plots[i];
    if (!plot || !isRipe(plot, now)) return { ok: false };
    const next = nextId && s.crops[nextId] ? nextId : plot.plan;
    const got = gather(s, plot);
    if (!got) return { ok: false, why: 'barn' };
    const replanted = sow(s, plot, next, now);
    return { ok: true, did: 'harvest', id: got.id, coins: got.coins, replanted };
  }

  function water(s, i, now) {
    const plot = s.plots[i];
    if (!plot || !plot.crop || plot.watered || isRipe(plot, now)) return { ok: false };
    plot.watered = true;
    plot.readyAt -= (plot.readyAt - now) * WATER_CUT;
    s.stats.watered += 1;
    return { ok: true, did: 'water' };
  }

  // Um toque no canteiro. tool é 'cuidar' ou o id de uma semente.
  function touch(s, i, tool, now) {
    const plot = s.plots[i];
    if (!plot) return { ok: false };
    const seed = tool === 'cuidar' ? null : tool;
    if (isRipe(plot, now)) return harvest(s, i, now, seed);
    if (!plot.crop) {
      const id = seed || plot.plan;
      return id ? plant(s, i, id, now) : { ok: false, why: 'seed' };
    }
    if (seed && s.crops[seed] && seed !== plot.plan) {
      plot.plan = seed;
      return { ok: true, did: 'plan', id: seed };
    }
    return water(s, i, now);
  }

  // ---- compras ----
  function pay(s, cost) {
    if (s.coins < cost) return false;
    s.coins -= cost;
    return true;
  }

  function buyPlot(s) {
    if (s.plots.length >= MAX_PLOTS || !pay(s, plotCost(s))) return false;
    s.plots.push(emptyPlot());
    return true;
  }

  function buyCrop(s, id) {
    const next = nextCrop(s);
    if (!next || next.id !== id || !pay(s, next.unlock)) return false;
    s.crops[id] = true;
    return true;
  }

  function buyUpgrade(s, id, now) {
    if (s.up[id] >= UPGRADE[id].max || !pay(s, upgradeCost(s, id))) return false;
    s.up[id] += 1;
    if (id === 'ajudante') s.helpers.push(now);
    return true;
  }

  function goalStatus(s) {
    const goal = GOALS[s.goal];
    if (!goal) return null;
    const value = Math.min(goal.target, goal.value(s));
    return { text: goal.text, target: goal.target, reward: goal.reward, value, done: value >= goal.target };
  }

  function claimGoal(s) {
    const goal = goalStatus(s);
    if (!goal || !goal.done) return 0;
    s.goal += 1;
    s.coins += goal.reward;
    return goal.reward;
  }

  // ---- passagem do tempo ----
  // Próxima tarefa possível para um ajudante livre a partir de `free`.
  function nextJob(s, free) {
    const room = canStore(s) || s.up.caminhao > 0;
    let best = null;
    s.plots.forEach((p, index) => {
      let at;
      let since;
      if (p.crop) {
        if (!room) return;
        at = Math.max(free, p.readyAt);
        since = p.readyAt;
      } else {
        if (!p.plan || s.coins < CROP[p.plan].seed) return;
        at = free;
        since = Infinity;
      }
      // Empate: atende primeiro quem espera há mais tempo, para nenhum canteiro ficar esquecido.
      if (!best || at < best.at || (at === best.at && since < best.since)) best = { index, at, since };
    });
    return best;
  }

  // Leva a fazenda até `now`. Os ajudantes trabalham evento por evento, então
  // o resultado é o mesmo com o jogo aberto ou fechado.
  function advance(s, now) {
    const report = { ms: Math.max(0, now - s.time), harvested: zeroCounts(), trucked: 0, truckCoins: 0, seedCost: 0, jobs: [] };
    if (now <= s.time) return report;
    const limit = Math.min(now, s.time + OFFLINE_CAP);
    while (s.helpers.length) {
      const who = s.helpers.indexOf(Math.min(...s.helpers));
      const job = nextJob(s, Math.max(s.helpers[who], s.time));
      if (!job || job.at > limit) break;
      const plot = s.plots[job.index];
      const next = plot.plan;
      s.time = job.at;
      if (plot.crop) {
        const got = gather(s, plot);
        report.harvested[got.id] += 1;
        if (got.coins) {
          report.trucked += 1;
          report.truckCoins += got.coins;
        }
      }
      if (sow(s, plot, next, job.at)) report.seedCost += CROP[next].seed;
      s.helpers[who] = job.at + HELPER_MS;
      report.jobs.push(job.index);
    }
    s.time = now;
    return report;
  }

  // ---- jogo salvo ----
  const num = (x, fallback, min = 0, max = Number.MAX_VALUE) =>
    typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : fallback;

  // Reconstrói o estado campo a campo: um save estragado ou antigo não derruba o jogo.
  function load(text, now) {
    let raw;
    try {
      raw = JSON.parse(text);
    } catch {
      return null;
    }
    if (!raw || typeof raw !== 'object' || raw.v !== 1 || !Array.isArray(raw.plots)) return null;
    const s = newGame(now);
    const saved = num(raw.time, now);
    // Se o relógio do aparelho voltou, desloca tudo para a fazenda não congelar.
    const shift = Math.min(0, now - saved);
    const when = (x) => num(x, saved) + shift;
    s.time = saved + shift;
    s.coins = Math.floor(num(raw.coins, 0));
    s.goal = Math.floor(num(raw.goal, 0, 0, GOALS.length));
    for (const { id, unlock } of CROPS) {
      s.crops[id] = unlock === 0 || raw.crops?.[id] === true;
      s.barn[id] = Math.floor(num(raw.barn?.[id], 0));
      s.stats.harvested[id] = Math.floor(num(raw.stats?.harvested?.[id], 0));
      s.demand[id] = { v: num(raw.demand?.[id]?.v, 1, DEMAND_MIN, 1), at: when(raw.demand?.[id]?.at) };
    }
    for (const { id, max } of UPGRADES) s.up[id] = Math.floor(num(raw.up?.[id], 0, 0, max));
    for (const key of ['sold', 'earned', 'watered']) s.stats[key] = Math.floor(num(raw.stats?.[key], 0));
    const count = Math.min(MAX_PLOTS, Math.max(START_PLOTS, raw.plots.length));
    s.plots = Array.from({ length: count }, (_, i) => {
      const p = raw.plots[i] || {};
      const known = (id) => (typeof id === 'string' && Object.hasOwn(CROP, id) && s.crops[id] ? id : null);
      const crop = known(p.crop);
      const plot = Object.assign(emptyPlot(), { plan: known(p.plan) || crop });
      if (crop) {
        const plantedAt = Math.min(when(p.plantedAt), s.time);
        const readyAt = Math.min(when(p.readyAt), plantedAt + CROP[crop].grow);
        Object.assign(plot, { crop, plantedAt, readyAt, watered: p.watered === true });
      }
      return plot;
    });
    s.helpers = Array.from({ length: s.up.ajudante }, (_, i) =>
      Math.min(when(raw.helpers?.[i]), s.time + HELPER_MS));
    return s;
  }

  const save = (s) => JSON.stringify(s);

  const api = {
    CROPS, CROP, UPGRADES, UPGRADE, GOALS, MAX_PLOTS, START_PLOTS, HELPER_MS, OFFLINE_CAP, WAVE_SIZE, DEMAND_MIN,
    newGame, load, save, advance, touch, plant, harvest, water, sell, quote, unitPrice, demandAt, rising,
    capacity, stored, growMs, quality, truckRate, truckPrice, upgradeCost, plotCost, isRipe, nextCrop,
    buyPlot, buyCrop, buyUpgrade, goalStatus, claimGoal,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Regras = api;
})(globalThis);
