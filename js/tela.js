// Liga as regras à página: desenha, recebe toques, salva e toca os sons.
(function () {
  'use strict';

  const R = globalThis.Regras;
  const A = globalThis.Arte;
  const { TelaVirada, Cena, Abertura } = globalThis;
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
  const randomSeed = () => Math.floor(Math.random() * 2 ** 32);
  state = state || R.newGame(now(), randomSeed());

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
  // Igual a html(), mas devolve o foco ao mesmo botão depois de redesenhar.
  function htmlKeepingFocus(el, text) {
    const key = el.contains(document.activeElement) && document.activeElement.dataset.k;
    html(el, text);
    if (key && !el.contains(document.activeElement)) el.querySelector(`[data-k="${key}"]`)?.focus();
  }
  const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  const setClass = (el, text) => { if (el.className !== text) el.className = text; };

  // ---- clima e estações ----
  const WEATHER_TEXT = {
    sol: 'As plantas crescem no ritmo normal.',
    chuva: 'As plantas crescem 25% mais rápido e ninguém precisa regar.',
    seca: 'As plantas crescem 30% mais devagar. Regar ajuda mais que o normal.',
    geada: 'As plantas crescem 40% mais devagar.',
  };
  const WEATHER_START = { sol: 'O sol voltou', chuva: 'Começou a chover', seca: 'Começou uma seca', geada: 'Começou a gear' };
  const SEASON_START = { primavera: 'Chegou a primavera', verao: 'Chegou o verão', outono: 'Chegou o outono', inverno: 'Chegou o inverno' };
  const joinNames = (list) => list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} e ${list.at(-1)}`;

  function sky(t) {
    const spell = R.spellAt(state, t);
    return { spell, weather: R.weatherOf(state, spell), season: R.seasonOf(spell), left: R.spellStart(state, spell + 1) - t };
  }

  function drawSky(t) {
    const { spell, weather, season, left } = sky(t);
    document.body.dataset.estacao = season.id;
    document.body.dataset.tempo = weather.id;
    const next = [1, 2, 3].map((n) => R.weatherOf(state, spell + n));
    html($('ceu'), `<b>${season.name}</b><span class="agora">${A.icon(weather.id)}${weather.name}</span><span class="falta">${left < 60000 ? '1min' : `${Math.ceil(left / 60000)}min`}</span>
      <span class="proximos"><span class="sr">Depois: ${next.map((w) => w.name).join(', ')}.</span>${next.map((w) => A.icon(w.id)).join('')}</span>`);
  }

  $('ceu').addEventListener('click', () => {
    const t = now();
    const { spell, weather, season } = sky(t);
    const days = Math.ceil((R.SEASON - ((t - state.epoch) % R.SEASON)) / 864e5);
    const liked = R.CROPS.filter((c) => c.season === season.id).map((c) => c.name.toLowerCase());
    const clock = (n) => new Date(R.spellStart(state, spell + n)).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    $('previsao-titulo').textContent = `${season.name}, ${days === 1 ? 'último dia' : `faltam ${days} dias`}`;
    const turn = R.TURNS[season.id];
    $('previsao-texto').innerHTML = `<p>${joinNames(liked).replace(/^./, (c) => c.toUpperCase())} ${liked.length > 1 ? 'gostam' : 'gosta'} desta estação e ${liked.length > 1 ? 'crescem' : 'cresce'} 25% mais rápido.</p>
      <p><b>Agora, ${weather.name.toLowerCase()}:</b> ${WEATHER_TEXT[weather.id]}</p>
      <ul class="previsao">${[1, 2, 3, 4, 5].map((n) => { const w = R.weatherOf(state, spell + n); return `<li><span>${clock(n)}</span>${A.icon(w.id)}<b>${w.name}</b></li>`; }).join('')}</ul>
      <p>Chance de cada tempo na estação: ${joinNames(R.WEATHERS.map((w, i) => [w, season.odds[i]]).filter(([, odd]) => odd).map(([w, odd]) => `${w.name.toLowerCase()} ${odd}%`))}.</p>
      <p>No fim ${season.id === 'primavera' ? 'da' : 'do'} ${season.name.toLowerCase()} vem ${turn.id === 'vento' ? 'uma ventania' : `uma ${turn.name.toLowerCase()}`}. Você tem 24 horas para proteger a fazenda, ou a equipe cuida disso.</p>`;
    $('previsao').showModal();
  });

  // ---- virada de estação ----
  const lower = (text) => text.replace(/^./, (c) => c.toLowerCase());
  const pick2 = (n, one, many) => (n === 1 ? one : many);
  function turnText({ turn, changed, coins }) {
    const land = R.TERRAINS[turn.terrain];
    const won = `Você ganhou ${plural(coins, 'moeda', 'moedas')}.`;
    if (!changed.length) return won;
    return `${changed.length} ${pick2(changed.length, 'canteiro virou', 'canteiros viraram')} ${lower(land.name)}: ali ${land.text}. ${won}`;
  }

  function startTurn(kind, name, practice) {
    const own = state.plots.filter((p) => p.crop || p.plan)
      .map((p) => ({ crop: p.crop || p.plan, variety: p.crop ? p.variety : '' }));
    const plants = (own.length ? own : [{ crop: 'alface', variety: '' }])
      .map((p) => ({ crop: p.crop, name: R.varietyName(p.crop, p.variety), cls: varietyClass(p.variety).trim() }));
    TelaVirada.open({
      kind,
      name,
      plants,
      practice,
      sound: play,
      intro: practice ? 'É só um treino: nada muda na fazenda.' : 'Cada estrela melhora a terra de um canteiro. Você não perde nada se for mal.',
      onFinish(stars) {
        if (practice) return 'Foi um treino. Na virada de verdade, cada estrela melhora um canteiro.';
        tick();
        const done = R.finishTurn(state, stars, now());
        save();
        draw();
        return done ? turnText(done) : 'O prazo acabou, e a equipe já tinha cuidado desta virada.';
      },
    });
  }

  function drawAlert(t) {
    const turn = R.pendingTurn(state, t);
    $('alerta').hidden = !turn;
    $('objetivo').hidden = !!turn;
    if (turn) html($('alerta'), `${A.icon(turn.id)}<span><b>${turn.name}!</b> Proteger a fazenda</span>`);
  }
  $('alerta').addEventListener('click', () => {
    const turn = R.pendingTurn(state, now());
    if (turn && !stopped) startTurn(turn.id, turn.name, false);
  });
  for (const { id, name } of Object.values(R.TURNS)) {
    const el = document.createElement('button');
    el.type = 'button';
    el.innerHTML = `${A.icon(id)}${name}`;
    el.addEventListener('click', () => {
      $('previsao').close();
      startTurn(id, name, true);
    });
    $('treinos').append(el);
  }

  let lastSpell = R.spellAt(state, state.time);
  function announceSky(t, quiet) {
    const { spell, weather, season } = sky(t);
    if (spell === lastSpell) return;
    const before = lastSpell;
    lastSpell = spell;
    if (quiet) return;
    if (R.seasonOf(before) !== season) toast(SEASON_START[season.id]);
    else if (R.weatherOf(state, before) !== weather) toast(WEATHER_START[weather.id]);
  }

  // ---- sementes que aprendem ----
  const pctOf = (x) => `${Math.round(x * 100)}%`;
  const varietyClass = (v) => (v ? ` v-${v.replace('+', '-')}` : '');
  function varietyEffect(variety) {
    if (!variety) return 'Semente comum, sem vantagem no clima.';
    const names = R.traits(variety).map((t) => ({ sol: 'no sol', chuva: 'na chuva', seca: 'na seca', geada: 'na geada' })[t]);
    return `Cresce bem ${joinNames(names)}. Vale ${pctOf(R.varietyWorth(variety) - 1)} a mais.`;
  }

  // Uma novidade por vez, depois que o dedo sai da tela.
  const births = [];
  function showBirth() {
    if (!births.length || dragging || stopped || document.querySelector('dialog[open]')) return;
    const { id, variety } = births[0];
    $('nasceu').returnValue = '';
    $('nasceu-retrato').innerHTML = `<div class="${varietyClass(variety)}">${A.plant(id)}</div>`;
    $('nasceu-titulo').textContent = R.varietyName(id, variety);
    $('nasceu-texto').textContent = `${variety.includes('+') ? 'O cruzamento deu certo' : `Suas plantas aprenderam com ${{ sol: 'o sol', chuva: 'a chuva', seca: 'a seca', geada: 'a geada' }[variety]}`}. ${varietyEffect(variety)}`;
    $('nasceu').showModal();
    play('sell');
  }
  $('nasceu').addEventListener('close', () => {
    const born = births.shift();
    if (born && $('nasceu').returnValue === 'usar') R.chooseSeed(state, born.id, born.variety);
    save();
    draw();
  });

  function drawCollection() {
    if (document.body.dataset.view !== 'colecao') return;
    const cards = R.CROPS.filter((c) => state.crops[c.id]).map((c) => {
      const book = state.seeds[c.id];
      const pick = (v, icon, name) => `<button type="button" class="traco" data-k="${c.id}:${v}" data-use="${v}" aria-pressed="${book.use === v}">${icon}<b>${name}</b></button>`;
      const singles = R.WEATHERS.map((w) => (book.have.includes(w.id) ? pick(w.id, A.icon(w.id), w.seedName)
        : `<div class="traco aprendendo" title="Colheitas que viveram ${w.name.toLowerCase()}">${A.icon(w.id)}<b>${book.learn[w.id]}/${c.learn}</b><i style="width:${(book.learn[w.id] / c.learn) * 100}%"></i></div>`));
      const crosses = Object.entries(R.CROSS_NAMES).map(([key, name]) => {
        const icons = R.traits(key).map(A.icon).join('');
        if (book.have.includes(key)) return pick(key, `<span class="par">${icons}</span>`, name);
        if (!R.traits(key).every((t) => book.have.includes(t))) return '';
        const cost = R.crossCost(c.id);
        return `<button type="button" class="traco cruzar" data-k="${c.id}:x${key}" data-cross="${key}"><span class="par">${icons}</span><b>Cruzar</b><span class="custo">${coin()}${fmt(cost)}</span></button>`;
      }).join('');
      const origin = book.born[book.use];
      const when = origin ? ` ${origin.how === 'clima' ? 'Nasceu' : 'Cruzada'} em ${new Date(origin.at).toLocaleDateString('pt-BR')}, ${{ primavera: 'na primavera', verao: 'no verão', outono: 'no outono', inverno: 'no inverno' }[origin.season]}.` : '';
      return `<article class="placa pacote" data-crop="${c.id}">${A.icon(c.id)}<div><h3>${R.varietyName(c.id, book.use)}</h3><p>${varietyEffect(book.use)}${when}</p></div>
        <div class="tracos">${pick('', A.icon('selecao'), 'comum')}${singles.join('')}${crosses}</div></article>`;
    });
    htmlKeepingFocus($('colecao'), `<div class="resumo"><h2>Coleção: ${R.discovered(state)} de ${R.CROPS.length * R.allVarieties.length}</h2>
      <p>Cada colheita ensina à planta o tempo em que ela cresceu. Quando aprende, nasce uma semente nova.</p></div>${cards.join('')}`);
  }
  $('colecao').addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button || stopped) return;
    const { crop } = button.closest('article').dataset;
    if (button.dataset.cross) {
      const [a, b] = button.dataset.cross.split('+');
      if (buy(() => R.cross(state, crop, a, b, now()), R.crossCost(crop))) births.push({ id: crop, variety: button.dataset.cross });
      showBirth();
    } else if (R.chooseSeed(state, crop, button.dataset.use)) {
      play('plant');
      save();
      draw();
    }
  });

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
    const wet = !ripe && (plot.watered || document.body.dataset.tempo === 'chuva');
    setClass(el, `canteiro terra${wet ? ' molhado' : ''}${varietyClass(plot.variety)}${plot.terrain ? ` t-${plot.terrain}` : ''}${!plot.crop ? '' : ripe ? ' pronto' : small ? '' : ' crescendo'}${el.classList.contains('nasceu') ? ' nasceu' : ''}`);
    html(art, !plot.crop ? '' : small ? A.sprout() : A.plant(plot.crop));
    const changing = plot.crop && plot.plan !== plot.crop;
    plan.hidden = !changing;
    if (changing) html(plan, A.icon(plot.plan));
    time.hidden = !plot.crop || ripe;
    if (!time.hidden) setText(time, fmtTime(left));
    const name = plot.crop && R.varietyName(plot.crop, plot.variety);
    const label = !name ? 'Canteiro vazio' : ripe ? `${name}, pronto para colher` : `${name}, crescendo${plot.watered ? ', regado' : ''}`;
    const land = plot.terrain && R.TERRAINS[plot.terrain];
    const full = `Canteiro ${i + 1}: ${label}${land ? `. ${land.name}: ${land.text}` : ''}`;
    if (el.getAttribute('aria-label') !== full) { el.setAttribute('aria-label', full); el.title = land ? `${land.name}: ${land.text}` : ''; }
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
      Cena.agir(i, result.did);
      if (result.born) births.push(...result.born);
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
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { dragging = null; showBirth(); });
  $('campo').addEventListener('click', (e) => {
    const el = e.target.closest('.canteiro');
    if (!el) return;
    if (el.classList.contains('abrir')) buy(() => R.buyPlot(state), R.plotCost(state));
    else if (e.detail === 0) { touchPlot(+el.dataset.i); showBirth(); } // teclado e leitor de tela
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
    el.innerHTML = `${A.icon(id)}<b>${id === 'cuidar' ? 'Cuidar' : R.CROP[id].name}</b><span></span><i class="marca"></i>`;
    el.addEventListener('click', () => {
      if (id === 'cuidar') tool = id;
      else if (state.crops[id]) {
        tool = id;
        toast(`${R.varietyName(id, state.seeds[id].use)}: pronto em ${fmtTime(R.timeToGrow(state, id, now()))}`);
      }
      else if (R.nextCrop(state).id !== id) toast(`Libere ${R.nextCrop(state).name.toLowerCase()} primeiro`);
      else if (buy(() => R.buyCrop(state, id), R.CROP[id].unlock)) {
        tool = id;
        toast(`${R.CROP[id].name}: plantação liberada`);
      }
      draw();
    });
    $('sementes').append(el);
    return { id, el, info: el.querySelector('span'), mark: el.lastElementChild };
  });

  function drawSeeds() {
    const next = R.nextCrop(state);
    for (const { id, el, info, mark } of seeds) {
      const crop = R.CROP[id];
      const open = !crop || state.crops[id];
      const affordable = !open && next.id === id && state.coins >= crop.unlock;
      setClass(el, `semente${open ? '' : ' fechada'}${affordable ? ' pode' : ''}`);
      el.setAttribute('aria-pressed', String(tool === id));
      const text = !crop ? 'e regar' : !open ? fmt(crop.unlock) : crop.seed ? fmt(crop.seed) : 'grátis';
      setText(info, text);
      if (crop) html(mark, R.traits(state.seeds[id].use).map(A.icon).join(''));
      const label = !crop ? 'Cuidar: colher, regar e replantar o mesmo'
        : open ? `${crop.name}: semente ${crop.seed ? `${fmt(crop.seed)} moedas` : 'grátis'}, pronto em ${fmtTime(R.timeToGrow(state, id, now()))}`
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
      setText(info, demand < 0.9 ? 'Procura baixa agora' : n ? `${fmt(n)} no celeiro` : 'Nenhuma no celeiro');
      button.disabled = !n;
      html(button, n ? `Vender ${fmt(n)}<br>+${fmt(coins)}` : 'Sem caixas');
    }
    sellEverything.disabled = !sum;
    html(sellEverything, sum ? `Vender tudo ${coin()}${fmt(sum)}` : 'Colha para ter o que vender');
  }

  // ---- melhorias ----
  const EFFECT = {
    caminhao: (s) => (s.up.caminhao ? `Celeiro cheio? Vende o que sobra por ${pctOf(R.truckRate(s))} do preço` : 'Vende o que não couber no celeiro, por 50% do preço'),
    celeiro: (s) => `Guarda ${R.capacity(s)} caixas. Próximo nível: ${R.capacity(s) + 15}`,
    adubo: (s) => (s.up.adubo ? `Plantas crescem ${pctOf(0.12 * s.up.adubo)} mais rápido` : 'Novas plantas crescem 12% mais rápido'),
    selecao: (s) => (s.up.selecao ? `Tudo vale ${pctOf(R.quality(s) - 1)} a mais` : 'Tudo o que você vende vale 15% a mais'),
  };
  const upgrades = R.UPGRADES.filter((u) => u.id !== 'ajudante').map((u) => {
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

  // ---- equipe ----
  const TASK_NAME = { lavoura: 'Lavoura', rega: 'Rega', feira: 'Feira' };

  function drawTeam(t) {
    if (document.body.dataset.view !== 'equipe') return;
    const { weather } = sky(t);
    const tastes = (m) => `<p class="gostos"><span>Gosta ${A.icon(m.likes)}</span><span>Detesta ${A.icon(m.hates)}</span></p>`;
    const crew = state.helpers.map((h) => {
      const m = R.MEMBER[h.id];
      const speed = R.helperSpeed(state, h, t);
      const mood = weather.id === m.likes ? 'Rende mais com este tempo' : weather.id === m.hates ? 'Rende menos com este tempo' : 'No ritmo normal';
      return `<article class="placa pacote pessoa" data-id="${m.id}">${A.face(m.id)}<div><h3>${m.name}</h3>${tastes(m)}<p>${mood}: <b>${speed.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}x</b></p></div>
        <div class="tarefas" role="group" aria-label="Tarefa de ${m.name}">${R.TASKS.map((task) => `<button type="button" data-k="${m.id}:${task}" data-task="${task}" aria-pressed="${h.task === task}">${TASK_NAME[task]}${m.good === task ? A.icon('estrela') : ''}</button>`).join('')}</div></article>`;
    }).join('');
    const cost = R.upgradeCost(state, 'ajudante');
    const others = R.candidates(state).map((m) => `<article class="placa melhoria" data-id="${m.id}">${A.face(m.id)}<div><h3>${m.name}</h3>${tastes(m)}<p>Melhor na ${m.good}</p></div>
      <button type="button" class="botao" data-k="${m.id}:contratar" data-hire="1" ${state.coins < cost ? 'disabled' : ''} aria-label="Contratar ${m.name} por ${fmt(cost)} moedas">${coin()}${fmt(cost)}</button></article>`).join('');
    const nobody = state.helpers.length && !state.helpers.some((h) => h.task === 'lavoura');
    htmlKeepingFocus($('equipe'), `<div class="resumo"><p>${nobody ? '<b>Ninguém está na lavoura, então só você colhe.</b> ' : ''}A lavoura colhe e replanta, a rega acelera o que demora mais e a feira vende o que rende mais. A estrela marca a tarefa em que a pessoa é melhor.</p></div>
      ${crew}${others ? `<div class="resumo"><h2>Para contratar</h2></div>${others}` : ''}`);
  }
  $('equipe').addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button || stopped) return;
    const { id } = button.closest('article').dataset;
    if (button.dataset.hire) {
      if (buy(() => R.hire(state, id, now()), R.upgradeCost(state, 'ajudante'))) toast(`${R.MEMBER[id].name} entrou na equipe`);
      return;
    }
    tick();
    if (R.assign(state, id, button.dataset.task)) {
      play('plant');
      save();
      draw();
    }
  });

  // ---- topo, objetivo e abas ----
  function drawTop() {
    setText($('moedas'), fmt(state.coins));
    const used = R.stored(state);
    setText($('caixas'), `${fmt(used)}/${R.capacity(state)}`);
    $('nivel').style.width = `${Math.min(100, (used / R.capacity(state)) * 100)}%`;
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

  // As telas abrem como janelas sobre a fazenda, que continua viva atrás.
  const VIEWS = { fazenda: '', feira: 'Feira', colecao: 'Sementes', equipe: 'Equipe', melhorias: 'Melhorias' };
  let opener = null;
  function show(name) {
    document.body.dataset.view = name;
    $('banca-titulo').textContent = VIEWS[name];
    for (const b of $('abas').children) b.setAttribute('aria-expanded', String(b.dataset.go === name));
    if (name !== 'fazenda') document.querySelector('.rolagem').scrollTop = 0;
  }
  function closeView() {
    show('fazenda');
    opener?.focus({ preventScroll: true });
    opener = null;
  }
  $('abas').addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    if (document.body.dataset.view === button.dataset.go) return closeView();
    opener = button;
    show(button.dataset.go);
    draw();
    $('fechar').focus({ preventScroll: true });
  });
  $('fechar').addEventListener('click', closeView);
  $('veu').addEventListener('click', closeView);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.dataset.view !== 'fazenda' && !document.querySelector('dialog[open]')) closeView();
  });

  // Avisa na barra o que dá para fazer agora.
  function drawBadges() {
    const badge = {
      feira: R.stored(state),
      colecao: 0,
      equipe: +(R.candidates(state).length > 0 && state.coins >= R.upgradeCost(state, 'ajudante')),
      melhorias: R.UPGRADES.filter((u) => u.id !== 'ajudante' && state.up[u.id] < u.max && state.coins >= R.upgradeCost(state, u.id)).length,
    };
    for (const b of $('abas').children) {
      const n = badge[b.dataset.go];
      b.lastElementChild.hidden = !n;
      setText(b.lastElementChild, n > 99 ? '99+' : String(n));
    }
  }

  function draw() {
    const t = now();
    drawSky(t);
    drawTop();
    drawBadges();
    drawGoal();
    for (let i = 0; i < R.MAX_PLOTS; i++) drawPlot(i, t);
    drawSeeds();
    drawMarket(t);
    drawUpgrades();
    drawCollection();
    drawTeam(t);
    drawAlert(t);
    Cena.atualizar();
  }

  // ---- tempo ----
  function showAway(report, ripe) {
    const list = R.CROPS.filter((c) => report.harvested[c.id]);
    const parts = [`<p>Passaram ${fmtTime(report.ms)}.</p>`];
    const seen = R.WEATHERS.filter((w) => report.weather[w.id]);
    if (seen.length) parts.push(`<p>O tempo que fez:</p><ul class="colhidos">${seen.map((w) => `<li>${A.icon(w.id)}${report.weather[w.id]}x <span class="sr">${w.name}</span></li>`).join('')}</ul>`);
    if (list.length) {
      parts.push('<p>Seus ajudantes colheram:</p>', `<ul class="colhidos">${list.map((c) => `<li>${A.icon(c.id)}${fmt(report.harvested[c.id])} <span class="sr">${c.name}</span></li>`).join('')}</ul>`);
      if (report.trucked) parts.push(`<p>O caminhão vendeu ${plural(report.trucked, 'caixa', 'caixas')} por <b>${plural(report.truckCoins, 'moeda', 'moedas')}</b>.</p>`);
      if (report.stallCoins) parts.push(`<p>A feira rendeu <b>${plural(report.stallCoins, 'moeda', 'moedas')}</b>.</p>`);
      if (report.seedCost) parts.push(`<p>Sementes custaram ${plural(report.seedCost, 'moeda', 'moedas')}.</p>`);
    }
    for (const done of report.turns) parts.push(`<p><b>${done.turn.name}:</b> a equipe protegeu a fazenda. ${turnText(done)}</p>`);
    if (report.born.length) parts.push(`<p>${report.born.length === 1 ? 'Nasceu uma semente nova' : `Nasceram ${report.born.length} sementes novas`}${report.born.length <= 3 ? `: <b>${joinNames(report.born.map((b) => R.varietyName(b.id, b.variety)))}</b>` : ''}. Escolha o que plantar em Sementes.</p>`);
    if (ripe) parts.push(`<p>${ripe === 1 ? 'Um canteiro está pronto' : `${ripe} canteiros estão prontos`} para colher.</p>`);
    if (R.stored(state) >= R.capacity(state)) parts.push('<p>O celeiro encheu. Venda na feira para abrir espaço.</p>');
    if (!list.length && !ripe) parts.push('<p>As plantas continuam crescendo.</p>');
    $('volta-texto').innerHTML = parts.join('');
    if (!$('volta').open) $('volta').showModal();
    $('volta').scrollTop = 0;
  }

  function tick() {
    if (stopped) return;
    const t = now();
    // O relógio do aparelho voltou com o jogo aberto: load() reacerta as horas.
    if (t < state.time - 1000) state = R.load(R.save(state), t);
    const report = R.advance(state, t);
    announceSky(t, report.ms >= AWAY_MS);
    if (report.ms >= AWAY_MS) {
      const ripe = state.plots.filter((p) => R.isRipe(p, t)).length;
      if (state.plots.some((p) => p.crop) || report.jobs.length || report.turns.length) showAway(report, ripe);
      save();
    } else if (!document.hidden) {
      births.push(...report.born);
      for (const { index, helper } of report.jobs) Cena.ajudou(index, helper);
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
    state = R.newGame(now(), randomSeed());
    births.length = 0;
    lastSpell = 0;
    tool = 'alface';
    save();
    $('menu').close();
    show('fazenda');
    draw();
    openStory();
  });

  // ---- historinha e criação do fazendeiro ----
  function openStory(options) {
    Abertura.abrir({
      inicial: state.fazendeiro,
      som: () => soundOn,
      ...options,
      aoPronto(fazendeiro) {
        if (stopped) return;
        state.fazendeiro = fazendeiro;
        save();
        draw();
      },
    });
  }
  $('visual').addEventListener('click', () => { $('menu').close(); openStory({ so: 'criar' }); });
  $('historia').addEventListener('click', () => { $('menu').close(); openStory({ so: 'historia' }); });

  // ---- início ----
  document.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = A.icon(el.dataset.icon); });
  Cena.iniciar({ fazenda: $('fazenda'), campo: $('campo'), lerEstado: () => state });
  show('fazenda');
  tick();
  save();
  draw();
  if (unreadable) toast('Não consegui ler o jogo salvo. Guardei uma cópia e comecei outra fazenda.');
  if (!state.fazendeiro) openStory();
  setInterval(() => { if (!document.hidden) { tick(); draw(); showBirth(); } }, 250);
  setInterval(() => { if (!document.hidden) { tick(); save(); } }, 10000);
  document.addEventListener('visibilitychange', () => { tick(); save(); draw(); });
  addEventListener('pagehide', save);
})();
