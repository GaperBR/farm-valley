// O minuto de ação da virada de estação. Só as regras: a tela chama step() a
// cada quadro e tap() a cada toque. Tempos em segundos.
(function (root) {
  'use strict';

  const DURATION = 60;
  const SIZE = 20;

  // tools: quantas lonas, estacas ou baldes de água o jogador tem.
  // every: intervalo entre ameaças, do começo ao fim. hold: tempo para reagir.
  const KINDS = {
    geada: { tools: 6, every: [4.2, 1.2], hold: 2.6 },
    vento: { tools: 4, every: [4, 1.1], hold: 1.7, sweep: 0.4 },
    enchente: { tools: Infinity, every: [1.6, 0.35], hold: 4.6, spread: 1.4, dry: 3 },
    seca: { tools: 5, every: [1.4, 0.4], hold: 4.6, refill: 1.1 },
  };

  function random(g) {
    g.seed = (g.seed + 0x6d2b79f5) | 0;
    let h = Math.imul(g.seed ^ (g.seed >>> 15), 1 | g.seed);
    h = (h + Math.imul(h ^ (h >>> 7), 61 | h)) ^ h;
    return ((h ^ (h >>> 14)) >>> 0) / 2 ** 32;
  }

  // threat: segundos que faltam para a planta se perder (null = segura).
  function create(kind, cols, seed) {
    return {
      kind, cols, rows: SIZE / cols, seed, time: 0, wait: 1.2, tools: KINDS[kind].tools, refill: 0, over: false,
      cells: Array.from({ length: SIZE }, () => ({ alive: true, threat: null, total: 1, covered: false, dry: 0, spread: 0 })),
    };
  }

  const progress = (g) => Math.min(1, g.time / DURATION);
  const saved = (g) => g.cells.filter((c) => c.alive).length;

  function menace(cell, seconds) {
    if (!cell.alive || cell.threat !== null || cell.dry > 0) return false;
    cell.threat = seconds;
    cell.total = seconds;
    return true;
  }

  function neighbours(g, i) {
    const x = i % g.cols;
    return [x > 0 && i - 1, x < g.cols - 1 && i + 1, i - g.cols, i + g.cols].filter((n) => n !== false && n >= 0 && n < SIZE);
  }

  const isEdge = (g, i) => neighbours(g, i).length < 4;

  function strike(g) {
    const k = KINDS[g.kind];
    if (g.kind === 'geada' || g.kind === 'vento') {
      const row = random(g) < 0.5;
      const n = Math.floor(random(g) * (row ? g.rows : g.cols));
      const line = g.cells.map((_, i) => i).filter((i) => (row ? Math.floor(i / g.cols) : i % g.cols) === n);
      if (random(g) < 0.5) line.reverse();
      line.forEach((i, step) => menace(g.cells[i], k.hold + step * (k.sweep || 0)));
      return;
    }
    const free = g.cells.map((_, i) => i).filter((i) => {
      const c = g.cells[i];
      return c.alive && c.threat === null && c.dry <= 0 && (g.kind === 'seca' || isEdge(g, i));
    });
    if (free.length) menace(g.cells[free[Math.floor(random(g) * free.length)]], k.hold);
  }

  // Avança o jogo e devolve o que aconteceu, para a tela animar.
  function step(g, dt) {
    const events = [];
    if (g.over) return events;
    const k = KINDS[g.kind];
    g.time += dt;
    if (g.refill > 0) {
      g.refill -= dt;
      if (g.refill <= 0) g.tools = k.tools;
    }
    // Nada de novo nos últimos segundos: toda ameaça termina antes do fim.
    g.wait -= dt;
    if (g.wait <= 0 && g.time < DURATION - k.hold - 2) {
      strike(g);
      g.wait += k.every[0] + (k.every[1] - k.every[0]) * progress(g);
    }
    g.cells.forEach((c, i) => {
      if (c.dry > 0) c.dry -= dt;
      if (c.threat === null) return;
      c.threat -= dt;
      if (g.kind === 'enchente' && c.threat > 0) {
        c.spread += dt;
        if (c.spread >= k.spread) {
          c.spread = 0;
          const next = neighbours(g, i);
          menace(g.cells[next[Math.floor(random(g) * next.length)]], k.hold);
        }
      }
      if (c.threat > 0) return;
      c.threat = null;
      c.spread = 0;
      if (c.covered) {
        c.covered = false;
        g.tools += 1;
        events.push({ i, did: 'held' });
      } else {
        c.alive = false;
        events.push({ i, did: 'lost' });
      }
    });
    if (g.time >= DURATION) g.over = true;
    return events;
  }

  function tap(g, i) {
    const c = g.cells[i];
    if (g.over || !c || !c.alive) return null;
    if (g.kind === 'geada' || g.kind === 'vento') {
      if (c.covered) {
        c.covered = false;
        g.tools += 1;
        return 'uncover';
      }
      if (!g.tools) return 'empty';
      c.covered = true;
      g.tools -= 1;
      return 'cover';
    }
    if (c.threat === null) return null;
    if (g.kind === 'seca') {
      if (!g.tools) return 'empty';
      g.tools -= 1;
    } else {
      c.dry = KINDS.enchente.dry;
      c.spread = 0;
    }
    c.threat = null;
    return 'save';
  }

  // Na seca, a água acaba e o balde precisa voltar ao poço.
  function refill(g) {
    if (g.kind !== 'seca' || g.refill > 0 || g.tools === KINDS.seca.tools || g.over) return false;
    g.tools = 0;
    g.refill = KINDS.seca.refill;
    return true;
  }

  // Uma estrela só por participar.
  function stars(g) {
    const share = saved(g) / SIZE;
    return share >= 0.8 ? 3 : share >= 0.55 ? 2 : 1;
  }

  const api = { DURATION, SIZE, KINDS, create, step, tap, refill, saved, stars };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Virada = api;
})(globalThis);
