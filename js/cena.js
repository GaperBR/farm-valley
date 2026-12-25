// A fazenda vista de cima: terreno, construções e gente trabalhando.
// Só mostra o que as regras decidiram; nada aqui muda o jogo.
(function (root) {
  'use strict';

  const C = root.Cenario;
  const P = root.Personagem;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

  const MAO = { harvest: 'cesta', water: 'regador', plant: 'enxada', plan: 'enxada' };

  let fazenda; let campo; let terreno; let gente;
  let lerEstado;
  let mapa = null;
  let desenhado = '';
  const atores = [];
  let dono = null; // o fazendeiro do jogador

  // ---- medidas ----
  function medir() {
    const f = fazenda.getBoundingClientRect();
    if (!f.width || !campo.offsetWidth) return null;
    const c = campo.getBoundingClientRect();
    const cena = campo.parentElement.getBoundingClientRect();
    const quadros = [...campo.children].map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left - f.left, y: r.top - f.top, w: r.width, h: r.height };
    });
    const colunas = new Set(quadros.map((q) => Math.round(q.x))).size;
    const vao = colunas > 1 ? quadros[1].x - quadros[0].x - quadros[0].w : 8;
    return {
      w: f.width, h: f.height, cx: c.left - f.left, cy: c.top - f.top, cw: c.width, ch: c.height,
      topo: cena.top - f.top, faixa: c.top - cena.top, quadros, colunas, vao,
      altura: Math.max(42, Math.min(92, quadros[0].h * 0.92)),
    };
  }

  // ---- terreno e construções ----
  function desenharTerreno(m, abertos, placa) {
    const rnd = C.sorteio(20261225);
    const at = (x, y, k, corpo) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(3)})">${corpo}</g>`;
    const k = Math.max(0.42, Math.min(1.3, m.faixa / 132));
    const chao = m.cy - m.vao - 12 * k; // base das construções
    const partes = [];

    // manchas de grama
    for (let i = 0; i < 26; i++) partes.push(C.bola(rnd() * m.w, rnd() * m.h, 30 + rnd() * 70, i % 2 ? 'var(--grama-clara)' : 'var(--grama-escura)', 14 + rnd() * 26, 'opacity=".5"'));

    // caminhos de terra batida: um na frente das casas e outro em volta dos canteiros abertos
    const trilha = (grossura, cor) => {
      const linhas = [`M-20 ${m.cy - m.vao / 2 - 3}H${m.w + 20}`];
      const caixas = m.quadros.slice(0, abertos).map((q) => `<rect x="${q.x - grossura}" y="${q.y - grossura}" width="${q.w + grossura * 2}" height="${q.h + grossura * 2}" rx="${15 + grossura * 0.6}" fill="${cor}"/>`).join('');
      return caixas + C.risco(linhas.join(''), cor, m.vao + 6 + grossura);
    };
    partes.push(trilha(m.vao * 0.5 + 5, 'var(--trilha2)'), trilha(m.vao * 0.5 + 2, 'var(--trilha)'));
    for (let i = 0; i < 16; i++) partes.push(C.bola(rnd() * m.w, m.cy - m.vao / 2 - 7 + rnd() * 9, 1.4 + rnd() * 1.6, 'var(--trilha2)'));

    // mato, tufos e flores nos cantos livres
    const livre = (x, y) => !m.quadros.slice(0, abertos).some((q) => x > q.x - 14 && x < q.x + q.w + 14 && y > q.y - 14 && y < q.y + q.h + 14) && !(y > chao - 8 && y < m.cy + 4);
    const cores = ['#ffd42e', '#ff6fa5', '#fff', '#f0862a'];
    for (let i = 0; i < 90; i++) {
      const x = rnd() * m.w; const y = m.topo * 0.4 + rnd() * (m.h - m.topo * 0.4); const sorte = rnd();
      if (livre(x, y)) partes.push(at(x, y, 0.8 + rnd() * 0.5, sorte < 0.62 ? C.tufo() : `<g class="florzinha">${C.flor(cores[Math.floor(rnd() * 4)])}</g>`));
    }

    // fundo: cerca e árvores atrás das casas
    const largo = m.w > 640;
    const cercaY = chao - 58 * k;
    partes.push(at(-6, cercaY, 1, C.cerca(m.w + 12)));
    const fundo = largo ? [0.03, 0.115, 0.36, 0.63, 0.87, 0.965] : [0.02, 0.36, 0.67, 0.985];
    fundo.forEach((fx, i) => partes.push(at(fx * m.w, cercaY + (6 + (i % 2) * 8) * k, k * (largo ? 1.1 : 0.95), C.arvore(rnd, i % 3 === 1 ? 'ipe' : largo && i % 5 === 4 ? 'araucaria' : 'comum'))));

    // construções
    const lugar = largo ? { casa: 0.235, celeiro: 0.5, barraca: 0.755 } : { casa: 0.19, celeiro: 0.52, barraca: 0.83 };
    partes.push(at(lugar.casa * m.w, chao, k, C.casa()), at(lugar.celeiro * m.w, chao, k, C.celeiro()), at(lugar.barraca * m.w, chao, k, C.barraca()));
    if (largo) partes.push(at(0.375 * m.w, chao, k, C.poco()), at(0.87 * m.w, chao, k, C.moita()), at(0.12 * m.w, chao, k, C.moita()));

    // placa com o nome da fazenda
    if (placa) {
      const letra = Math.max(11, 13 * k);
      const w = placa.length * letra * 0.62 + 18;
      const px = largo ? 0.627 * m.w : 0.355 * m.w;
      if (largo || w < m.w * 0.3) {
        partes.push(at(px, chao + 2, 1, `${C.caixa(-w / 2 + 6, -letra * 1.6, 4, letra * 1.6, '#7a4a2a')}${C.caixa(w / 2 - 10, -letra * 1.6, 4, letra * 1.6, '#7a4a2a')}${C.caixa(-w / 2, -letra * 3, w, letra * 1.8, '#c48a45', 4)}${C.caixa(-w / 2, -letra * 3, w, 3, '#e0ad6a', 2)}
          <text y="${-letra * 1.72}" text-anchor="middle" font-family="Grandstander, sans-serif" font-weight="700" font-size="${letra}" fill="#3a1f10">${escapar(placa)}</text>`));
      }
    }

    // terrenos ainda fechados viram mato, com algo para limpar
    m.quadros.slice(abertos + 1).forEach((q, i) => {
      const e = Math.min(1.25, q.h / 78);
      const peca = [C.moita, C.pedra, C.toco, C.moita, C.pedra][(i * 7 + 2) % 5];
      partes.push(at(q.x + q.w * (0.3 + rnd() * 0.4), q.y + q.h * (0.6 + rnd() * 0.2), e, peca()), at(q.x + q.w * (0.12 + rnd() * 0.76), q.y + q.h * 0.9, 1, C.tufo()));
    });

    // laterais no computador: lago, espantalho e mais árvores
    const margem = m.cx;
    if (margem > 58) {
      const meio = margem / 2 - 4;
      partes.push(at(m.w - meio, m.cy + m.ch * 0.36, 1, C.lago(meio * 0.74, meio * 1.05)), at(meio, m.cy + m.ch * 0.3, 1, C.espantalho()));
      for (const [x, y, t] of [[meio * 0.7, 0.62, 'comum'], [meio * 1.05, 0.93, 'ipe'], [m.w - meio * 0.8, 0.78, 'comum'], [m.w - meio * 1.1, 1.02, 'comum']]) partes.push(at(x, m.cy + m.ch * y, 0.95, C.arvore(rnd, t)));
    }
    terreno.setAttribute('viewBox', `0 0 ${m.w} ${m.h}`);
    terreno.innerHTML = partes.join('');
    m.portas = { casa: { x: lugar.casa * m.w, y: chao + 6 }, celeiro: { x: lugar.celeiro * m.w, y: chao + 6 }, barraca: { x: lugar.barraca * m.w, y: chao + 6 }, balcao: { x: lugar.barraca * m.w - 34 * k, y: chao + 8 } };
  }

  // ---- gente ----
  function novoAtor(tipo, extra) {
    const el = document.createElement('div');
    el.className = `ator ${tipo}`;
    gente.append(el);
    const ator = { tipo, el, x: 0, y: 0, rota: [], fila: [], livreEm: 0, lado: 'frente', vira: 1, pose: '', mao: '', caixa: false, visto: '', ...extra };
    atores.push(ator);
    return ator;
  }

  // As pessoas andam pelos vãos entre os canteiros, não por cima das plantas.
  const viela = (linha) => (linha < 0 ? mapa.cy - mapa.vao / 2 - 2 : mapa.quadros[linha * mapa.colunas].y + mapa.quadros[0].h + mapa.vao / 2 + 2);
  function linhaDe(y) {
    let melhor = -1;
    for (let l = -1; l < mapa.quadros.length / mapa.colunas; l++) if (Math.abs(viela(l) - y) < Math.abs(viela(melhor) - y)) melhor = l;
    return melhor;
  }
  function caminho(ator, x, linha, fim) {
    const de = linhaDe(ator.y);
    const pontos = [];
    if (de !== linha) {
      const passo = mapa.quadros[0].w + mapa.vao;
      const coluna = Math.max(0, Math.min(mapa.colunas, Math.round((x - mapa.cx) / passo)));
      const corredor = mapa.cx - mapa.vao / 2 + coluna * passo;
      pontos.push({ x: ator.x, y: viela(de) }, { x: corredor, y: viela(de) }, { x: corredor, y: viela(linha) });
    }
    pontos.push({ x, y: viela(linha) });
    if (fim) pontos.push(fim);
    return pontos;
  }
  function irAoCanteiro(ator, i, tarefa) {
    const q = mapa.quadros[i];
    ator.rota = caminho(ator, q.x + mapa.altura * 0.06, Math.floor(i / mapa.colunas));
    ator.fazer = { ms: tarefa === 'olhar' ? 1500 : 900, pose: tarefa === 'water' ? 'regando' : tarefa === 'olhar' ? '' : 'mexendo', mao: MAO[tarefa] || '', vira: 1, tarefa };
  }
  function irAteAPorta(ator, nome, fazer) {
    const porta = mapa.portas[nome];
    ator.rota = caminho(ator, porta.x, -1, porta);
    ator.fazer = { ms: 700, pose: '', mao: '', lado: 'costas', ...fazer };
  }

  function escolher(ator, agora) {
    const estado = lerEstado();
    const abertos = estado.plots.length;
    if (ator.fila.length) {
      const { i, tarefa } = ator.fila.shift();
      return irAoCanteiro(ator, i, tarefa);
    }
    if (ator.tipo === 'cachorro') {
      // segue o dono de perto e senta quando ele para
      const longe = Math.hypot(dono.x - ator.x, dono.y - ator.y) > mapa.altura * 1.1;
      if (longe) { ator.rota = caminho(ator, Math.max(20, Math.min(mapa.w - 20, dono.x - mapa.altura * 0.6)), linhaDe(dono.y)); ator.fazer = { ms: 300 }; } else ator.livreEm = agora + 500;
      return undefined;
    }
    if (ator.tipo === 'galinha') {
      const { celeiro } = mapa.portas;
      ator.rota = [{ x: celeiro.x + (Math.random() - 0.5) * mapa.w * 0.3, y: mapa.cy - mapa.vao / 2 - Math.random() * 9 }];
      ator.fazer = { ms: 1200 + Math.random() * 3500, pose: Math.random() < 0.7 ? 'bicando' : '' };
      return undefined;
    }
    if (ator.caixa) return irAteAPorta(ator, ator.trouxe ? 'balcao' : 'celeiro', { solta: true, lado: ator.trouxe ? 'frente' : 'costas' });
    if (ator === dono) {
      // sem ordem do jogador: olha a plantação de vez em quando
      if (agora - ator.ultima > 7000 && Math.random() < 0.5) irAoCanteiro(ator, Math.floor(Math.random() * abertos), 'olhar');
      else { ator.lado = 'frente'; ator.livreEm = agora + 2600; }
      return undefined;
    }
    const tarefa = estado.helpers.find((h) => h.id === ator.ajudante)?.task;
    if (tarefa === 'feira') {
      // fica na barraca e, de vez em quando, busca uma caixa no celeiro
      if (Math.hypot(ator.x - mapa.portas.balcao.x, ator.y - mapa.portas.balcao.y) > 30) irAteAPorta(ator, 'balcao', { ms: 5000, lado: 'frente' });
      else if (Math.random() < 0.4) irAteAPorta(ator, 'celeiro', { pega: true });
      else ator.livreEm = agora + 3000;
      return undefined;
    }
    const i = Math.floor(Math.random() * abertos);
    irAoCanteiro(ator, i, !estado.plots[i].crop ? 'olhar' : tarefa === 'rega' ? 'water' : 'plant');
    return undefined;
  }

  function mover(ator, dt, agora) {
    if (agora < ator.livreEm) return;
    if (ator.pose || ator.fazendo) {
      if (ator.fazendo?.solta) { ator.caixa = false; ator.trouxe = false; }
      if (ator.fazendo?.pega) { ator.caixa = true; ator.trouxe = true; }
      if (ator.fazendo?.tarefa === 'harvest' && ator !== dono) ator.caixa = true;
      ator.pose = ''; ator.mao = ''; ator.fazendo = null;
    }
    const alvo = ator.rota[0];
    if (!alvo) {
      if (ator.fazer) {
        const f = ator.fazer;
        ator.fazer = null;
        ator.fazendo = f;
        ator.pose = f.pose || ''; ator.mao = f.mao || '';
        if (ator.tipo === 'pessoa') ator.lado = f.lado || (f.pose ? 'lado' : 'frente');
        if (f.vira) ator.vira = f.vira;
        ator.livreEm = agora + f.ms * (ator.fila.length ? 0.35 : 1);
        ator.andando = false;
      } else escolher(ator, agora);
      return;
    }
    const dx = alvo.x - ator.x; const dy = alvo.y - ator.y;
    const falta = Math.hypot(dx, dy);
    const pressa = ator === dono ? (ator.fila.length > 1 ? 6 : ator.fazer?.tarefa === 'olhar' ? 1 : 3.4) : ator.tipo === 'cachorro' ? 2.6 : ator.tipo === 'galinha' ? 0.35 : 1;
    const passo = mapa.altura * 0.95 * pressa * dt;
    if (falta <= passo) { ator.x = alvo.x; ator.y = alvo.y; ator.rota.shift(); return; }
    ator.x += (dx / falta) * passo; ator.y += (dy / falta) * passo;
    ator.andando = true;
    if (ator.tipo !== 'pessoa' || Math.abs(dx) > Math.abs(dy) * 0.8) { ator.lado = 'lado'; if (Math.abs(dx) > 1) ator.vira = dx < 0 ? -1 : 1; } else ator.lado = dy < 0 ? 'costas' : 'frente';
  }

  function pintar(ator) {
    const { el } = ator;
    if (ator.tipo === 'pessoa') {
      const chave = `${ator.lado}|${ator.mao}|${ator.caixa}|${ator.marca}`;
      if (chave !== ator.visto) { ator.visto = chave; el.innerHTML = P.desenhar(ator.visual, { lado: ator.lado, mao: ator.mao, caixa: ator.caixa }); }
    }
    const classe = `ator ${ator.tipo}${ator.andando && ator.rota.length ? ' andando' : ''}${ator.pose ? ` ${ator.pose}` : ''}${ator.caixa ? ' carregando' : ''}`;
    if (el.className !== classe) el.className = classe;
    const vira = ator.lado === 'lado' && ator.vira < 0 ? -1 : 1;
    el.style.transform = `translate(${ator.x.toFixed(1)}px, ${ator.y.toFixed(1)}px) scaleX(${vira})`;
    const z = Math.round(ator.y);
    if (ator.z !== z) { ator.z = z; el.style.zIndex = z; }
  }

  function ajustarElenco() {
    const estado = lerEstado();
    const { fazendeiro } = estado;
    const visual = P.limpar(fazendeiro?.visual);
    const marca = JSON.stringify(visual);
    if (!dono) {
      const { casa, celeiro } = mapa.portas;
      dono = novoAtor('pessoa', { ...casa, visual, marca, ultima: 0 });
      novoAtor('cachorro', { x: casa.x + 30, y: casa.y }).el.innerHTML = C.cachorro();
      ['#fff', '#c8733a', '#fff'].forEach((cor, n) => { novoAtor('galinha', { x: celeiro.x + (n - 1) * 40, y: celeiro.y }).el.innerHTML = C.galinha(cor); });
    }
    dono.visual = visual; dono.marca = marca;
    for (const { id } of estado.helpers) {
      if (!atores.some((a) => a.ajudante === id)) novoAtor('pessoa', { ...mapa.portas.barraca, ajudante: id, visual: P.EQUIPE[id], marca: id });
    }
    for (const a of atores.filter((x) => x.ajudante && !estado.helpers.some((h) => h.id === x.ajudante))) { a.el.remove(); atores.splice(atores.indexOf(a), 1); }
  }

  let antes = 0;
  function quadro(t) {
    requestAnimationFrame(quadro);
    const dt = Math.min(0.1, (t - antes) / 1000);
    if (!mapa || document.hidden || !campo.offsetWidth || (calmo.matches && t - antes < 400)) return;
    antes = t;
    for (const ator of atores) {
      if (calmo.matches) { // sem animação: aparece direto no lugar
        const fim = ator.rota.at(-1);
        if (fim) { ator.x = fim.x; ator.y = fim.y; ator.rota = []; }
      }
      mover(ator, dt, t);
      pintar(ator);
    }
  }

  // Luz conforme a hora do aparelho.
  function luz() {
    const h = new Date().getHours() + new Date().getMinutes() / 60;
    fazenda.dataset.hora = h < 5 || h >= 19 ? 'noite' : h < 7 ? 'manha' : h >= 17 ? 'tarde' : 'dia';
  }

  // ---- chamadas da tela ----
  // Redesenha o terreno só quando muda o tamanho, o número de canteiros ou o nome.
  function atualizar() {
    const m = medir();
    if (!m) return;
    luz();
    const estado = lerEstado();
    const placa = estado.fazendeiro?.fazenda || '';
    const chave = [m.w, m.h, m.cx, m.cy, m.cw, m.ch].map(Math.round).concat(estado.plots.length, placa).join('|');
    if (chave !== desenhado) {
      const velho = mapa;
      mapa = m;
      desenharTerreno(m, estado.plots.length, placa);
      desenhado = chave;
      gente.style.setProperty('--altura', `${m.altura}px`);
      if (velho && (velho.w !== m.w || velho.cy !== m.cy || velho.ch !== m.ch)) {
        // A tela mudou de tamanho: todo mundo volta para um lugar que existe.
        for (const a of atores) { a.x = Math.min(a.x * (m.w / velho.w), m.w - 10); a.y = viela(-1); a.rota = []; a.fila = []; a.fazer = null; }
      }
    }
    ajustarElenco();
  }

  // O jogador tocou no canteiro: o fazendeiro vai até lá.
  function agir(i, tarefa) {
    if (!mapa || !dono) return;
    dono.ultima = performance.now();
    if (dono.fazer?.tarefa === 'olhar' || !dono.fila.length) { dono.rota = dono.fazer?.tarefa && dono.fazer.tarefa !== 'olhar' ? dono.rota : []; if (dono.fazer?.tarefa === 'olhar') dono.fazer = null; dono.livreEm = Math.min(dono.livreEm, performance.now() + 120); }
    dono.fila.push({ i, tarefa });
    if (dono.fila.length > 6) dono.fila.splice(0, dono.fila.length - 6);
  }

  // Um ajudante acabou de cuidar deste canteiro: mostra a pessoa indo até lá.
  function ajudou(i, id) {
    const ator = atores.find((a) => a.ajudante === id);
    if (!mapa || !ator || !mapa.quadros[i]) return;
    const tarefa = lerEstado().helpers.find((h) => h.id === id)?.task === 'rega' ? 'water' : 'harvest';
    ator.caixa = false; ator.rota = []; ator.fazer = null;
    ator.fila = [{ i, tarefa }];
  }

  function iniciar(opcoes) {
    ({ fazenda, campo, lerEstado } = opcoes);
    terreno = fazenda.querySelector('.terreno');
    gente = fazenda.querySelector('.gente');
    new ResizeObserver(atualizar).observe(campo);
    requestAnimationFrame(quadro);
  }

  root.Cena = { iniciar, atualizar, agir, ajudou };
})(globalThis);
