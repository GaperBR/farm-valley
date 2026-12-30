// Liga as regras à página: desenha, recebe toques, salva e toca os sons.
(function () {
  'use strict';

  const R = globalThis.Regras;
  const A = globalThis.Arte;
  const { TelaVirada, Cena, Abertura, Cofre, Novidades } = globalThis;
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

  const cofre = Cofre.criar({ store, load: R.load, versao: Novidades.VERSAO });
  const { state: savedState, problema } = cofre.abrir(now());
  const randomSeed = () => Math.floor(Math.random() * 2 ** 32);
  // Quem começa agora não precisa das notas de atualizações passadas.
  const freshFarm = () => Object.assign(R.newGame(now(), randomSeed()), { vista: Novidades.VERSAO });
  let state = savedState || freshFarm();

  let tool = 'alface';
  let soundOn = store.get(PREFS) !== 'desligado';
  let stopped = !!problema; // parado, nada é gravado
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
    html($('ceu'), `${A.icon(weather.id)}<span class="agora"><b>${season.name}</b><span><span class="nome">${weather.name}, </span>${left < 60000 ? '1min' : `${Math.ceil(left / 60000)}min`}</span></span>
      <span class="proximos"><span class="sr">Depois: ${next.map((w) => w.name).join(', ')}.</span><span aria-hidden="true">Depois</span>${next.map((w) => A.icon(w.id)).join('')}</span>`);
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
      <p>No fim ${season.id === 'primavera' ? 'da' : 'do'} ${season.name.toLowerCase()} vem ${turn.id === 'vento' ? 'uma ventania' : `uma ${turn.name.toLowerCase()}`}. Você terá 24 horas para proteger a fazenda.</p>`;
    $('previsao').showModal();
  });

  // ---- virada de estação ----
  const lower = (text) => text.replace(/^./, (c) => c.toLowerCase());
  const pick2 = (n, one, many) => (n === 1 ? one : many);
  function turnText({ turn, changed, coins, trophy }) {
    const land = R.TERRAINS[turn.terrain];
    const won = `Você ganhou ${plural(coins, 'moeda', 'moedas')}.${trophy ? ` Troféu ${ofSeason(trophy.n)}: ${R.trophyOf(trophy).name}.` : ''}`;
    if (!changed.length) return won;
    return `${changed.length} ${pick2(changed.length, 'canteiro virou', 'canteiros viraram')} ${lower(land.name)}: ali ${land.text}. ${won}`;
  }

  function startTurn(kind, name, practice) {
    const own = state.plots.filter((p) => p.crop || p.plan)
      .map((p) => ({ crop: p.crop || p.plan, variety: p.crop ? p.variety : '' }));
    const plants = (own.length ? own : [{ crop: 'alface', variety: '' }])
      .map((p) => ({ crop: p.crop, name: R.seedName(state, p.crop, p.variety), cls: varietyClass(p.variety).trim() }));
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
    if (!births.length || Cena.ocupada() || stopped || document.querySelector('dialog[open]')) return;
    const { id, variety } = births[0];
    $('nasceu').returnValue = '';
    $('nasceu-retrato').innerHTML = `<div class="${varietyClass(variety)}">${A.plant(id)}</div>`;
    $('nasceu-titulo').textContent = R.varietyName(id, variety);
    $('nasceu-nome').value = '';
    $('nasceu-nome').placeholder = R.varietyName(id, variety);
    $('nasceu-texto').textContent = `${variety.includes('+') ? 'O cruzamento deu certo' : `Suas plantas aprenderam com ${{ sol: 'o sol', chuva: 'a chuva', seca: 'a seca', geada: 'a geada' }[variety]}`}. ${varietyEffect(variety)}`;
    $('nasceu').showModal();
    play('sell');
  }
  $('nasceu').addEventListener('close', () => {
    const born = births.shift();
    if (born) R.nameSeed(state, born.id, born.variety, $('nasceu-nome').value);
    if (born && $('nasceu').returnValue === 'usar') R.chooseSeed(state, born.id, born.variety);
    save();
    draw();
  });

  // Uma planta por vez: escolha em cima, detalhe e variedades embaixo.
  let bookCrop = 'alface';
  function drawCollection() {
    if (document.body.dataset.view !== 'colecao') return;
    $('banca-nota').textContent = `${R.discovered(state)} de ${R.CROPS.length * R.allVarieties.length}`;
    const shelf = R.CROPS.map((c) => {
      const open = state.crops[c.id];
      return `<button type="button" class="casa${open ? '' : ' fechada'}" data-k="ver:${c.id}" data-see="${c.id}" aria-pressed="${bookCrop === c.id}" aria-label="${c.name}${open ? '' : ', ainda não liberada'}" ${open ? '' : 'disabled'}>${A.icon(c.id)}</button>`;
    }).join('');
    const c = R.CROP[bookCrop];
    const book = state.seeds[c.id];
    const pick = (v, icon, name) => `<button type="button" class="traco casa" data-k="${c.id}:${v}" data-use="${v}" aria-pressed="${book.use === v}"><span class="par">${icon}</span><b>${name}</b></button>`;
    const singles = R.WEATHERS.map((w) => (book.have.includes(w.id) ? pick(w.id, A.icon(w.id), book.born[w.id].name || w.seedName)
      : `<div class="traco casa aprendendo" title="Colheitas que viveram ${w.name.toLowerCase()}"><span class="par">${A.icon(w.id)}</span><b>${book.learn[w.id]}/${c.learn}</b><i class="barra"><i style="width:${(book.learn[w.id] / c.learn) * 100}%"></i></i></div>`));
    const crosses = Object.entries(R.CROSS_NAMES).map(([key, name]) => {
      const icons = R.traits(key).map(A.icon).join('');
      if (book.have.includes(key)) return pick(key, icons, book.born[key].name || name);
      const ready = R.traits(key).every((t) => book.have.includes(t));
      if (!ready) return `<div class="traco casa misterio" title="Descubra as duas sementes para cruzar"><span class="par">${icons}</span><b>?</b></div>`;
      return `<button type="button" class="traco casa cruzar" data-k="${c.id}:x${key}" data-cross="${key}" aria-label="Cruzar por ${fmt(R.crossCost(c.id))} moedas"><span class="par">${icons}</span><b class="custo">${coin()}${fmt(R.crossCost(c.id))}</b></button>`;
    });
    const origin = book.born[book.use];
    const when = origin ? `${origin.how === 'clima' ? 'Nasceu' : 'Cruzada'} em ${new Date(origin.at).toLocaleDateString('pt-BR')}, ${origin.season === 'primavera' ? 'na' : 'no'} ${SEASON_NAME[origin.season]}.` : '';
    htmlKeepingFocus($('colecao'), `<div class="estante">${shelf}</div>
      <article class="ficha detalhe"><div class="vaso${varietyClass(book.use)}">${A.plant(c.id)}</div><div><h3>${R.seedName(state, c.id, book.use)}</h3><p>${varietyEffect(book.use)}${when && ` <span class="origem">${when}</span>`}</p></div>
        ${origin ? `<button type="button" class="nomear" data-k="nomear" data-name="${when}" aria-label="Dar nome a ${R.seedName(state, c.id, book.use)}">${A.icon('lapis')}</button>` : ''}</article>
      <div class="tracos">${pick('', A.icon('selecao'), 'comum')}${singles.join('')}${crosses.join('')}</div>
      <p class="dica">Cada colheita ensina à planta o tempo em que ela cresceu. Duas sementes aprendidas podem ser cruzadas.</p>`);
  }
  $('colecao').addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button || stopped) return;
    const crop = bookCrop;
    if (button.dataset.see) {
      bookCrop = button.dataset.see;
      draw();
    } else if (button.dataset.name) {
      const variety = state.seeds[crop].use;
      naming = { id: crop, variety };
      $('batizar').returnValue = '';
      $('batizar-texto').textContent = `${button.dataset.name} Sem nome, ela volta a ser ${R.varietyName(crop, variety)}.`;
      $('batizar-nome').value = state.seeds[crop].born[variety].name || '';
      $('batizar').showModal();
    } else if (button.dataset.cross) {
      const [a, b] = button.dataset.cross.split('+');
      if (buy(() => R.cross(state, crop, a, b, now()), R.crossCost(crop))) births.push({ id: crop, variety: button.dataset.cross });
      showBirth();
    } else if (R.chooseSeed(state, crop, button.dataset.use)) {
      play('plant');
      save();
      draw();
    }
  });

  let naming = null;
  $('batizar').addEventListener('close', () => {
    if ($('batizar').returnValue !== 'salvar' || !naming || stopped) return;
    R.nameSeed(state, naming.id, naming.variety, $('batizar-nome').value);
    save();
    draw();
  });

  // ---- pedidos e metas ----
  const SEASON_NAME = Object.fromEntries(R.SEASONS.map((s) => [s.id, s.name.toLowerCase()]));
  const seasonAt = (n) => R.SEASONS[n % R.SEASONS.length].id;
  const ofSeason = (n) => `${seasonAt(n) === 'primavera' ? 'da' : 'do'} ${SEASON_NAME[seasonAt(n)]}`;
  const faces = {};
  const neighborFace = (id) => faces[id] || (faces[id] = `<img class="icone rosto" src="${Personagem.retrato(Personagem.VIZINHOS[id]).toDataURL()}" alt="" draggable="false">`);
  const GOAL_TEXT = {
    colheita: () => 'Colher plantas <small>da estação valem 2</small>',
    pedidos: () => 'Entregar pedidos',
    sementes: (g) => (g.target ? 'Descobrir sementes novas' : 'Todas as sementes já descobertas'),
  };

  function drawOrders(t) {
    if (document.body.dataset.view !== 'metas') return;
    $('banca-nota').textContent = `Novos em ${fmtTime(R.ordersUntil(state, t) - t).replace(/min .*/, 'min')}`;
    const orders = state.orders.list.map((o, i) => {
      const who = R.NEIGHBOR[o.who];
      const has = Math.min(o.n, state.barn[o.crop]);
      const lesson = o.lesson && !state.seeds[o.crop].have.includes(o.lesson)
        ? `<span class="licao" title="Ensina a planta a viver ${{ sol: 'no sol', chuva: 'na chuva', seca: 'na seca', geada: 'na geada' }[o.lesson]}">+${R.lessonPoints(o.crop)}${A.icon(o.lesson)}<span class="sr">de experiência</span></span>` : '';
      return `<article class="ficha pedido${o.done ? ' feito' : ''}">${neighborFace(o.who)}<div><h3>${who.name}</h3><p class="motivo">${who.for}</p>
        <p class="quer">${A.icon(o.crop)}<b>${o.done ? o.n : `${fmt(has)}/${fmt(o.n)}`}</b><span class="sr">${R.GOOD[o.crop].name}</span>${lesson}</p></div>
        ${o.done ? '<b class="entregue">Entregue</b>' : `<button type="button" class="botao" data-k="pedido:${i}" data-order="${i}" ${R.canDeliver(state, i) ? '' : 'disabled'} aria-label="Entregar ${o.n} caixas de ${R.GOOD[o.crop].name.toLowerCase()} por ${fmt(o.coins)} moedas"><span>Entregar</span><span class="custo">${coin()}${fmt(o.coins)}</span></button>`}</article>`;
    }).join('');
    const { n } = state.season;
    const days = Math.max(1, Math.ceil((R.seasonStart(state, n + 1) - t) / 864e5));
    const goals = R.seasonGoals(state).map((g) => `<li class="${g.done ? 'feita' : ''}">${A.icon(g.done ? 'estrela' : 'estrelavazia')}<span>${GOAL_TEXT[g.id](g)}</span><b>${g.target ? `${fmt(g.value)}/${fmt(g.target)}` : ''}</b></li>`).join('');
    const year = Math.floor(n / R.SEASONS.length);
    const shelf = R.SEASONS.map((season, k) => {
      const at = year * R.SEASONS.length + k;
      const won = state.trophies.find((x) => x.n === at);
      const kind = won && R.trophyOf(won);
      return `<li class="${kind ? '' : 'vazio'}">${A.icon(kind ? kind.id : 'ouro')}<span>${season.name}</span><span class="sr">${kind ? `troféu de ${kind.name}` : 'sem troféu'}</span></li>`;
    }).join('');
    const bonus = R.trophyBonus(state);
    htmlKeepingFocus($('metas'), `<div class="pedidos">${orders}</div>
      <section class="ficha temporada"><h3>Metas ${ofSeason(n)} <small>${days === 1 ? 'último dia' : `faltam ${days} dias`}</small></h3>
        <ul class="lista-metas">${goals}<li>${A.icon('estrelavazia')}<span>Ganhar ${R.TROPHY_STARS} estrelas na virada</span><b>no fim</b></li></ul>
        <ul class="trofeus" aria-label="Troféus do ano ${year + 1}">${shelf}</ul>
        <p class="dica">${bonus ? `Seus troféus fazem tudo valer ${pctOf(bonus)} a mais.` : 'Cada troféu faz tudo valer mais, para sempre.'}</p></section>`);
  }
  $('metas').addEventListener('click', (e) => {
    const button = e.target.closest('[data-order]');
    if (!button || stopped) return;
    tick();
    const got = R.deliver(state, +button.dataset.order, now());
    if (got) {
      births.push(...got.born);
      play('sell');
      toast(`Pedido entregue: +${plural(got.coins, 'moeda', 'moedas')}`);
      save();
    }
    draw();
    showBirth();
  });

  // ---- canteiros ----
  // A fazenda é pintada em js/cena.js. Estes botões invisíveis servem ao teclado e ao leitor de tela.
  const plots = Array.from({ length: R.MAX_PLOTS }, (_, i) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'sr';
    el.addEventListener('focus', () => Cena.destacar(i));
    el.addEventListener('blur', () => Cena.destacar(-1));
    el.addEventListener('click', () => {
      if (i === state.plots.length) buyPlot();
      else { touchPlot(i); showBirth(); }
    });
    $('campo').append(el);
    return el;
  });

  function drawPlot(i, t) {
    const el = plots[i];
    const plot = state.plots[i];
    if (!plot) {
      el.disabled = i !== state.plots.length;
      const text = el.disabled ? 'Terreno fechado' : `Abrir canteiro por ${fmt(R.plotCost(state))} moedas`;
      if (el.getAttribute('aria-label') !== text) el.setAttribute('aria-label', text);
      return;
    }
    el.disabled = false;
    const name = plot.crop && R.seedName(state, plot.crop, plot.variety);
    const label = !name ? 'Canteiro vazio' : R.isRipe(plot, t) ? `${name}, pronto para colher` : `${name}, crescendo${plot.watered ? ', regado' : ''}`;
    const land = plot.terrain && R.TERRAINS[plot.terrain];
    const full = `Canteiro ${i + 1}: ${label}${land ? `. ${land.name}: ${land.text}` : ''}`;
    if (el.getAttribute('aria-label') !== full) el.setAttribute('aria-label', full);
  }
  const buyPlot = () => buy(() => R.buyPlot(state), R.plotCost(state));

  function touchPlot(i) {
    if (stopped || i >= state.plots.length) return;
    tick();
    const result = R.touch(state, i, tool, now());
    if (result.ok) {
      Cena.agir(i, result.did);
      if (result.born) births.push(...result.born);
      play(result.did === 'plan' ? 'plant' : result.did);
      if (result.did === 'harvest') Cena.flutuar(i, result.coins ? `+${fmt(result.coins)}` : '+1 caixa');
      if (result.did === 'water') Cena.flutuar(i, 'Regado');
      if (result.did === 'plan') toast(`Depois desta colheita: ${R.CROP[result.id].name}`);
      if (result.did === 'harvest' && !result.replanted) toast('Faltaram moedas para replantar');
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

  // ---- animais ----
  const HOME = { galinheiro: 'o galinheiro', curral: 'o curral', chiqueiro: 'o chiqueiro' };
  const boxes = (n, id) => `${plural(n, 'caixa', 'caixas')} de ${R.GOOD[id].name.toLowerCase()}`;

  function tendPen(id) {
    if (stopped) return;
    tick();
    const a = R.ANIMAL[id];
    const result = R.tend(state, id, now());
    const food = R.CROP[a.feed].name.toLowerCase();
    if (result.ok) {
      Cena.cuidar(id, result.did);
      Cena.flutuar(id, result.did === 'collect' ? `+${fmt(result.n)} ${A.icon(a.gives)}` : A.icon(result.did === 'pet' ? 'carinho' : a.feed));
      play({ collect: 'harvest', feed: 'plant', pet: 'water' }[result.did]);
      if (result.did === 'collect') toast(`Você recolheu ${boxes(result.n, a.gives)}${result.fed ? '' : R.mealsFor(state, id, true) ? '. Toque de novo para alimentar' : `. Falta ${food} para a próxima rodada`}`);
      save();
    } else if (result.why === 'closed') {
      showPens();
    } else if (result.why === 'wait') {
      toast(`Elas já ganharam carinho. Pronto em ${fmtTime(state.pens[id].readyAt - now())}`.replace('Elas já', a.id === 'porco' ? 'Eles já' : 'Elas já'));
    } else {
      play('no');
      toast(result.why === 'barn' ? 'Celeiro cheio. Venda na feira para abrir espaço.' : `Faltam caixas de ${food} no celeiro`);
    }
    draw();
  }
  function showPens() {
    opener = null;
    show('animais');
    draw();
    $('fechar').focus({ preventScroll: true });
  }

  function drawPens(t) {
    if (document.body.dataset.view !== 'animais') return;
    const { weather } = sky(t);
    htmlKeepingFocus($('animais'), R.ANIMALS.map((a) => {
      const pen = state.pens[a.id];
      const give = R.GOOD[a.gives];
      const recipe = `<p class="receita"><span>${fmt(a.eats * (pen.open ? pen.n : 1))}${A.icon(a.feed)}<span class="sr">${R.CROP[a.feed].name}</span></span>${A.icon('seta')}<span>${pen.open ? pen.n : 1}${A.icon(a.gives)}<span class="sr">${give.name}</span></span><span>${fmtTime(a.time)}</span></p>`;
      const taste = `<p class="gostos"><span>${pen.open && weather.id === a.likes ? '<b class="sobe">Gosta</b>' : 'Gosta'} ${A.icon(a.likes)}<span class="sr">${R.WEATHER[a.likes].name}</span></span><span>${pen.open && weather.id === a.hates ? '<b class="desce">Detesta</b>' : 'Detesta'} ${A.icon(a.hates)}<span class="sr">${R.WEATHER[a.hates].name}</span></span></p>`;
      if (!pen.open) {
        return `<article class="ficha criacao"><div class="vaso retrato-bicho">${A.icon(a.id)}</div><div class="sobre"><h3>${a.name}</h3>${recipe}${taste}</div>
          <button type="button" class="botao" data-k="abrir:${a.id}" data-open="${a.id}" ${state.coins < a.open ? 'disabled' : ''} aria-label="Abrir ${HOME[a.home]} por ${fmt(a.open)} moedas"><span>Abrir ${HOME[a.home]}</span><span class="custo">${coin()}${fmt(a.open)}</span></button></article>`;
      }
      const ready = R.isReady(pen, t);
      const has = state.barn[a.feed];
      const meals = R.mealsFor(state, a.id, true);
      const action = ready ? [`Recolher`, `${pen.load}${A.icon(a.gives)}`, `Recolher ${boxes(pen.load, a.gives)}`]
        : !pen.load ? ['Alimentar', `${fmt(has)}/${fmt(R.mealSize(state, a.id))}${A.icon(a.feed)}`, `Alimentar com ${R.CROP[a.feed].name.toLowerCase()}`]
          : ['Carinho', A.icon('carinho'), 'Fazer carinho: a produção termina antes'];
      const off = ready ? false : !pen.load ? !meals : pen.petted;
      const cost = R.animalCost(state, a.id);
      const full = pen.n >= a.max;
      const done = ready ? 100 : pen.load ? ((t - pen.fedAt) / (pen.readyAt - pen.fedAt)) * 100 : 0;
      const status = ready ? 'Pronto para recolher' : pen.load ? `Pronto em ${fmtTime(pen.readyAt - t)}` : 'Com fome';
      return `<article class="ficha criacao"><div class="vaso retrato-bicho">${A.icon(a.id)}</div><div class="sobre"><h3>${a.name} <small>${pen.n} de ${a.max}</small></h3>${recipe}${taste}</div>
        <div class="rodada"><span>${status}</span><i class="barra"><i style="width:${done.toFixed(0)}%"></i></i></div>
        <button type="button" class="botao" data-k="cuidar:${a.id}" data-tend="${a.id}" ${off ? 'disabled' : ''} aria-label="${action[2]}"><span>${action[0]}</span><span class="custo">${action[1]}</span></button>
        <button type="button" class="botao claro" data-k="mais:${a.id}" data-more="${a.id}" ${full || state.coins < cost ? 'disabled' : ''} aria-label="${full ? 'Criação completa' : `Comprar mais um animal por ${fmt(cost)} moedas`}">${full ? 'Completo' : `<span>+1</span><span class="custo">${coin()}${fmt(cost)}</span>`}</button></article>`;
    }).join('') + '<p class="dica">Comida de sementes especiais deixa o produto mais valioso. Na fazenda, toque nos animais para cuidar deles.</p>');
  }
  $('animais').addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button || stopped) return;
    const { open, more, tend } = button.dataset;
    if (tend) tendPen(tend);
    else if (more) buy(() => R.buyAnimal(state, more), R.animalCost(state, more));
    else if (buy(() => R.openPen(state, open), R.ANIMAL[open].open)) {
      // Mostra a criação nova: é lá que se cuida dela.
      const a = R.ANIMAL[open];
      closeView();
      Cena.mostrar(open);
      toast(`Toque nos animais para dar ${R.CROP[a.feed].name.toLowerCase()} e receber ${R.GOOD[a.gives].name.toLowerCase()}`);
    }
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

  function pickSeed(id) {
    if (stopped) return;
    if (id === 'cuidar' || state.crops[id]) tool = id;
    else if (R.nextCrop(state).id !== id) toast(`Libere ${R.nextCrop(state).name.toLowerCase()} primeiro`);
    else if (buy(() => R.buyCrop(state, id), R.CROP[id].unlock)) {
      tool = id;
      toast(`${R.CROP[id].name}: plantação liberada`);
    }
    draw();
  }
  const seeds = ['cuidar', ...R.CROPS.map((c) => c.id)].map((id, i) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.innerHTML = `${A.icon(id)}<span></span><i class="marca"></i><kbd aria-hidden="true">${i + 1}</kbd>`;
    el.addEventListener('click', () => pickSeed(id));
    $('sementes').append(el);
    return { id, el, info: el.querySelector('span'), mark: el.querySelector('.marca') };
  });
  // No computador, as teclas de 1 a 7 escolhem a semente.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input') || document.querySelector('dialog[open]') || document.body.dataset.view !== 'fazenda') return;
    const seed = /^[1-7]$/.test(e.key) && seeds[e.key - 1];
    if (seed) pickSeed(seed.id);
  });

  function drawSeeds() {
    const next = R.nextCrop(state);
    for (const { id, el, info, mark } of seeds) {
      const crop = R.CROP[id];
      const open = !crop || state.crops[id];
      const affordable = !open && next.id === id && state.coins >= crop.unlock;
      setClass(el, `semente casa${open ? '' : ' fechada'}${affordable ? ' pode' : ''}`);
      el.setAttribute('aria-pressed', String(tool === id));
      setText(info, !crop ? 'cuidar' : !open ? fmt(crop.unlock) : crop.seed ? fmt(crop.seed) : 'grátis');
      if (crop) html(mark, open ? R.traits(state.seeds[id].use).map(A.icon).join('') : affordable ? '' : A.icon('cadeado'));
      const label = !crop ? 'Cuidar: colher, regar e replantar o mesmo'
        : open ? `${R.seedName(state, id, state.seeds[id].use)}: semente ${crop.seed ? `${fmt(crop.seed)} moedas` : 'grátis'}, pronta em ${fmtTime(R.timeToGrow(state, id, now()))}`
          : `Liberar ${crop.name.toLowerCase()} por ${fmt(crop.unlock)} moedas`;
      if (el.title !== label) { el.title = label; el.setAttribute('aria-label', label); }
    }
    html($('legenda'), tool === 'cuidar' ? '<b>Cuidar</b> <span>colhe, rega e replanta</span>'
      : `<b>${R.seedName(state, tool, state.seeds[tool].use)}</b> <span>pronta em ${fmtTime(R.timeToGrow(state, tool, now()))}</span>`);
  }

  // ---- feira ----
  const penOf = (id) => R.ANIMALS.find((a) => a.gives === id);
  const stalls = R.GOODS.map((crop) => {
    const el = document.createElement('article');
    el.className = 'ficha oferta';
    el.innerHTML = `${A.icon(crop.id)}<div><h3>${crop.name}</h3><p></p></div><div class="preco"><strong></strong><span></span></div>
      <button type="button" class="botao"></button>`;
    const button = el.querySelector('button');
    button.addEventListener('click', () => sellAll([crop.id]));
    return { crop, el, price: el.querySelector('strong'), trend: el.querySelector('.preco span'), info: el.querySelector('p'), button };
  });
  const sellEverything = document.createElement('button');
  sellEverything.type = 'button';
  sellEverything.className = 'botao tudo';
  sellEverything.addEventListener('click', () => sellAll(R.GOODS.map((c) => c.id), true));
  $('feira').append(...stalls.map((s) => s.el), sellEverything);

  // Vendendo tudo de uma vez, as caixas dos pedidos do dia e a comida dos animais ficam guardadas.
  function sellAll(ids, keep) {
    if (stopped) return;
    tick();
    const coins = ids.reduce((sum, id) => sum + R.sell(state, id, state.barn[id] - (keep ? R.kept(state, id) : 0), now()), 0);
    if (coins) {
      play('sell');
      toast(`Venda feita: +${plural(coins, 'moeda', 'moedas')}`);
      save();
    }
    draw();
  }

  function drawMarket(t) {
    let sum = 0;
    let kept = 0;
    for (const { crop, el, price, trend, info, button } of stalls) {
      const pen = penOf(crop.id);
      const open = pen ? state.pens[pen.id].open || state.barn[crop.id] > 0 : state.crops[crop.id];
      el.classList.toggle('fechada', !open);
      button.hidden = !open;
      if (!open) {
        setText(price, '');
        setText(trend, '');
        html(info, pen ? `Abra ${HOME[pen.home]}` : `Libere por ${fmt(crop.unlock)} moedas`);
        continue;
      }
      const n = state.barn[crop.id];
      const { coins } = R.quote(state, crop.id, n, t);
      const promised = R.kept(state, crop.id);
      kept += promised;
      sum += R.quote(state, crop.id, n - promised, t).coins;
      setText(price, fmtPrice(R.unitPrice(state, crop.id, t)));
      const demand = R.demandAt(state, crop.id, t);
      // Com a procura baixa o preço está se recuperando, qualquer que seja a maré.
      const up = demand < 0.9 || R.rising(crop.id, t);
      setClass(trend, up ? 'sobe' : 'desce');
      setText(trend, up ? 'subindo' : 'caindo');
      html(info, `${demand < 0.9 ? 'procura baixa' : plural(n, 'caixa', 'caixas')}${promised ? ` <span class="prometidas" title="Guardadas para pedidos e animais">${A.icon('pedidos')}${fmt(promised)}<span class="sr"> guardadas para pedidos e animais</span></span>` : ''}`);
      button.disabled = !n;
      html(button, n ? `${coin()}${fmt(coins)}` : 'Vender');
      button.setAttribute('aria-label', n ? `Vender ${fmt(n)} ${crop.name.toLowerCase()} por ${fmt(coins)} moedas` : `Nada de ${crop.name.toLowerCase()} para vender`);
    }
    sellEverything.disabled = !sum;
    html(sellEverything, sum ? `Vender ${kept ? 'o resto' : 'tudo'} por ${coin()}${fmt(sum)}` : kept ? 'O resto é dos pedidos e animais' : 'Colha para ter o que vender');
  }

  // ---- melhorias ----
  const EFFECT = {
    caminhao: (s) => `Vende o que não couber, por ${s.up.caminhao ? pctOf(R.truckRate(s)) : '50%'} do preço`,
    celeiro: (s) => `Guarda ${R.capacity(s)} caixas. Depois: ${R.capacity(s) + 15}`,
    adubo: (s) => `Plantas crescem ${pctOf(0.12 * (s.up.adubo || 1))} mais rápido`,
    selecao: (s) => `Tudo vale ${pctOf(0.15 * (s.up.selecao || 1))} a mais`,
  };
  const upgrades = R.UPGRADES.filter((u) => u.id !== 'ajudante').map((u) => {
    const el = document.createElement('article');
    el.className = 'ficha melhoria';
    el.innerHTML = `${A.icon(u.id)}<div><h3>${u.name}</h3><b></b><p></p></div><button type="button" class="botao"></button>`;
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
  const TASK_NAME = { lavoura: 'Lavoura', rega: 'Rega', feira: 'Feira', bichos: 'Animais' };
  const TASK_ICON = { lavoura: 'milho', rega: 'cuidar', feira: 'feira', bichos: 'galinha' };
  const TASK_TEXT = { lavoura: 'Colhe e replanta.', rega: 'Acelera o que demora mais.', feira: 'Vende o que rende mais.', bichos: 'Recolhe e alimenta, se houver comida para todos.' };
  let person = '';

  function drawTeam(t) {
    if (document.body.dataset.view !== 'equipe') return;
    const { weather } = sky(t);
    const helperOf = (id) => state.helpers.find((h) => h.id === id);
    if (!person) person = (state.helpers[0] || R.TEAM[0]).id;
    $('banca-nota').textContent = `${state.helpers.length} de ${R.TEAM.length}`;
    const crowd = R.TEAM.map((m) => {
      const h = helperOf(m.id);
      return `<button type="button" class="casa pessoa-casa${h ? '' : ' fora'}" data-k="ver:${m.id}" data-see="${m.id}" aria-pressed="${person === m.id}" aria-label="${m.name}, ${h ? TASK_NAME[h.task].toLowerCase() : 'para contratar'}">${A.face(m.id)}<b>${m.name}</b>${h ? `<i class="marca">${A.icon(TASK_ICON[h.task])}</i>` : ''}</button>`;
    }).join('');
    const m = R.MEMBER[person];
    const h = helperOf(person);
    const cost = R.upgradeCost(state, 'ajudante');
    const mood = !h ? `É melhor na ${m.good}.` : `${weather.id === m.likes ? 'Está feliz com este tempo' : weather.id === m.hates ? 'Não gosta deste tempo' : 'No ritmo normal'}: <b>${R.helperSpeed(state, h, t).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}x</b>`;
    const nobody = state.helpers.length && !state.helpers.some((x) => x.task === 'lavoura');
    htmlKeepingFocus($('equipe'), `<div class="turma">${crowd}</div>
      <article class="ficha detalhe pessoa-ficha"><div class="vaso retrato-pessoa">${A.face(m.id)}</div><div><h3>${m.name}</h3>
        <p class="gostos"><span>Gosta ${A.icon(m.likes)}</span><span>Detesta ${A.icon(m.hates)}</span></p><p>${mood}</p></div>
      ${h ? `<div class="tarefas" role="group" aria-label="Tarefa de ${m.name}">${R.TASKS.map((task) => `<button type="button" class="casa" data-k="${m.id}:${task}" data-task="${task}" aria-pressed="${h.task === task}">${A.icon(TASK_ICON[task])}<b>${TASK_NAME[task]}</b>${m.good === task ? `<i class="marca">${A.icon('estrela')}</i>` : ''}</button>`).join('')}</div>
        <p class="dica">${nobody ? 'Ninguém está na lavoura, então só você colhe.' : `${TASK_TEXT[h.task]} A estrela marca o que ${m.name} faz melhor.`}</p>`
    : `<button type="button" class="botao contratar" data-k="${m.id}:contratar" data-hire="1" ${state.coins < cost ? 'disabled' : ''}>Contratar por ${coin()}${fmt(cost)}</button>`}</article>`);
  }
  $('equipe').addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button || stopped) return;
    if (button.dataset.see) {
      person = button.dataset.see;
      draw();
      return;
    }
    const id = person;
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
  const VIEWS = { fazenda: '', metas: 'Pedidos', feira: 'Feira', animais: 'Animais', colecao: 'Álbum', equipe: 'Equipe', melhorias: 'Melhorias' };
  let opener = null;
  function show(name) {
    document.body.dataset.view = name;
    $('banca-titulo').textContent = VIEWS[name];
    $('banca-nota').textContent = '';
    for (const b of $('marcadores').children) b.setAttribute('aria-pressed', String(b.dataset.go === name));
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
    opener = button;
    show(button.dataset.go);
    draw();
    $('fechar').focus({ preventScroll: true });
  });
  $('marcadores').addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    show(button.dataset.go);
    draw();
  });
  $('fechar').addEventListener('click', closeView);
  $('veu').addEventListener('click', closeView);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.dataset.view !== 'fazenda' && !document.querySelector('dialog[open]')) closeView();
  });

  // Avisa na barra o que dá para fazer agora.
  function drawBadges() {
    const badge = {
      metas: state.orders.list.filter((_, i) => R.canDeliver(state, i)).length,
      feira: R.stored(state),
      animais: R.ANIMALS.filter((a) => {
        const pen = state.pens[a.id];
        return pen.open ? R.isReady(pen, now()) || (!pen.load && R.mealsFor(state, a.id, true) > 0) : state.coins >= a.open;
      }).length,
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
    drawOrders(t);
    drawMarket(t);
    drawPens(t);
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
    }
    const made = R.PRODUCTS.filter((p) => report.made[p.id]);
    if (made.length) parts.push('<p>Os animais produziram:</p>', `<ul class="colhidos">${made.map((p) => `<li>${A.icon(p.id)}${fmt(report.made[p.id])} <span class="sr">${p.name}</span></li>`).join('')}</ul>`);
    if (list.length || made.length) {
      if (report.trucked) parts.push(`<p>O caminhão vendeu ${plural(report.trucked, 'caixa', 'caixas')} por <b>${plural(report.truckCoins, 'moeda', 'moedas')}</b>.</p>`);
      if (report.stallCoins) parts.push(`<p>A feira rendeu <b>${plural(report.stallCoins, 'moeda', 'moedas')}</b>.</p>`);
      if (report.seedCost) parts.push(`<p>Sementes custaram ${plural(report.seedCost, 'moeda', 'moedas')}.</p>`);
    }
    for (const won of report.trophies) parts.push(`<p><b>Troféu de ${R.trophyOf(won).name}</b> nas metas ${ofSeason(won.n)}.</p>`);
    for (const done of report.turns) parts.push(`<p><b>${done.turn.name}:</b> a equipe protegeu a fazenda. ${turnText(done)}</p>`);
    if (report.born.length) parts.push(`<p>${report.born.length === 1 ? 'Nasceu uma semente nova' : `Nasceram ${report.born.length} sementes novas`}${report.born.length <= 3 ? `: <b>${joinNames(report.born.map((b) => R.seedName(state, b.id, b.variety)))}</b>` : ''}. Escolha o que plantar em Sementes.</p>`);
    if (ripe) parts.push(`<p>${ripe === 1 ? 'Um canteiro está pronto' : `${ripe} canteiros estão prontos`} para colher.</p>`);
    if (R.stored(state) >= R.capacity(state)) parts.push('<p>O celeiro encheu. Venda na feira para abrir espaço.</p>');
    const waiting = R.ANIMALS.filter((a) => R.isReady(state.pens[a.id], now())).map((a) => R.GOOD[a.gives].name.toLowerCase());
    if (waiting.length) parts.push(`<p>Prontos para recolher: ${joinNames(waiting)}.</p>`);
    if (!list.length && !ripe && !made.length && !waiting.length) parts.push('<p>As plantas continuam crescendo.</p>');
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
      if (state.plots.some((p) => p.crop) || R.ANIMALS.some((a) => state.pens[a.id].load) || report.jobs.length || report.turns.length) showAway(report, ripe);
      save();
    } else if (!document.hidden) {
      births.push(...report.born);
      for (const won of report.trophies) toast(`Troféu de ${R.trophyOf(won).name} nas metas ${ofSeason(won.n)}`);
      for (const { index, helper } of report.jobs) Cena.ajudou(index, helper);
      for (const { pen, helper } of report.pens) Cena.ajudouBicho(pen, helper);
    }
  }

  function save() {
    if (stopped) return;
    const ok = cofre.gravar(state, R.save);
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
    state = freshFarm();
    births.length = 0;
    lastSpell = 0;
    tool = 'alface';
    bookCrop = 'alface';
    person = '';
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

  // ---- novidades da atualização ----
  const dateText = (iso) => new Date(`${iso}T12:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  function openNews(notes) {
    const [first] = notes;
    $('novidades-texto').innerHTML = notes.map((note) => `<article class="nota"><h3>${note.titulo}</h3><p class="dica">${dateText(note.data)}</p>
      <ul>${note.itens.map((item) => `<li>${A.icon(item.icone)}<span>${item.texto}</span></li>`).join('')}</ul></article>`).join('');
    $('novidades-ir').hidden = !first.ir;
    $('novidades-ir').textContent = first.botao || '';
    $('novidades-ir').value = first.ir || '';
    $('novidades').returnValue = '';
    $('novidades').showModal();
    $('novidades').scrollTop = 0;
  }
  // Espera a vez: primeiro a historinha e o resumo do tempo fora.
  function showNews() {
    if (stopped || !state.fazendeiro || Cena.ocupada() || document.querySelector('dialog[open]')) return;
    const notes = Novidades.naoVistas(state.vista);
    if (notes.length) openNews(notes);
  }
  $('novidades').addEventListener('close', () => {
    if (stopped) return;
    state.vista = Novidades.VERSAO;
    save();
    const view = $('novidades').returnValue;
    if (!Object.hasOwn(VIEWS, view)) return;
    show(view);
    draw();
    $('fechar').focus({ preventScroll: true });
  });
  $('ver-novidades').addEventListener('click', () => { $('menu').close(); openNews(Novidades.NOTAS); });

  // ---- save que não abriu: nada é apagado sem a pessoa escolher ----
  function openTrouble() {
    const old = problema === 'antigo';
    const copy = old ? null : cofre.copiaBoa(now());
    $('socorro-titulo').textContent = old ? 'Tem uma versão mais nova do jogo' : 'Não consegui abrir sua fazenda';
    $('socorro-texto').textContent = old ? 'Sua fazenda está guardada. Recarregue a página para continuar de onde parou.'
      : 'Ela continua guardada neste aparelho, e nada foi apagado. Tente de novo; se não abrir, volte mais tarde.';
    $('socorro-copia').hidden = !copy;
    if (copy) $('socorro-copia').textContent = `Usar a cópia de ${new Date(copy.em).toLocaleDateString('pt-BR')}`;
    $('socorro-nova').hidden = old;
    const swap = (text) => {
      if (cofre.trocar(text, now())) location.reload();
      else $('socorro-texto').textContent = 'Este navegador está sem espaço para guardar a fazenda antiga, então não mexi em nada.';
    };
    $('socorro-tentar').addEventListener('click', () => location.reload());
    $('socorro-copia').addEventListener('click', () => swap(copy.save));
    $('socorro-nova').addEventListener('click', () => {
      if ($('socorro-nova').dataset.armed) return swap('');
      $('socorro-nova').dataset.armed = '1';
      $('socorro-nova').textContent = 'Começar do zero? Toque de novo para confirmar';
    });
    $('socorro').addEventListener('cancel', (e) => e.preventDefault());
    $('socorro').showModal();
  }

  // ---- início ----
  document.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = A.icon(el.dataset.icon); });
  Cena.iniciar({
    campo: $('campo'),
    lerEstado: () => state,
    textos: { tempo: (i) => fmtTime(state.plots[i].readyAt - now()), preco: () => fmt(R.plotCost(state)), daParaAbrir: () => state.coins >= R.plotCost(state), falta: (at) => fmtTime(at - now()), numero: fmt },
    aoTocar: touchPlot,
    aoCuidar: tendPen,
    aoAbrir: buyPlot,
    aoSoltar: showBirth,
    aoVisitar: (name) => { if (!stopped) { opener = null; show(name); draw(); $('fechar').focus({ preventScroll: true }); } },
  });
  show('fazenda');
  tick();
  save();
  draw();
  if (problema) openTrouble();
  else if (!state.fazendeiro) openStory();
  setInterval(() => { if (!document.hidden) { tick(); draw(); showNews(); showBirth(); } }, 250);
  setInterval(() => { if (!document.hidden) { tick(); save(); } }, 10000);
  document.addEventListener('visibilitychange', () => { tick(); save(); draw(); });
  addEventListener('pagehide', save);
})();
