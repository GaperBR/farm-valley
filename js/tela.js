// Liga as regras à página: desenha, recebe toques, salva e toca os sons.
(function () {
  'use strict';

  const R = globalThis.Regras;
  const A = globalThis.Arte;
  const KEY = 'farm-valley:save';
  const PREFS = 'farm-valley:som';
  const OWNER = 'farm-valley:aba';
  const AWAY_MS = 60 * 1000;

  const $ = (id) => document.getElementById(id);
  const now = () => Date.now();

  // ---- armazenamento (pode estar bloqueado pelo navegador) ----
  const store = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); return true; } catch { return false; } },
  };

  const savedText = store.get(KEY);
  let state = savedText && R.load(savedText, now());
  // Nunca apaga um save que não deu para ler: guarda uma cópia antes de começar outro.
  const unreadable = !!savedText && !state;
  if (unreadable) store.set(`${KEY}:ilegivel`, savedText);
  state = state || R.newGame(now());

  let tool = 'alface';
  let soundOn = store.get(PREFS) !== 'desligado';
  let stopped = false;
  let saveFailed = false;

  // ---- textos ----
  const SCALES = [[1e12, 'tri'], [1e9, 'bi'], [1e6, 'mi'], [1e4, 'mil']];
  function fmt(n) {
    // Trunca em vez de arredondar: o saldo nunca parece maior do que é.
    const [size, unit] = SCALES.find(([limit]) => n >= limit) || [];
    if (!size) return Math.floor(n).toLocaleString('pt-BR');
    const value = n / (unit === 'mil' ? 1000 : size);
    const digits = value < 100 ? 1 : 0;
    const cut = Math.floor(value * 10 ** digits + 1e-9) / 10 ** digits;
    return `${cut.toLocaleString('pt-BR', { maximumFractionDigits: digits })} ${unit}`;
  }
  const fmtPrice = (n) => (n < 100 ? n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : fmt(n));
  function fmtTime(ms) {
    const s = Math.ceil(ms / 1000);
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60);
    if (m < 10 && s % 60) return `${m}min ${s % 60}s`;
    if (m < 60) return `${m}min`;
    return m % 60 ? `${Math.floor(m / 60)}h ${m % 60}min` : `${m / 60}h`;
  }
  const plural = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many}`;
  const coin = () => A.icon('moeda');

  // ---- som ----
  const TUNES = { plant: [262], harvest: [523, 659], water: [392, 330], sell: [659, 784, 1047], buy: [392, 523, 784], no: [165] };
  let audio;
  function play(name) {
    if (!soundOn) return;
    try {
      audio = audio || new AudioContext();
      if (audio.state === 'suspended') audio.resume();
      TUNES[name].forEach((freq, i) => {
        const at = audio.currentTime + i * 0.06;
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.09, at);
        gain.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
        osc.connect(gain).connect(audio.destination);
        osc.start(at);
        osc.stop(at + 0.17);
      });
    } catch { /* sem áudio, o jogo segue */ }
  }

  // ---- avisos ----
  let toastTimer;
  function toast(text) {
    $('aviso').textContent = text;
    $('aviso').classList.add('ver');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('aviso').classList.remove('ver'), 2600);
  }

  // Só mexe na página quando o conteúdo muda.
  const lastHtml = new WeakMap();
  function html(el, text) {
    if (lastHtml.get(el) === text) return;
    lastHtml.set(el, text);
    el.innerHTML = text;
  }
  const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  const setClass = (el, text) => { if (el.className !== text) el.className = text; };

  // ---- canteiros ----
  const plots = Array.from({ length: R.MAX_PLOTS }, (_, i) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.dataset.i = i;
    const art = document.createElement('span');
    const plan = document.createElement('span');
    const time = document.createElement('span');
    plan.className = 'plano';
    time.className = 'tempo';
    el.append(art, plan, time);
    $('campo').append(el);
    return { el, art, plan, time };
  });

  function drawPlot(i, t) {
    const { el, art, plan, time } = plots[i];
    const plot = state.plots[i];
    if (!plot) {
      const next = i === state.plots.length;
      const cost = R.plotCost(state);
      setClass(el, `canteiro ${next ? 'abrir' : 'capim'}${next && state.coins >= cost ? ' pode' : ''}`);
      el.disabled = !next;
      el.setAttribute('aria-label', next ? `Abrir canteiro por ${fmt(cost)} moedas` : 'Terreno fechado');
      html(art, next ? `Abrir<span class="custo">${coin()}${fmt(cost)}</span>` : '');
      plan.hidden = true;
      time.hidden = true;
      return;
    }
    el.disabled = false;
    const ripe = R.isRipe(plot, t);
    const left = plot.readyAt - t;
    const small = plot.crop && !ripe && t - plot.plantedAt < (plot.readyAt - plot.plantedAt) * 0.4;
    setClass(el, `canteiro terra${plot.watered && !ripe ? ' molhado' : ''}${!plot.crop ? '' : ripe ? ' pronto' : small ? '' : ' crescendo'}${el.classList.contains('nasceu') ? ' nasceu' : ''}`);
    html(art, !plot.crop ? '' : small ? A.sprout() : A.plant(plot.crop));
    const changing = plot.crop && plot.plan !== plot.crop;
    plan.hidden = !changing;
    if (changing) html(plan, A.icon(plot.plan));
    time.hidden = !plot.crop || ripe;
    if (!time.hidden) setText(time, fmtTime(left));
    const name = plot.crop && R.CROP[plot.crop].name;
    const label = !name ? 'Canteiro vazio' : ripe ? `${name}, pronto para colher` : `${name}, crescendo${plot.watered ? ', regado' : ''}`;
    const full = `Canteiro ${i + 1}: ${label}`;
    if (el.getAttribute('aria-label') !== full) el.setAttribute('aria-label', full);
  }

  function float(i, cls, content) {
    const tag = document.createElement('span');
    tag.className = cls;
    tag.innerHTML = content;
    tag.addEventListener('animationend', () => tag.remove());
    plots[i].el.append(tag);
  }

  function touchPlot(i) {
    if (stopped || i >= state.plots.length) return;
    tick();
    const result = R.touch(state, i, tool, now());
    if (result.ok) {
      play(result.did === 'plan' ? 'plant' : result.did);
      if (result.did === 'harvest') float(i, 'voo', result.coins ? `+${fmt(result.coins)}` : '+1 caixa');
      if (result.did === 'water') float(i, 'voo', 'Regado');
      if (result.did === 'plan') toast(`Depois desta colheita: ${R.CROP[result.id].name}`);
      if (result.did === 'harvest' && !result.replanted) toast('Faltaram moedas para replantar');
      if (result.did !== 'plan' && result.did !== 'water') {
        const { el } = plots[i];
        el.classList.remove('nasceu');
        void el.offsetWidth;
        el.classList.add('nasceu');
        setTimeout(() => el.classList.remove('nasceu'), 300);
      }
    } else if (result.why === 'barn') {
      play('no');
      toast('Celeiro cheio. Venda na feira para abrir espaço.');
    } else if (result.why === 'coins') {
      play('no');
      toast('Faltam moedas para esta semente');
    } else if (result.why === 'seed') {
      toast('Escolha uma semente para plantar');
    }
    draw();
  }

  // Arrastar o dedo colhe, planta ou rega vários canteiros de uma vez.
  let dragging = null;
  const plotUnder = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.canteiro.terra');
  $('campo').addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.canteiro.terra');
    if (!el || e.button) return;
    if (el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId);
    dragging = { id: e.pointerId, seen: new Set([el]) };
    touchPlot(+el.dataset.i);
  });
  addEventListener('pointermove', (e) => {
    if (!dragging || e.pointerId !== dragging.id) return;
    if (!e.buttons) { dragging = null; return; }
    const el = plotUnder(e);
    if (!el || dragging.seen.has(el)) return;
    dragging.seen.add(el);
    touchPlot(+el.dataset.i);
  });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { dragging = null; });
  $('campo').addEventListener('click', (e) => {
    const el = e.target.closest('.canteiro');
    if (!el) return;
    if (el.classList.contains('abrir')) buy(() => R.buyPlot(state), R.plotCost(state));
    else if (e.detail === 0) touchPlot(+el.dataset.i); // teclado e leitor de tela
  });

  // ---- compras ----
  function buy(action, cost) {
    if (stopped) return false;
    tick();
    const missing = cost - state.coins;
    const ok = action();
    play(ok ? 'buy' : 'no');
    if (!ok) toast(missing > 0 ? `Faltam ${plural(Math.ceil(missing), 'moeda', 'moedas')}` : 'Ainda não dá para comprar');
    else save();
    draw();
    return ok;
  }

  const seeds = ['cuidar', ...R.CROPS.map((c) => c.id)].map((id) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.innerHTML = `${A.icon(id)}<b>${id === 'cuidar' ? 'Cuidar' : R.CROP[id].name}</b><span></span>`;
    el.addEventListener('click', () => {
      if (id === 'cuidar') tool = id;
      else if (state.crops[id]) {
        tool = id;
        toast(`${R.CROP[id].name} cresce em ${fmtTime(R.growMs(state, id))}`);
      }
      else if (R.nextCrop(state).id !== id) toast(`Libere ${R.nextCrop(state).name.toLowerCase()} primeiro`);
      else if (buy(() => R.buyCrop(state, id), R.CROP[id].unlock)) {
        tool = id;
        toast(`${R.CROP[id].name}: plantação liberada`);
      }
      draw();
    });
    $('sementes').append(el);
    return { id, el, info: el.lastElementChild };
  });

  function drawSeeds() {
    const next = R.nextCrop(state);
    for (const { id, el, info } of seeds) {
      const crop = R.CROP[id];
      const open = !crop || state.crops[id];
      const affordable = !open && next.id === id && state.coins >= crop.unlock;
      setClass(el, `semente${open ? '' : ' fechada'}${affordable ? ' pode' : ''}`);
      el.setAttribute('aria-pressed', String(tool === id));
      const text = !crop ? 'e regar' : !open ? fmt(crop.unlock) : crop.seed ? fmt(crop.seed) : 'grátis';
      setText(info, text);
      const label = !crop ? 'Cuidar: colher, regar e replantar o mesmo'
        : open ? `${crop.name}: semente ${crop.seed ? `${fmt(crop.seed)} moedas` : 'grátis'}, cresce em ${fmtTime(R.growMs(state, id))}`
          : `Liberar ${crop.name.toLowerCase()} por ${fmt(crop.unlock)} moedas`;
      if (el.title !== label) { el.title = label; el.setAttribute('aria-label', label); }
    }
  }

  // ---- feira ----
  const stalls = R.CROPS.map((crop) => {
    const el = document.createElement('article');
    el.className = 'placa';
    el.innerHTML = `${A.icon(crop.id)}<div><h3>${crop.name}</h3><div class="preco"><strong></strong><span></span></div><p></p></div>
      <div class="vender"><button type="button" class="botao"></button></div>`;
    const button = el.querySelector('button');
    button.addEventListener('click', () => sellAll([crop.id]));
    return { crop, el, price: el.querySelector('strong'), trend: el.querySelector('.preco span'), info: el.querySelector('p'), button };
  });
  const sellEverything = document.createElement('button');
  sellEverything.type = 'button';
  sellEverything.className = 'botao tudo';
  sellEverything.addEventListener('click', () => sellAll(R.CROPS.map((c) => c.id)));
  $('feira').append(sellEverything, ...stalls.map((s) => s.el));

  function sellAll(ids) {
    if (stopped) return;
    tick();
    const coins = ids.reduce((sum, id) => sum + R.sell(state, id, state.barn[id], now()), 0);
    if (coins) {
      play('sell');
      toast(`Venda feita: +${plural(coins, 'moeda', 'moedas')}`);
      save();
    }
    draw();
  }

  function drawMarket(t) {
    let sum = 0;
    for (const { crop, el, price, trend, info, button } of stalls) {
      el.hidden = !state.crops[crop.id];
      el.style.display = el.hidden ? 'none' : '';
      if (el.hidden) continue;
      const n = state.barn[crop.id];
      const { coins } = R.quote(state, crop.id, n, t);
      sum += coins;
      setText(price, fmtPrice(R.unitPrice(state, crop.id, t)));
      const demand = R.demandAt(state, crop.id, t);
      // Com a procura baixa o preço está se recuperando, qualquer que seja a maré.
      const up = demand < 0.9 || R.rising(crop.id, t);
      setClass(trend, up ? 'sobe' : 'desce');
      setText(trend, up ? '▲ subindo' : '▼ caindo');
      setText(info, demand < 0.9 ? 'Procura baixa, você vendeu muito' : `${plural(n, 'caixa', 'caixas')} no celeiro`);
      button.disabled = !n;
      html(button, n ? `Vender ${fmt(n)}<br>+${fmt(coins)}` : 'Sem caixas');
    }
    sellEverything.disabled = !sum;
    html(sellEverything, sum ? `Vender tudo ${coin()}${fmt(sum)}` : 'Colha para ter o que vender');
  }

  // ---- melhorias ----
  const pct = (x) => `${Math.round(x * 100)}%`;
  const EFFECT = {
    ajudante: (s) => (s.up.ajudante > 1 ? `${s.up.ajudante} ajudantes colhem e replantam, mesmo com o jogo fechado` : 'Colhe e replanta sozinho, mesmo com o jogo fechado'),
    caminhao: (s) => (s.up.caminhao ? `Celeiro cheio? Vende o que sobra por ${pct(R.truckRate(s))} do preço` : 'Vende o que não couber no celeiro, por 50% do preço'),
    celeiro: (s) => `Guarda ${R.capacity(s)} caixas. Próximo nível: ${R.capacity(s) + 15}`,
    adubo: (s) => (s.up.adubo ? `Plantas crescem ${pct(0.12 * s.up.adubo)} mais rápido` : 'Novas plantas crescem 12% mais rápido'),
    selecao: (s) => (s.up.selecao ? `Tudo vale ${pct(R.quality(s) - 1)} a mais` : 'Tudo o que você vende vale 15% a mais'),
  };
  const upgrades = R.UPGRADES.map((u) => {
    const el = document.createElement('article');
    el.className = 'placa melhoria';
    el.innerHTML = `${A.icon(u.id)}<div><h3>${u.name}</h3><p></p><p><b></b></p></div><button type="button" class="botao"></button>`;
    const button = el.querySelector('button');
    button.addEventListener('click', () => buy(() => R.buyUpgrade(state, u.id, now()), R.upgradeCost(state, u.id)));
    $('melhorias').append(el);
    return { u, info: el.querySelector('p'), level: el.querySelector('b'), button };
  });

  function drawUpgrades() {
    for (const { u, info, level, button } of upgrades) {
      const lvl = state.up[u.id];
      const cost = R.upgradeCost(state, u.id);
      const max = lvl >= u.max;
      setText(info, EFFECT[u.id](state));
      setText(level, `Nível ${lvl} de ${u.max}`);
      button.disabled = max || state.coins < cost;
      button.setAttribute('aria-label', max ? `${u.name} no máximo` : `Melhorar ${u.name} por ${fmt(cost)} moedas`);
      html(button, max ? 'Máximo' : `${coin()}${fmt(cost)}`);
    }
  }

  // ---- topo, objetivo e abas ----
  function drawTop() {
    setText($('moedas'), fmt(state.coins));
    const used = R.stored(state);
    setText($('caixas'), `${fmt(used)}/${R.capacity(state)}`);
    $('estoque').classList.toggle('cheio', used >= R.capacity(state));
  }

  function drawGoal() {
    const goal = R.goalStatus(state);
    if (!goal) return html($('objetivo'), '');
    const prize = `${coin()}${fmt(goal.reward)}`;
    html($('objetivo'), `<span>${goal.text}</span>${goal.done ? `<button type="button" class="premio">Receber ${prize}</button>`
      : `${goal.target > 1 ? `<b>${goal.value}/${goal.target}</b>` : ''}<span class="premio">${prize}</span>`}`);
  }
  $('objetivo').addEventListener('click', (e) => {
    if (stopped || !e.target.closest('button')) return;
    const reward = R.claimGoal(state);
    if (!reward) return;
    play('sell');
    toast(`Objetivo cumprido: +${plural(reward, 'moeda', 'moedas')}`);
    save();
    draw();
  });

  const wide = matchMedia('(min-width: 1000px)');
  let view = 'fazenda';
  function show(name) {
    view = name;
    // No computador a fazenda está sempre visível, e a banca mostra feira ou melhorias.
    const shown = wide.matches && view === 'fazenda' ? 'feira' : view;
    document.body.dataset.view = shown;
    for (const b of $('abas').children) b.setAttribute('aria-current', String(b.dataset.go === shown));
  }
  $('abas').addEventListener('click', (e) => {
    const go = e.target.closest('button')?.dataset.go;
    if (go) show(go);
  });
  wide.addEventListener('change', () => show(view));

  function draw() {
    const t = now();
    drawTop();
    drawGoal();
    for (let i = 0; i < R.MAX_PLOTS; i++) drawPlot(i, t);
    drawSeeds();
    drawMarket(t);
    drawUpgrades();
  }

  // ---- tempo ----
  function showAway(report, ripe) {
    const list = R.CROPS.filter((c) => report.harvested[c.id]);
    const parts = [`<p>Passaram ${fmtTime(report.ms)}.</p>`];
    if (list.length) {
      parts.push('<p>Seus ajudantes colheram:</p>', `<ul class="colhidos">${list.map((c) => `<li>${A.icon(c.id)}${fmt(report.harvested[c.id])} <span class="sr">${c.name}</span></li>`).join('')}</ul>`);
      if (report.trucked) parts.push(`<p>O caminhão vendeu ${plural(report.trucked, 'caixa', 'caixas')} por <b>${plural(report.truckCoins, 'moeda', 'moedas')}</b>.</p>`);
      if (report.seedCost) parts.push(`<p>Sementes custaram ${plural(report.seedCost, 'moeda', 'moedas')}.</p>`);
    }
    if (ripe) parts.push(`<p>${ripe === 1 ? 'Um canteiro está pronto' : `${ripe} canteiros estão prontos`} para colher.</p>`);
    if (R.stored(state) >= R.capacity(state)) parts.push('<p>O celeiro encheu. Venda na feira para abrir espaço.</p>');
    if (!list.length && !ripe) parts.push('<p>As plantas continuam crescendo.</p>');
    $('volta-texto').innerHTML = parts.join('');
    if (!$('volta').open) $('volta').showModal();
  }

  function tick() {
    if (stopped) return;
    const t = now();
    // O relógio do aparelho voltou com o jogo aberto: load() reacerta as horas.
    if (t < state.time - 1000) state = R.load(R.save(state), t);
    const report = R.advance(state, t);
    if (report.ms >= AWAY_MS) {
      const ripe = state.plots.filter((p) => R.isRipe(p, t)).length;
      if (state.plots.some((p) => p.crop) || report.jobs.length) showAway(report, ripe);
      save();
    } else if (!document.hidden) {
      for (const i of new Set(report.jobs)) float(i, 'chapeu', A.icon('ajudante'));
    }
  }

  function save() {
    if (stopped) return;
    const ok = store.set(KEY, R.save(state));
    if (!ok && !saveFailed) toast('Este navegador não deixou salvar o jogo');
    saveFailed = !ok;
  }

  // ---- uma aba por vez, para uma não gravar por cima da outra ----
  const tab = `${now()}-${Math.random()}`;
  store.set(OWNER, tab);
  addEventListener('storage', (e) => {
    if (stopped || e.key !== OWNER || !e.newValue || e.newValue === tab) return;
    stopped = true;
    document.querySelectorAll('dialog[open]').forEach((d) => d.close());
    $('outra-aba').showModal();
  });
  $('outra-aba').addEventListener('cancel', (e) => e.preventDefault());

  // ---- menu ----
  function drawSound() {
    $('som').textContent = soundOn ? 'Som ligado' : 'Som desligado';
    $('som').setAttribute('aria-pressed', String(soundOn));
  }
  const resetButton = $('recomecar');
  const disarm = () => { resetButton.dataset.armed = ''; resetButton.textContent = 'Recomeçar do zero'; };
  $('abrir-menu').addEventListener('click', () => { disarm(); drawSound(); $('menu').showModal(); });
  $('som').addEventListener('click', () => {
    soundOn = !soundOn;
    store.set(PREFS, soundOn ? 'ligado' : 'desligado');
    drawSound();
    play('sell');
  });
  resetButton.addEventListener('click', () => {
    if (!resetButton.dataset.armed) {
      resetButton.dataset.armed = '1';
      resetButton.textContent = 'Apagar esta fazenda? Toque de novo para confirmar';
      return;
    }
    state = R.newGame(now());
    tool = 'alface';
    save();
    $('menu').close();
    show('fazenda');
    draw();
  });

  // ---- início ----
  document.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = A.icon(el.dataset.icon); });
  show('fazenda');
  tick();
  save();
  draw();
  if (unreadable) toast('Não consegui ler o jogo salvo. Guardei uma cópia e comecei outra fazenda.');
  setInterval(() => { if (!document.hidden) { tick(); draw(); } }, 250);
  setInterval(() => { if (!document.hidden) { tick(); save(); } }, 10000);
  document.addEventListener('visibilitychange', () => { tick(); save(); draw(); });
  addEventListener('pagehide', save);
})();
