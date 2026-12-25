// Regras do jogo. Não toca na tela nem no relógio: quem chama informa a hora.
// Por isso o mesmo código roda no jogo aberto, no cálculo offline e nos testes.
(function (root) {
  'use strict';

  const SEC = 1000;
  const MIN = 60 * SEC;
  const HOUR = 60 * MIN;

  // O tempo pode mudar a cada 10 minutos. Uma estação dura 7 dias reais e um ano, 28.
  // São pontos de partida: mude aqui para testar outro ritmo.
  const SPELL = 10 * MIN;
  const SEASON = 7 * 24 * HOUR;

  // odds: chance de cada tempo, na ordem de WEATHERS.
  const SEASONS = [
    { id: 'primavera', name: 'Primavera', odds: [50, 40, 5, 5] },
    { id: 'verao', name: 'Verão', odds: [45, 20, 35, 0] },
    { id: 'outono', name: 'Outono', odds: [45, 30, 15, 10] },
    { id: 'inverno', name: 'Inverno', odds: [35, 15, 10, 40] },
  ];

  // rate: ritmo de crescimento da planta comum. learned: ritmo de quem aprendeu
  // a viver nesse tempo. worth: quanto a semente adaptada vale a mais.
  const WEATHERS = [
    { id: 'sol', name: 'Sol', rate: 1, learned: 1.15, worth: 0.1, seedName: 'do sol' },
    { id: 'chuva', name: 'Chuva', rate: 1.25, learned: 1.6, worth: 0.15, seedName: 'do brejo' },
    { id: 'seca', name: 'Seca', rate: 0.7, learned: 1.2, worth: 0.25, seedName: 'do sertão' },
    { id: 'geada', name: 'Geada', rate: 0.6, learned: 1.2, worth: 0.35, seedName: 'de gelo' },
  ];
  const WEATHER = Object.fromEntries(WEATHERS.map((w) => [w.id, w]));
  // Cada estação termina com uma virada, que deixa um tipo de terra na fazenda.
  const TURNS = {
    primavera: { id: 'enchente', name: 'Enchente', terrain: 'lago' },
    verao: { id: 'seca', name: 'Grande seca', terrain: 'forte' },
    outono: { id: 'geada', name: 'Geada forte', terrain: 'escura' },
    inverno: { id: 'vento', name: 'Ventania', terrain: 'nova' },
  };
  const TERRAINS = {
    lago: { name: 'Várzea', text: 'cresce 25% mais rápido' },
    forte: { name: 'Terra forte', text: 'a colheita vale 20% a mais' },
    escura: { name: 'Terra escura', text: 'a planta aprende em dobro' },
    nova: { name: 'Terra solta', text: 'todo plantio já nasce regado' },
  };
  const TURN_WINDOW = 24 * HOUR; // tempo para jogar a virada antes de os ajudantes resolverem

  // likes e hates: tempo em que rende mais ou menos. good: tarefa preferida.
  const TASKS = ['lavoura', 'rega', 'feira'];
  const TEAM = [
    { id: 'cida', name: 'Cida', likes: 'sol', hates: 'geada', good: 'feira' },
    { id: 'tiao', name: 'Tião', likes: 'chuva', hates: 'seca', good: 'lavoura' },
    { id: 'jurema', name: 'Jurema', likes: 'seca', hates: 'chuva', good: 'rega' },
    { id: 'bento', name: 'Bento', likes: 'geada', hates: 'sol', good: 'lavoura' },
    { id: 'zeca', name: 'Zeca', likes: 'sol', hates: 'chuva', good: 'rega' },
    { id: 'nair', name: 'Nair', likes: 'chuva', hates: 'geada', good: 'feira' },
    { id: 'raimundo', name: 'Raimundo', likes: 'seca', hates: 'geada', good: 'lavoura' },
    { id: 'iara', name: 'Iara', likes: 'geada', hates: 'seca', good: 'feira' },
  ];
  const MEMBER = Object.fromEntries(TEAM.map((m) => [m.id, m]));
  const MOOD = 0.4; // quanto o tempo favorito ajuda e o detestado atrapalha
  const SKILL = 0.3; // ganho na tarefa preferida
  const STALL_CRATES = 5; // caixas vendidas por vez por quem está na feira

  const CROSS_NAMES = {
    'sol+chuva': 'do arco-íris', 'sol+seca': 'do cerrado', 'sol+geada': 'da aurora',
    'chuva+seca': 'da caatinga', 'chuva+geada': 'da serra', 'seca+geada': 'do pampa',
  };
  const CROSS_BONUS = 0.1;
  const SEASON_BOOST = 1.25; // na estação preferida da planta
  const LIVED_SHARE = 0.25; // parte da vida sob um tempo para a planta aprender com ele

  // price é o valor base de uma caixa; cada colheita rende uma caixa.
  // season: estação preferida. learn: colheitas para a semente aprender um tempo.
  // A semente de alface é gratuita para o jogador nunca ficar sem saída.
  const CROPS = [
    { id: 'alface', name: 'Alface', seed: 0, price: 4, grow: 10 * SEC, unlock: 0, season: 'inverno', learn: 40, wave: 8 * MIN },
    { id: 'milho', name: 'Milho', seed: 12, price: 30, grow: 30 * SEC, unlock: 150, season: 'verao', learn: 25, wave: 11 * MIN },
    { id: 'tomate', name: 'Tomate', seed: 60, price: 200, grow: 2 * MIN, unlock: 1200, season: 'primavera', learn: 20, wave: 14 * MIN },
    { id: 'cafe', name: 'Café', seed: 500, price: 1900, grow: 10 * MIN, unlock: 9000, season: 'inverno', learn: 12, wave: 19 * MIN },
    { id: 'abobora', name: 'Abóbora', seed: 2800, price: 11500, grow: 30 * MIN, unlock: 60000, season: 'outono', learn: 8, wave: 26 * MIN },
    { id: 'cacau', name: 'Cacau', seed: 20000, price: 95000, grow: 2 * HOUR, unlock: 400000, season: 'verao', learn: 5, wave: 37 * MIN },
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
  const WATER_CUT = 0.25; // regar corta 25% do que falta crescer
  const DROUGHT_WATER_CUT = 0.4; // na seca, regar ajuda mais
  const WAVE_SIZE = 0.2; // o preço sobe e desce até 20%
  const DEMAND_DROP = 0.985; // cada caixa vendida baixa o preço em 1,5%
  const DEMAND_MIN = 0.6;
  const DEMAND_TAU = 8 * MIN; // ritmo em que a procura se recupera

  // ---- metas ----
  const DAY = 24 * HOUR;
  const ORDER_PAY = 2; // um pedido paga o dobro do valor base das caixas
  const LESSON_PAY = 1.5; // o pedido com lição paga menos, mas ensina a planta
  // for: para que o vizinho quer as caixas.
  const NEIGHBORS = [
    { id: 'zefa', name: 'Dona Zefa', for: 'para o almoço de domingo' },
    { id: 'osvaldo', name: 'Seu Osvaldo', for: 'para a padaria' },
    { id: 'lucia', name: 'Lúcia', for: 'para a merenda da escola' },
    { id: 'damiao', name: 'Damião', for: 'para o restaurante' },
    { id: 'marli', name: 'Marli', for: 'para a quitanda' },
    { id: 'ivo', name: 'Ivo', for: 'para a festa da vila' },
  ];
  const NEIGHBOR = Object.fromEntries(NEIGHBORS.map((n) => [n.id, n]));
  const SEASON_ORDERS = 12;
  const SEASON_SEEDS = 3;
  const TROPHY_STARS = 2; // estrelas na virada para contar como meta
  // Um troféu por estação, pelo número de metas cumpridas. bonus: quanto toda venda passa a valer a mais, para sempre.
  const TROPHIES = [
    null,
    { id: 'bronze', name: 'bronze', bonus: 0.01 },
    { id: 'bronze', name: 'bronze', bonus: 0.01 },
    { id: 'prata', name: 'prata', bonus: 0.02 },
    { id: 'ouro', name: 'ouro', bonus: 0.03 },
  ];
  const NAME_MAX = 18;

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
    { text: 'Descubra uma semente nova', target: 1, reward: 250, value: (s) => discovered(s) },
    { text: 'Tenha 8 canteiros', target: 8, reward: 300, value: (s) => s.plots.length },
    { text: 'Libere o tomate', target: 1, reward: 400, value: (s) => +s.crops.tomate },
    { text: 'Compre o caminhão', target: 1, reward: 600, value: (s) => s.up.caminhao },
    { text: 'Descubra 4 sementes novas', target: 4, reward: 1000, value: (s) => discovered(s) },
    { text: 'Colha 30 tomates', target: 30, reward: 1500, value: (s) => s.stats.harvested.tomate },
    { text: 'Libere o café', target: 1, reward: 2500, value: (s) => +s.crops.cafe },
    { text: 'Cruze duas sementes', target: 1, reward: 4000, value: (s) => +CROPS.some((c) => s.seeds[c.id].have.some((v) => v.includes('+'))) },
    { text: 'Tenha 12 canteiros', target: 12, reward: 5000, value: (s) => s.plots.length },
    { text: 'Colha 40 cafés', target: 40, reward: 15000, value: (s) => s.stats.harvested.cafe },
    { text: 'Libere a abóbora', target: 1, reward: 20000, value: (s) => +s.crops.abobora },
    { text: 'Colha 40 abóboras', target: 40, reward: 90000, value: (s) => s.stats.harvested.abobora },
    { text: 'Libere o cacau', target: 1, reward: 100000, value: (s) => +s.crops.cacau },
    { text: 'Tenha os 24 canteiros', target: 24, reward: 500000, value: (s) => s.plots.length },
    { text: 'Descubra 30 sementes', target: 30, reward: 1000000, value: (s) => discovered(s) },
    { text: 'Complete a coleção de sementes', target: 60, reward: 10000000, value: (s) => discovered(s) },
  ];

  const emptyPlot = () => ({ crop: null, variety: '', plantedAt: 0, readyAt: 0, watered: false, plan: null, terrain: '' });

  const newSeeds = () => ({ learn: Object.fromEntries(WEATHERS.map((w) => [w.id, 0])), have: [], born: {}, use: '' });

  // seed sorteia o clima: a mesma fazenda tem sempre o mesmo tempo na mesma hora.
  function newGame(now, seed = 1) {
    const s = {
      v: 2,
      time: now,
      epoch: now,
      seed: seed >>> 0,
      coins: 0,
      plots: Array.from({ length: START_PLOTS }, emptyPlot),
      crops: Object.fromEntries(CROPS.map((c) => [c.id, c.unlock === 0])),
      barn: zeroCounts(),
      worth: zeroCounts(), // soma do valor relativo das caixas de cada planta
      seeds: Object.fromEntries(CROPS.map((c) => [c.id, newSeeds()])),
      demand: Object.fromEntries(CROPS.map((c) => [c.id, { v: 1, at: now }])),
      up: Object.fromEntries(UPGRADES.map((u) => [u.id, 0])),
      helpers: [], // { id, task, freeAt }
      turned: 0, // viradas de estação já resolvidas
      goal: 0,
      stats: { harvested: zeroCounts(), sold: 0, earned: 0, watered: 0 },
      orders: { day: -1, list: [], total: 0 },
      season: { n: 0, harvest: 0, orders: 0, seeds: 0, target: 0, seedTarget: 0 },
      trophies: [], // { n, done }: estação e metas cumpridas
    };
    s.season = newSeason(s, 0);
    renewOrders(s, now);
    return s;
  }

  // ---- clima ----
  const spellAt = (s, now) => Math.max(0, Math.floor((now - s.epoch) / SPELL));
  const spellStart = (s, spell) => s.epoch + spell * SPELL;
  const seasonOf = (spell) => SEASONS[Math.floor((spell * SPELL) / SEASON) % SEASONS.length];

  // Sorteio que dá sempre o mesmo número para a mesma fazenda e o mesmo n.
  function draw(s, n) {
    let h = Math.imul(s.seed ^ Math.imul(n, 0x9e3779b1), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
  }

  function weatherOf(s, spell) {
    // Os dois primeiros períodos mostram sol e chuva a quem está começando.
    if (spell < 2) return WEATHERS[spell];
    let roll = draw(s, spell) % 100;
    const { odds } = seasonOf(spell);
    return WEATHERS[odds.findIndex((chance) => (roll -= chance) < 0)];
  }

  const traits = (variety) => (variety ? variety.split('+') : []);

  // p precisa de crop, variety e terrain.
  function growthRate(s, p, spell) {
    const w = weatherOf(s, spell);
    const base = traits(p.variety).includes(w.id) ? w.learned : w.rate;
    return base * (seasonOf(spell).id === CROP[p.crop].season ? SEASON_BOOST : 1) * (p.terrain === 'lago' ? 1.25 : 1);
  }

  // O clima futuro já está sorteado, então dá para saber a hora exata da colheita.
  function finishAt(s, p, from, work) {
    let t = from;
    for (let spell = spellAt(s, from); ; spell++) {
      const rate = growthRate(s, p, spell);
      const end = spellStart(s, spell + 1);
      if (work <= (end - t) * rate) return t + work / rate;
      work -= (end - t) * rate;
      t = end;
    }
  }

  function workBetween(s, p, from, to) {
    let work = 0;
    for (let spell = spellAt(s, from), t = from; t < to; spell++) {
      const end = Math.min(to, spellStart(s, spell + 1));
      work += (end - t) * growthRate(s, p, spell);
      t = end;
    }
    return work;
  }

  // Quantas vezes cada tempo apareceu entre duas horas.
  function weatherTally(s, from, to) {
    const tally = Object.fromEntries(WEATHERS.map((w) => [w.id, 0]));
    const last = spellAt(s, to);
    for (let spell = Math.max(spellAt(s, from) + 1, last - 999); spell <= last; spell++) tally[weatherOf(s, spell).id] += 1;
    return tally;
  }

  // ---- sementes ----
  const varietyKey = (a, b) => WEATHERS.map((w) => w.id).filter((id) => id === a || id === b).join('+');
  const varietyName = (id, variety) => CROP[id].name + (variety ? ` ${CROSS_NAMES[variety] || WEATHER[variety].seedName}` : '');
  // O nome que o jogador deu, ou o de costume.
  const seedName = (s, id, variety) => s.seeds[id].born[variety]?.name || varietyName(id, variety);
  // Só letras, números e pontuação simples: o nome vai direto para a página.
  const cleanName = (text) => (typeof text === 'string' ? Array.from(text.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} .'-]/gu, '').replace(/\s+/g, ' ').trim()).slice(0, NAME_MAX).join('').trim() : '');
  const varietyWorth = (variety) => traits(variety).reduce((sum, t) => sum + WEATHER[t].worth, variety.includes('+') ? 1 + CROSS_BONUS : 1);
  const crossCost = (id) => CROP[id].price * 60;
  const discovered = (s) => CROPS.reduce((n, c) => n + s.seeds[c.id].have.length, 0);
  const allVarieties = [...WEATHERS.map((w) => w.id), ...Object.keys(CROSS_NAMES)];

  // Guarda a origem de cada semente: quando, em que estação e como surgiu.
  function record(s, id, variety, how, now) {
    s.seeds[id].have.push(variety);
    s.seeds[id].born[variety] = { at: now, season: seasonOf(spellAt(s, now)).id, how };
    s.season.seeds += 1;
  }

  // Sem texto, a semente volta ao nome de costume.
  function nameSeed(s, id, variety, text) {
    const born = Object.hasOwn(CROP, id) && s.seeds[id].have.includes(variety) && s.seeds[id].born[variety];
    if (!born) return false;
    const name = cleanName(text);
    if (name) born.name = name;
    else delete born.name;
    return true;
  }

  // A planta colhida ensina à espécie os tempos em que viveu.
  function learnFrom(s, plot, now) {
    const book = s.seeds[plot.crop];
    if (WEATHERS.every((w) => book.have.includes(w.id))) return [];
    const lived = {};
    for (let spell = spellAt(s, plot.plantedAt), t = plot.plantedAt; t < plot.readyAt; spell++) {
      const end = Math.min(plot.readyAt, spellStart(s, spell + 1));
      const { id } = weatherOf(s, spell);
      lived[id] = (lived[id] || 0) + end - t;
      t = end;
    }
    const born = [];
    for (const { id } of WEATHERS) {
      if (lived[id] >= (plot.readyAt - plot.plantedAt) * LIVED_SHARE) born.push(...teach(s, plot.crop, id, plot.terrain === 'escura' ? 2 : 1, now));
    }
    return born;
  }

  // Dá experiência à espécie. Devolve a semente nova, se ela nasceu.
  function teach(s, id, weather, points, now) {
    const book = s.seeds[id];
    if (book.have.includes(weather)) return [];
    book.learn[weather] = Math.min(CROP[id].learn, book.learn[weather] + points);
    if (book.learn[weather] < CROP[id].learn) return [];
    record(s, id, weather, 'clima', now);
    return [{ id, variety: weather }];
  }

  function chooseSeed(s, id, variety) {
    if (!s.crops[id] || (variety && !s.seeds[id].have.includes(variety))) return false;
    s.seeds[id].use = variety;
    return true;
  }

  function cross(s, id, a, b, now) {
    const { have } = s.seeds[id];
    const key = varietyKey(a, b);
    if (!CROSS_NAMES[key] || have.includes(key) || !have.includes(a) || !have.includes(b) || !pay(s, crossCost(id))) return false;
    record(s, id, key, 'cruzamento', now);
    return true;
  }

  // ---- valores derivados ----
  const capacity = (s) => 20 + 15 * s.up.celeiro;
  const stored = (s) => total(s.barn);
  // Trabalho de crescimento, em ms sob sol e fora da estação preferida.
  const growMs = (s, id) => CROP[id].grow / (1 + 0.12 * s.up.adubo);
  const timeToGrow = (s, id, now) => finishAt(s, { crop: id, variety: s.seeds[id].use }, now, growMs(s, id)) - now;
  const trophyOf = (t) => TROPHIES[t.done] || null;
  const trophyBonus = (s) => s.trophies.reduce((sum, t) => sum + (trophyOf(t)?.bonus || 0), 0);
  const quality = (s) => (1 + 0.15 * s.up.selecao) * (1 + trophyBonus(s));
  const truckRate = (s) => (s.up.caminhao ? 0.4 + 0.1 * s.up.caminhao : 0);
  const truckPrice = (s, id, worth = 1) => Math.round(CROP[id].price * quality(s) * truckRate(s) * worth);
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

  // Caixas de sementes especiais valem mais; a venda usa a média das guardadas.
  const crateWorth = (s, id) => (s.barn[id] ? s.worth[id] / s.barn[id] : 1);
  const unitPrice = (s, id, now) => crateWorth(s, id) * CROP[id].price * quality(s) * wave(id, now) * demandAt(s, id, now);

  // Quanto rende vender n caixas agora, já com o preço caindo a cada caixa.
  function quote(s, id, n, now) {
    const base = crateWorth(s, id) * CROP[id].price * quality(s) * wave(id, now);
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
    s.worth[id] = count === s.barn[id] ? 0 : s.worth[id] - crateWorth(s, id) * count;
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
    const soaked = plot.terrain === 'nova';
    Object.assign(plot, { crop: id, variety: s.seeds[id].use, plantedAt: now, watered: soaked });
    plot.readyAt = finishAt(s, plot, now, growMs(s, id) * (soaked ? 1 - WATER_CUT : 1));
    return true;
  }

  const canStore = (s) => stored(s) < capacity(s);

  // Guarda no celeiro ou, se ele encheu, despacha no caminhão.
  function gather(s, plot, now) {
    const { crop: id, terrain } = plot;
    const worth = varietyWorth(plot.variety) * (terrain === 'forte' ? 1.2 : 1);
    let coins = 0;
    if (canStore(s)) {
      s.barn[id] += 1;
      s.worth[id] += worth;
    } else if (s.up.caminhao) {
      coins = truckPrice(s, id, worth);
      s.stats.sold += 1;
      earn(s, coins);
    } else {
      return null;
    }
    s.stats.harvested[id] += 1;
    // Planta da estação conta em dobro para a meta.
    s.season.harvest += SEASONS[s.season.n % SEASONS.length].id === CROP[id].season ? 2 : 1;
    const born = learnFrom(s, plot, now);
    Object.assign(plot, emptyPlot(), { plan: id, terrain });
    return { id, coins, born };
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
    const got = gather(s, plot, now);
    if (!got) return { ok: false, why: 'barn' };
    const replanted = sow(s, plot, next, now);
    return { ok: true, did: 'harvest', id: got.id, coins: got.coins, born: got.born, replanted };
  }

  function water(s, i, now) {
    const plot = s.plots[i];
    if (!plot || !plot.crop || plot.watered || isRipe(plot, now)) return { ok: false };
    const weather = weatherOf(s, spellAt(s, now)).id;
    if (weather === 'chuva') return { ok: false, why: 'rain' };
    const cut = weather === 'seca' ? DROUGHT_WATER_CUT : WATER_CUT;
    const work = workBetween(s, plot, now, plot.readyAt);
    plot.watered = true;
    plot.readyAt = finishAt(s, plot, now, work * (1 - cut));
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
    // Sem escolher quem, chega o primeiro da lista.
    if (id === 'ajudante') s.helpers.push(newHelper(candidates(s)[0].id, now));
    return true;
  }

  const newHelper = (id, freeAt) => ({ id, task: 'lavoura', freeAt });
  const candidates = (s) => TEAM.filter((m) => !s.helpers.some((h) => h.id === m.id));

  function hire(s, id, now) {
    if (!candidates(s).some((m) => m.id === id) || !buyUpgrade(s, 'ajudante', now)) return false;
    s.helpers.at(-1).id = id;
    return true;
  }

  function assign(s, id, task) {
    const helper = s.helpers.find((h) => h.id === id);
    if (!helper || !TASKS.includes(task)) return false;
    helper.task = task;
    return true;
  }

  // 1 é o ritmo normal: uma tarefa a cada 8 segundos.
  function helperSpeed(s, helper, now) {
    const { likes, hates, good } = MEMBER[helper.id];
    const w = weatherOf(s, spellAt(s, now)).id;
    return (1 + (w === likes ? MOOD : w === hates ? -MOOD : 0)) * (helper.task === good ? 1 + SKILL : 1);
  }

  // ---- virada de estação ----
  const seasonStart = (s, n) => s.epoch + n * SEASON;
  const seasonCount = (s, now) => Math.max(0, Math.floor((now - s.epoch) / SEASON));
  const turnOf = (s, n) => TURNS[SEASONS[n % SEASONS.length].id];

  // A virada que está esperando o jogador, se houver.
  function pendingTurn(s, now) {
    if (seasonCount(s, now) <= s.turned) return null;
    return { ...turnOf(s, s.turned), n: s.turned, until: seasonStart(s, s.turned + 1) + TURN_WINDOW };
  }

  // Uma estrela por participar, duas com equipe grande: jogar sempre pode render mais.
  const teamStars = (s) => (s.helpers.length >= 4 ? 2 : 1);

  // Cada estrela muda um canteiro comum. Se não sobrar nenhum, vira moeda.
  // Ninguém perde planta nem canteiro por ir mal.
  function finishTurn(s, stars, now) {
    const turn = pendingTurn(s, now);
    if (!turn) return null;
    const plain = s.plots.map((_, i) => i).filter((i) => !s.plots[i].terrain);
    const changed = [];
    for (let k = 0; k < stars && plain.length; k++) {
      const pick = (Math.imul(s.seed ^ (turn.n + 1), 0x9e3779b1) >>> (k * 5 + 3)) % plain.length;
      changed.push(...plain.splice(pick, 1));
    }
    for (const i of changed) s.plots[i].terrain = turn.terrain;
    const best = CROPS.filter((c) => s.crops[c.id]).at(-1);
    const coins = best.price * 20 * (stars + (stars - changed.length) * 2);
    s.coins += coins;
    s.turned += 1;
    // A virada é a última meta da estação que acabou.
    let trophy = null;
    if (stars >= TROPHY_STARS) {
      let kept = s.trophies.find((t) => t.n === turn.n);
      if (!kept) s.trophies.push(kept = { n: turn.n, done: 0 });
      kept.done = Math.min(TROPHIES.length - 1, kept.done + 1);
      trophy = { ...kept };
    }
    return { turn, stars, changed, coins, trophy };
  }

  function resolveLateTurns(s, now, report) {
    for (let turn = pendingTurn(s, now); turn && turn.until <= now; turn = pendingTurn(s, now)) {
      report.turns.push(finishTurn(s, teamStars(s), now));
    }
  }

  // ---- pedidos dos vizinhos ----
  // Os dias contam da hora em que a fazenda começou.
  const dayOf = (s, now) => Math.max(0, Math.floor((now - s.epoch) / DAY));
  const ordersUntil = (s, now) => s.epoch + (dayOf(s, now) + 1) * DAY;

  // Três pedidos novos por dia. O que não foi entregue só dá lugar aos novos.
  function renewOrders(s, now) {
    const day = dayOf(s, now);
    if (s.orders.day === day) return;
    const roll = (k) => draw(s, 0x40000000 + day * 16 + k);
    const known = CROPS.filter((c) => s.crops[c.id]).slice(-4);
    const people = [...NEIGHBORS];
    let bag = [];
    s.orders.day = day;
    s.orders.list = [0, 1, 2].map((k) => {
      if (!bag.length) bag = [...known];
      const [crop] = bag.splice(roll(k) % bag.length, 1);
      const [who] = people.splice(roll(k + 3) % people.length, 1);
      const size = crop.learn * (0.4 + (roll(k + 6) % 51) / 100) * (1 + (s.plots.length - START_PLOTS) / 20);
      const n = Math.max(2, Math.min(Math.floor(capacity(s) / 4), Math.round(size)));
      const unknown = WEATHERS.filter((w) => !s.seeds[crop.id].have.includes(w.id));
      const lesson = k === 2 && unknown.length ? unknown[roll(9) % unknown.length].id : '';
      return { who: who.id, crop: crop.id, n, coins: Math.round(crop.price * quality(s) * n * (lesson ? LESSON_PAY : ORDER_PAY)), lesson, done: false };
    });
  }

  const lessonPoints = (id) => Math.ceil(CROP[id].learn / 4);
  // Caixas prometidas: a feira da equipe e a venda geral não mexem nelas.
  const reserved = (s, id) => Math.min(s.barn[id], s.orders.list.reduce((sum, o) => sum + (o.crop === id && !o.done ? o.n : 0), 0));
  const canDeliver = (s, i) => !!s.orders.list[i] && !s.orders.list[i].done && s.barn[s.orders.list[i].crop] >= s.orders.list[i].n;

  function deliver(s, i, now) {
    if (!canDeliver(s, i)) return null;
    const order = s.orders.list[i];
    const { crop: id, n, coins, lesson } = order;
    s.worth[id] = n === s.barn[id] ? 0 : s.worth[id] - crateWorth(s, id) * n;
    s.barn[id] -= n;
    order.done = true;
    s.orders.total += 1;
    s.season.orders += 1;
    earn(s, coins);
    return { coins, born: lesson ? teach(s, id, lesson, lessonPoints(id), now) : [] };
  }

  // ---- metas da estação ----
  function newSeason(s, n) {
    return {
      n, harvest: 0, orders: 0, seeds: 0,
      target: 200 + 100 * s.helpers.length,
      seedTarget: Math.min(SEASON_SEEDS, CROPS.length * allVarieties.length - discovered(s)),
    };
  }

  function seasonGoals(s) {
    const { harvest, orders, seeds, target, seedTarget } = s.season;
    return [
      { id: 'colheita', value: harvest, target },
      { id: 'pedidos', value: orders, target: SEASON_ORDERS },
      { id: 'sementes', value: seeds, target: seedTarget },
    ].map((g) => ({ ...g, value: Math.min(g.value, g.target), done: g.value >= g.target }));
  }

  // Fecha a estação que passou e guarda o troféu dela.
  function closeSeason(s, now, report) {
    const n = seasonCount(s, now);
    if (n <= s.season.n) return;
    const done = seasonGoals(s).filter((g) => g.done).length;
    if (done) {
      const trophy = { n: s.season.n, done };
      s.trophies.push(trophy);
      report.trophies.push({ ...trophy });
    }
    s.season = newSeason(s, n);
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
  // Colher e replantar. Atende primeiro quem espera há mais tempo, para nenhum
  // canteiro ficar esquecido.
  function fieldJob(s, free) {
    const room = canStore(s) || s.up.caminhao > 0;
    let best = null;
    s.plots.forEach((p, index) => {
      if (p.crop ? !room : !p.plan || s.coins < CROP[p.plan].seed) return;
      const at = p.crop ? Math.max(free, p.readyAt) : free;
      const since = p.crop ? p.readyAt : Infinity;
      if (!best || at < best.at || (at === best.at && since < best.since)) best = { index, at, since };
    });
    return best;
  }

  // Regar a planta que ainda vai demorar mais. Na chuva, espera ela passar.
  function waterJob(s, free) {
    if (!s.plots.some((p) => p.crop && !p.watered && p.readyAt > free)) return null;
    let at = free;
    while (weatherOf(s, spellAt(s, at)).id === 'chuva') at = spellStart(s, spellAt(s, at) + 1);
    let index = -1;
    s.plots.forEach((p, i) => {
      if (p.crop && !p.watered && p.readyAt > at && (index < 0 || p.readyAt > s.plots[index].readyAt)) index = i;
    });
    return index < 0 ? null : { index, at };
  }

  // Vender a planta que rende mais agora.
  function stallJob(s, free) {
    let best = null;
    for (const { id } of CROPS) {
      const value = Math.min(STALL_CRATES, s.barn[id] - reserved(s, id)) * unitPrice(s, id, free);
      if (value > 0 && (!best || value > best.value)) best = { id, value, at: free };
    }
    return best;
  }

  const JOBS = { lavoura: fieldJob, rega: waterJob, feira: stallJob };

  function nextJob(s) {
    let best = null;
    for (const helper of s.helpers) {
      const free = Math.max(helper.freeAt, s.time);
      if (best && free >= best.at) continue;
      const job = JOBS[helper.task](s, free);
      if (job && (!best || job.at < best.at)) best = { ...job, helper };
    }
    return best;
  }

  function doJob(s, job, report) {
    const { helper, at } = job;
    helper.freeAt = at + HELPER_MS / helperSpeed(s, helper, at);
    if (helper.task === 'feira') {
      report.stallCoins += sell(s, job.id, Math.min(STALL_CRATES, s.barn[job.id] - reserved(s, job.id)), at);
      return;
    }
    report.jobs.push({ index: job.index, helper: helper.id });
    if (helper.task === 'rega') {
      water(s, job.index, at);
      return;
    }
    const plot = s.plots[job.index];
    const next = plot.plan;
    if (plot.crop) {
      const got = gather(s, plot, at);
      report.harvested[got.id] += 1;
      report.born.push(...got.born);
      if (got.coins) {
        report.trucked += 1;
        report.truckCoins += got.coins;
      }
    }
    if (sow(s, plot, next, at)) report.seedCost += CROP[next].seed;
  }

  // Leva a fazenda até `now`. Os ajudantes trabalham evento por evento, então
  // o resultado é o mesmo com o jogo aberto ou fechado.
  function advance(s, now) {
    const report = { ms: Math.max(0, now - s.time), harvested: zeroCounts(), trucked: 0, truckCoins: 0, stallCoins: 0, seedCost: 0, jobs: [], born: [], turns: [], trophies: [], weather: null };
    if (now <= s.time) return report;
    report.weather = weatherTally(s, s.time, now);
    const limit = Math.min(now, s.time + OFFLINE_CAP);
    for (let job = nextJob(s); job && job.at <= limit; job = nextJob(s)) {
      const due = seasonStart(s, s.turned + 1) + TURN_WINDOW;
      if (due <= job.at) {
        s.time = Math.max(s.time, due);
        closeSeason(s, s.time, report);
        resolveLateTurns(s, s.time, report);
        continue;
      }
      s.time = job.at;
      closeSeason(s, s.time, report);
      renewOrders(s, s.time);
      doJob(s, job, report);
    }
    s.time = now;
    closeSeason(s, now, report);
    renewOrders(s, now);
    resolveLateTurns(s, now, report);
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
    if (!raw || typeof raw !== 'object' || ![1, 2].includes(raw.v) || !Array.isArray(raw.plots)) return null;
    // A versão 1 é de antes do clima e das sementes. Esses saves não têm seed: a hora salva serve de sorteio.
    const s = newGame(now, num(raw.seed, num(raw.time, now) % 0xffffffff));
    const saved = num(raw.time, now);
    // Se o relógio do aparelho voltou, desloca tudo para a fazenda não congelar.
    const shift = Math.min(0, now - saved);
    const when = (x) => num(x, saved) + shift;
    s.time = saved + shift;
    s.epoch = Math.min(when(raw.epoch), s.time);
    s.coins = Math.floor(num(raw.coins, 0));
    s.goal = Math.floor(num(raw.goal, 0, 0, GOALS.length));
    for (const { id, unlock } of CROPS) {
      s.crops[id] = unlock === 0 || raw.crops?.[id] === true;
      s.barn[id] = Math.floor(num(raw.barn?.[id], 0));
      s.worth[id] = s.barn[id] ? num(raw.worth?.[id], s.barn[id], s.barn[id], s.barn[id] * 3) : 0;
      const book = raw.seeds?.[id];
      const { learn } = CROP[id];
      for (const w of WEATHERS) s.seeds[id].learn[w.id] = Math.floor(num(book?.learn?.[w.id], 0, 0, learn));
      if (Array.isArray(book?.have)) s.seeds[id].have = [...new Set(book.have)].filter((v) => allVarieties.includes(v));
      for (const v of s.seeds[id].have) {
        const b = book.born?.[v];
        s.seeds[id].born[v] = {
          at: when(b?.at),
          season: SEASONS.some((x) => x.id === b?.season) ? b.season : SEASONS[0].id,
          how: v.includes('+') ? 'cruzamento' : 'clima',
        };
        nameSeed(s, id, v, b?.name);
      }
      if (s.seeds[id].have.includes(book?.use)) s.seeds[id].use = book.use;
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
      const plot = Object.assign(emptyPlot(), { plan: known(p.plan) || crop, terrain: Object.hasOwn(TERRAINS, p.terrain) ? p.terrain : '' });
      if (crop) {
        const plantedAt = Math.min(when(p.plantedAt), s.time);
        const readyAt = Math.min(when(p.readyAt), plantedAt + CROP[crop].grow / 0.5);
        const variety = allVarieties.includes(p.variety) ? p.variety : '';
        Object.assign(plot, { crop, variety, plantedAt, readyAt, watered: p.watered === true });
      }
      return plot;
    });
    // Antes da equipe, helpers era só uma lista de horários.
    for (let i = 0; i < s.up.ajudante; i++) {
      const h = raw.helpers?.[i];
      const free = candidates(s);
      const helper = newHelper((free.find((m) => m.id === h?.id) || free[0]).id, Math.min(when(h?.freeAt ?? h), s.time + 4 * HELPER_MS));
      if (TASKS.includes(h?.task)) helper.task = h.task;
      s.helpers.push(helper);
    }
    // Campos de outras partes do jogo passam intactos.
    for (const key of Object.keys(raw)) if (!Object.hasOwn(s, key)) s[key] = raw[key];
    // Saves de antes da virada não recebem as que já passaram.
    const seasons = seasonCount(s, s.time);
    s.turned = Math.floor(num(raw.turned, seasons, 0, seasons));
    loadGoals(s, raw, seasons);
    return s;
  }

  // Saves de antes das metas começam a estação atual do zero, com pedidos novos.
  function loadGoals(s, raw, seasons) {
    const whole = (x, max) => Math.floor(num(x, 0, 0, max));
    if (Array.isArray(raw.trophies)) {
      for (const t of raw.trophies) {
        const n = whole(t?.n, seasons);
        const done = whole(t?.done, TROPHIES.length - 1);
        if (done && n < seasons && !s.trophies.some((x) => x.n === n)) s.trophies.push({ n, done });
      }
    }
    s.season = newSeason(s, seasons);
    const old = raw.season;
    if (old && Number.isInteger(old.n) && old.n >= 0 && old.n <= seasons) {
      s.season = {
        n: old.n, harvest: whole(old.harvest), orders: whole(old.orders), seeds: whole(old.seeds),
        target: Math.floor(num(old.target, s.season.target, 1)),
        seedTarget: Math.floor(num(old.seedTarget, s.season.seedTarget, 0, SEASON_SEEDS)),
      };
    }
    const list = raw.orders?.list;
    const valid = (o) => o && Object.hasOwn(NEIGHBOR, o.who) && Object.hasOwn(CROP, o.crop) && s.crops[o.crop] && num(o.n, 0) >= 1 && num(o.coins, -1) >= 0;
    s.orders = { day: -1, list: [], total: whole(raw.orders?.total) };
    if (Array.isArray(list) && list.length === 3 && list.every(valid)) {
      s.orders.day = Math.floor(num(raw.orders.day, -1, -1));
      s.orders.list = list.map((o) => ({
        who: o.who, crop: o.crop, n: Math.floor(o.n), coins: Math.floor(o.coins),
        lesson: Object.hasOwn(WEATHER, o.lesson) ? o.lesson : '', done: o.done === true,
      }));
    }
    renewOrders(s, s.time);
  }

  const save = (s) => JSON.stringify(s);

  const api = {
    CROPS, CROP, SEASONS, WEATHERS, WEATHER, CROSS_NAMES, SPELL, SEASON, TURNS, TERRAINS, TURN_WINDOW, TASKS, TEAM, MEMBER, STALL_CRATES, SEASON_BOOST, UPGRADES, UPGRADE, GOALS, MAX_PLOTS, START_PLOTS, HELPER_MS, OFFLINE_CAP, WAVE_SIZE, DEMAND_MIN,
    newGame, load, save, advance, touch, plant, harvest, water, sell, quote, unitPrice, demandAt, rising,
    capacity, stored, growMs, quality, truckRate, truckPrice, upgradeCost, plotCost, isRipe, nextCrop,
    spellAt, spellStart, seasonOf, weatherOf, traits, timeToGrow, varietyKey, varietyName, varietyWorth, crossCost, discovered, allVarieties, chooseSeed, cross,
    hire, candidates, assign, helperSpeed, seasonStart, seasonCount, turnOf, pendingTurn, teamStars, finishTurn,
    buyPlot, buyCrop, buyUpgrade, goalStatus, claimGoal,
    NEIGHBORS, NEIGHBOR, TROPHIES, TROPHY_STARS, NAME_MAX, ordersUntil, reserved, canDeliver, deliver, lessonPoints, seasonGoals, trophyOf, trophyBonus,
    seedName, nameSeed,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Regras = api;
})(globalThis);
