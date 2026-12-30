// A fazenda viva: câmera, chão, plantas, gente e bichos, pintados em canvas.
// Só mostra o que as regras decidiram; nada aqui muda o jogo.
(function (root) {
  'use strict';

  const D = root.Pintura;
  const P = root.Personagem;
  const R = root.Regras;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');

  // ---- mapa ----
  // O campo é um quadrado de 5 x 5 canteiros em losango. A quina de cima fica perto das casas.
  const LADO = 5;
  const MUNDO = { x0: -900, y0: -720, x1: 900, y1: 740 };
  const NITIDEZ_CHAO = 1.4;
  const centro = ([c, r]) => ({ x: (c - r) * 60, y: (c + r) * 30 - 120 });
  const quina = (u, v) => ({ x: (u - v) * 60, y: (u + v) * 30 - 150 });
  const naGrade = (x, y) => ({ u: ((y + 150) / 30 + x / 60) / 2, v: ((y + 150) / 30 - x / 60) / 2 });
  // Os canteiros abrem em camadas, para o campo crescer inteiro. O último canto é do espantalho.
  const CELULAS = [];
  for (let n = 0; n < LADO; n++) {
    for (let k = 0; k < n; k++) CELULAS.push([n, k], [k, n]);
    CELULAS.push([n, n]);
  }
  CELULAS.length = R.MAX_PLOTS;
  const indiceEm = (x, y) => { const { u, v } = naGrade(x, y); const c = Math.floor(u); const r = Math.floor(v); return CELULAS.findIndex(([a, b]) => a === c && b === r); };

  const LUGAR = {
    casa: { x: -172, y: -292 }, celeiro: { x: 178, y: -296 }, barraca: { x: 352, y: -160 }, poco: { x: 4, y: -238 }, galinheiro: { x: -408, y: 118 }, lago: { x: -470, y: -104, rx: 122, ry: 80 }, pasto: { x: 482, y: 70, lances: 5 }, chiqueiro: { x: -468, y: 214, lances: 3 },
  };
  // Onde fica cada criação. rx e ry: por onde os animais andam. porta: onde a pessoa trabalha.
  // desvio: ponto fora do campo por onde se chega até lá sem pisar nas plantas.
  const CRIACAO = {
    galinha: { x: -386, y: 148, rx: 58, ry: 17, porta: { x: -322, y: 128 }, desvio: { x: -318, y: -4 }, cocho: [-330, 154], produto: [-362, 132], balao: [-408, 34], cores: ['#fff8ee', '#d9793a', '#fff8ee', '#8a5a3a', '#f0c070', '#fff8ee'] },
    vaca: { x: 482, y: 70, rx: 106, ry: 53, porta: { x: 352, y: 36 }, desvio: { x: 316, y: -4 }, cocho: [398, 58], produto: [382, 84], balao: [482, -2] },
    porco: { x: -468, y: 214, rx: 58, ry: 29, porta: { x: -372, y: 196 }, desvio: { x: -318, y: -4 }, cocho: [-428, 206], produto: [-470, 242], balao: [-468, 156] },
  };
  const PORTA = { casa: { x: -222, y: -258 }, celeiro: { x: 226, y: -262 }, balcao: { x: 316, y: -138 } };
  const ENTRADA = { x: 0, y: -160 };

  let tela; let ctx; let campo; let letreiros;
  let lerEstado; let textos; let avisar;
  let estacao = ''; let tempo = '';
  let chao; let remendo; let remendoDe = '';
  let enfeites = [];
  let largura = 0; let altura = 0;
  let dpr = 1; // pixels da cena por pixel da página: menos de 1 dá os pixels grandes
  let letras; let nitido = 1; // camada dos textos, na nitidez da tela
  const camera = { x: 0, y: -40, z: 1, alvo: null };
  let destaque = -1;
  let relogio = 0;

  // ---- chão ----
  function estrada(pontos, w) {
    const ida = []; const volta = [];
    pontos.forEach(([x, y], i) => {
      const [ax, ay] = pontos[Math.max(0, i - 1)]; const [bx, by] = pontos[Math.min(pontos.length - 1, i + 1)];
      const n = Math.hypot(bx - ax, by - ay); const nx = (-(by - ay) / n) * w; const ny = ((bx - ax) / n) * w * 0.62;
      ida.push([x + nx, y + ny]); volta.unshift([x - nx, y - ny]);
    });
    return ida.concat(volta);
  }
  const leito = (x) => 322 + x * 0.05 + Math.sin(x / 130) * 22; // meio do rio
  const BARRO = ['#f5bf8c', '#c47e5c', '#ffd9a8'];

  function pintarChao() {
    const { x0, y0, x1, y1 } = MUNDO; const w = x1 - x0; const h = y1 - y0;
    chao = D.novaTela(w * NITIDEZ_CHAO, h * NITIDEZ_CHAO);
    const c = chao.getContext('2d');
    c.setTransform(NITIDEZ_CHAO, 0, 0, NITIDEZ_CHAO, -x0 * NITIDEZ_CHAO, -y0 * NITIDEZ_CHAO);
    const rnd = D.sorteio(77);
    D.grama(c, x0, y0, w, h, estacao, rnd);
    // rio
    const margem = (d) => Array.from({ length: 61 }, (_, i) => [x0 + i * 30, leito(x0 + i * 30) + d]);
    const faixa = (a, b, cor) => D.poli(c, margem(a).concat(margem(b).reverse()), cor);
    faixa(-44, 48, `${D.escura(D.ESTACAO[estacao].grama[2], 0.3)}88`); faixa(-39, 42, '#b0705a'); faixa(-34, 37, '#ffcf94'); faixa(-28, 30, '#1d4fa8'); faixa(-21, 30, '#1f86e0'); faixa(-13, 24, '#2fa4f2'); faixa(-2, 14, '#5cc8ff');
    for (let i = 0; i < 240; i++) { const x = x0 + rnd() * w; const y = leito(x) - 22 + rnd() * 48; D.curva(c, `M${x} ${y}q8 -3 ${14 + rnd() * 16} 1`, i % 3 ? '#b8ecff' : '#1a70cc', 1.8); }
    for (let x = x0; x < x1; x += 9) for (const d of [-40, 42]) if (rnd() < 0.8) { const y = leito(x) + d + rnd() * 4; D.curva(c, `M${x} ${y}q${rnd() * 3 - 1} -5 ${rnd() * 6 - 3} ${-7 - rnd() * 5}`, D.ESTACAO[estacao].grama[Math.floor(rnd() * 4)], 1.6); }
    // terreiro das casas e caminhos
    D.terreiro(c, estrada([[250, -170], [330, -40], [350, 90], [210, 175], [70, 215], [60, 285]], 17), BARRO, estacao, rnd);
    D.terreiro(c, estrada([[60, 360], [40, 440], [90, 540], [60, 760]], 18), BARRO, estacao, rnd);
    D.terreiro(c, [[-262, -262], [-190, -222], [-60, -212], [0, -152], [70, -196], [180, -206], [300, -118], [372, -92], [420, -128], [330, -190], [255, -250], [110, -262], [0, -276], [-90, -250], [-150, -236], [-230, -276]], BARRO, estacao, rnd, 9);
    ponte(c);
    D.lago(c, LUGAR.lago.x, LUGAR.lago.y, LUGAR.lago.rx, LUGAR.lago.ry, rnd);
    // pasto gasto e chão do galinheiro
    const p = LUGAR.pasto; for (let i = 0; i < 9; i++) D.bola(c, p.x + (rnd() - 0.5) * 170, p.y + (rnd() - 0.5) * 66, 12 + rnd() * 20, 'rgba(205,170,95,.3)', 6 + rnd() * 8);
    D.terreiro(c, [[-470, 150], [-405, 118], [-330, 152], [-395, 190]], BARRO, estacao, rnd, 8);
    // lama do chiqueiro
    const q = LUGAR.chiqueiro;
    D.terreiro(c, [[q.x - 74, q.y], [q.x, q.y - 36], [q.x + 74, q.y], [q.x, q.y + 36]], ['#8a5638', '#5e3424', '#a87048'], estacao, rnd, 6);
    for (const [dx, dy, r] of [[-26, 6, 20], [22, -8, 15], [14, 16, 12]]) { D.bola(c, q.x + dx, q.y + dy, r, '#4e2a22', r * 0.46); D.bola(c, q.x + dx - 1, q.y + dy + 1, r * 0.86, '#6e4432', r * 0.36); D.bola(c, q.x + dx - r * 0.3, q.y + dy - 1, r * 0.3, '#b98a78', r * 0.09); }
  }

  function ponte(c) {
    const x = 60; const y = leito(60); const w = 25; const h = 47;
    D.poli(c, [[x - w - 2, y - h + 12], [x + w + 2, y - h + 12], [x + w + 2, y + h + 9], [x - w - 2, y + h + 9]], 'rgba(20,45,70,.45)');
    for (let i = 0; i < 13; i++) { const py = y - h + (i * h * 2) / 13; const cor = ['#c98f52', '#b97b42', '#d6a066'][i % 3]; D.poli(c, [[x - w, py], [x + w, py + 1], [x + w, py + 6.6], [x - w, py + 5.6]], cor); D.risco(c, [[x - w, py + 6.4], [x + w, py + 7]], '#6d4322', 1.3); D.risco(c, [[x - w + 5, py + 2], [x + w - 12, py + 2.6]], 'rgba(255,235,190,.35)', 0.8); }
    for (const s of [-1, 1]) {
      for (const a of [6, 14]) { D.risco(c, [[x + s * w, y - h - a], [x + s * w, y + h - a + 2]], D.TINTA, 5); D.risco(c, [[x + s * w, y - h - a], [x + s * w, y + h - a + 2]], '#b97b42', 3); }
      for (let i = 0; i < 5; i++) { const py = y - h + i * (h / 2) + 3; D.risco(c, [[x + s * w, py], [x + s * w, py - 20]], D.TINTA, 7); D.risco(c, [[x + s * w, py], [x + s * w, py - 20]], '#d6a066', 4.6); }
    }
  }

  // Terra revirada em volta dos canteiros abertos: segue a borda da área aberta.
  function pintarRemendo(abertos) {
    const dentro = new Set(CELULAS.slice(0, abertos).map(([c, r]) => `${c},${r}`));
    const lados = new Map();
    for (const [c, r] of CELULAS.slice(0, abertos)) {
      if (!dentro.has(`${c},${r - 1}`)) lados.set(`${c},${r}`, [c + 1, r]);
      if (!dentro.has(`${c + 1},${r}`)) lados.set(`${c + 1},${r}`, [c + 1, r + 1]);
      if (!dentro.has(`${c},${r + 1}`)) lados.set(`${c + 1},${r + 1}`, [c, r + 1]);
      if (!dentro.has(`${c - 1},${r}`)) lados.set(`${c},${r + 1}`, [c, r]);
    }
    const voltas = [];
    let ponto = [0, 0];
    do { voltas.push(ponto); ponto = lados.get(ponto.join(',')); } while (ponto && ponto.join(',') !== '0,0' && voltas.length < 60);
    // afasta a borda para fora, conforme as arestas vizinhas
    const fora = voltas.map(([u, v], i) => {
      const [au, av] = voltas[(i + voltas.length - 1) % voltas.length]; const [bu, bv] = voltas[(i + 1) % voltas.length];
      const nu = (v - av) + (bv - v); const nv = -((u - au) + (bu - u));
      const q = quina(u + Math.sign(nu) * 0.13, v + Math.sign(nv) * 0.13);
      return [q.x, q.y];
    });
    remendo = D.novaTela(720 * 1.6, 400 * 1.6);
    const c = remendo.getContext('2d');
    c.setTransform(1.6, 0, 0, 1.6, 360 * 1.6, 200 * 1.6);
    D.terreiro(c, fora, ['#9c683f', '#74472a', '#b98458'], estacao, D.sorteio(5), 7);
  }

  // ---- enfeites parados ----
  function montarEnfeites() {
    const rnd = D.sorteio(41);
    const e = [];
    const add = (feita, x, y, extra) => e.push({ feita, x, y, z: y, ...extra });
    const noite = hora() === 'noite';
    add(D.casa(noite), LUGAR.casa.x, LUGAR.casa.y, { z: LUGAR.casa.y + 18, nome: 'casa' });
    add(D.celeiro(), LUGAR.celeiro.x, LUGAR.celeiro.y, { z: LUGAR.celeiro.y + 18, nome: 'feira' });
    add(D.barraca(), LUGAR.barraca.x, LUGAR.barraca.y, { z: LUGAR.barraca.y + 6, nome: 'feira' });
    add(D.poco(), LUGAR.poco.x, LUGAR.poco.y); add(D.galinheiro(), LUGAR.galinheiro.x, LUGAR.galinheiro.y); add(D.espantalho(), 0, 126);
    add(D.feno(), 612, -30); add(D.caixote(), 296, -196); add(D.caixote(), 412, -132);
    // miudezas de fazenda, fora dos caminhos por onde a equipe passa
    add(D.silo(), 268, -338); add(D.silo(), 312, -316); add(D.estufa(), 24, -352); add(D.trator(), 76, -258); add(D.moinho(), -600, 236);
    add(D.casinha(), -52, -236); add(D.barris(), 298, -262); add(D.lenha(), -292, -290); add(D.varal(), -372, -196); add(D.banco(), -150, -186);
    for (const [t, x, y] of [['cenoura', 128, -206], ['repolho', 158, -196], ['abobora', 452, -122], ['cenoura', 296, -110], ['repolho', 326, -98], ['abobora', -286, 66]]) add(D.engradado(t), x, y);
    for (const [i, x, y] of [[1, -252, -112], [2, -300, -88], [3, -348, -64], [1, 232, -92], [2, 286, -66], [3, 340, -40]]) add(D.girassois(i), x, y, { some: 'flor' });
    for (const [i, x, y] of [[0, -262, -222], [1, -134, -214], [2, -206, -186], [0, 402, -196]]) add(D.jardim(i), x, y, { some: 'flor' });
    for (const [i, x, y] of [[0, -240, 36], [1, -356, 226], [1, 126, 196], [0, 300, 156], [1, -30, 190], [0, 236, -318], [1, -330, -330]]) add(D.cogumelos(i), x, y);
    add(D.ovelha(), 392, 74); add(D.ovelha(), 578, 70); add(D.ovelha(), 484, 122); add(D.gato('#6d6d98'), -246, 100); add(D.gato('#ff9a3c'), 250, -196);
    const nome = lerEstado().fazendeiro?.fazenda;
    if (nome) add(D.placa(nome, 0), -76, -190);
    // cerca do campo, com passagem no meio
    const reta = (x, y, n, dir) => { for (let i = 0; i < n; i++) add(D.cerca(dir), x + (i + 0.5) * 30, y + (i + 0.5) * 15 * dir); };
    reta(-346, 6, 5, 1); reta(-166, 96, 4, 1); reta(76, 141, 3, -1); reta(196, 81, 4, -1);
    // pasto
    const p = LUGAR.pasto; const l = p.lances;
    reta(p.x - l * 30, p.y, l, -1); reta(p.x, p.y - l * 15, l, 1); reta(p.x - l * 30, p.y, l, 1); reta(p.x, p.y + l * 15, l, -1);
    reta(-500, 118, 3, -1); reta(-500, 118, 2, 1);
    const q = LUGAR.chiqueiro; const m = q.lances;
    reta(q.x - m * 30, q.y, m, -1); reta(q.x, q.y - m * 15, m, 1); reta(q.x - m * 30, q.y, m, 1); reta(q.x, q.y + m * 15, m, -1);
    // pedras e plantas em volta do lago
    const a = LUGAR.lago;
    for (let i = 0; i < 20; i++) { const g = (i / 20) * 6.283 + rnd() * 0.2; const x = a.x + Math.cos(g) * a.rx * 1.1; const y = a.y + Math.sin(g) * a.ry * 1.13; if (i % 5 === 2) add(D.moita(i % 3, estacao, true), x, y); else add(D.pedra(i % 6, 0.8 + (i % 3) * 0.32), x, y); }
    // árvores perto das casas e pomar
    for (const [t, n, x, y] of [['ipe', 1, -318, -262], ['comum', 2, -285, -372], ['comum', 1, -46, -398], ['ipe', 3, 92, -408], ['comum', 3, 366, -300], ['fruta', 1, -585, 78], ['fruta', 2, -238, 214], ['fruta', 3, -158, 262], ['ipe', 2, 252, 236], ['comum', 2, 402, 208], ['comum', 1, 500, -180], ['ipe', 1, 612, -118], ['fruta', 1, 540, 226]]) add(D.arvore(t, n, estacao), x, y, { mole: 0.012 });
    for (let i = 0; i < 9; i++) add(D.moita(i % 4, estacao, i % 2 === 0), [-346, -92, -330, 268, -324, -60, 160, 400, 440][i], [-250, -302, -20, -160, 78, 226, 232, -262, -52][i]);
    // canteiros de flores e pedras soltas, longe do campo e das construções
    const livre = (x, y) => { const { u, v } = naGrade(x, y); return !(u > -0.4 && v > -0.4 && u < 5.5 && v < 5.5) && Math.abs(y - leito(x)) > 56 && Math.hypot((x - a.x) / 160, (y - a.y) / 112) > 1 && !(y < -120 && y > -380 && x > -390 && x < 440) && !(x > 330 && x < 634 && y > -8 && y < 148) && !(Math.abs(x - q.x) < 106 && Math.abs(y - q.y) < 62) && !(Math.abs(x + 600) < 60 && Math.abs(y - 220) < 50) && !(Math.abs(x - 60) < 46 && y > 150); };
    for (let i = 0; i < 120; i++) { const x = (rnd() - 0.5) * 1500; const y = -400 + rnd() * 960; if (livre(x, y)) add(i % 6 ? D.flores(i % 4) : D.pedra(i % 6, 0.7), x, y, i % 6 ? { some: 'flor' } : {}); }
    // mata fechada em volta
    for (let i = 0; i < 270; i++) {
      const x = MUNDO.x0 + rnd() * 1800; const y = MUNDO.y0 + 60 + rnd() * 1400;
      const perto = y > -425 - Math.sin(x / 120) * 22 && y < 455 + Math.sin(x / 90) * 20 && Math.abs(x) < 668 + Math.sin(y / 70) * 26;
      if (perto || Math.abs(y - leito(x)) < 60 || (Math.abs(x - 60) < 58 && y > 300)) continue;
      const t = rnd(); add(D.arvore(t < 0.5 ? 'comum' : t < 0.78 ? 'pinheiro' : 'ipe', 1 + (i % 3), estacao), x, y, { mole: 0.01 });
    }
    enfeites = e.filter((x) => !(x.some === 'flor' && !D.ESTACAO[estacao].flores));
  }

  // O que cresce no terreno fechado, e some quando o canteiro abre.
  const mato = (i) => [D.moita(i % 4, estacao, false), D.pedra(i % 6, 1.2), D.toco(), D.moita(i % 3, estacao, true), D.pedra(i % 5, 0.9)][(i * 7 + 2) % 5];

  // ---- gente e bichos ----
  const TAMANHO = 0.63; // unidades da cena por unidade da pessoa
  const quadros = new Map();
  // Transforma o desenho em SVG em imagem de canvas, uma vez por pose.
  function imagemDe(chave, svg, w, h, contorno) {
    let q = quadros.get(chave);
    if (!q) {
      q = { pronta: null };
      quadros.set(chave, q);
      const img = new Image();
      img.onload = () => { const t = D.novaTela(w, h); t.getContext('2d').drawImage(img, 0, 0, w, h); q.pronta = contorno ? D.contornar(t, contorno) : t; };
      const desenho = svg();
      // aceita um SVG ou uma tag <img> pronta
      img.src = /<img[^>]* src="([^"]+)"/.exec(desenho)?.[1] || `data:image/svg+xml,${encodeURIComponent(desenho)}`;
    }
    return q.pronta;
  }
  const icone = (id) => imagemDe(`icone|${id}`, () => root.Arte.icon(id).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" '), 96, 96, 0);

  const atores = [];
  let dono = null;
  function novoAtor(tipo, extra) { const a = { tipo, x: 0, y: 0, rota: [], fila: [], livreEm: 0, lado: 'frente', vira: 1, pose: '', mao: '', caixa: false, andado: 0, ...extra }; atores.push(a); return a; }

  // Caminho pelos vãos entre os canteiros, nunca por cima das plantas.
  function noCampo(x, y) { const { u, v } = naGrade(x, y); return u > -0.05 && v > -0.05 && u < LADO + 0.05 && v < LADO + 0.05; }
  // Quem está em uma criação sai pelo desvio, sem cortar caminho pelas plantas.
  function volta(ator) {
    if (ator.y < 0 || Math.abs(ator.x) < 310) return [];
    return [ator.x < 0 ? CRIACAO.galinha.desvio : CRIACAO.vaca.desvio];
  }
  function rotaAte(ator, u, v) {
    const pontos = [];
    let aqui = naGrade(ator.x, ator.y);
    if (!noCampo(ator.x, ator.y)) { pontos.push(...volta(ator), ENTRADA, quina(0, 0)); aqui = { u: 0, v: 0 }; }
    const uv = Math.round(aqui.v); // vão em que a pessoa está
    const cu = Math.round(u);
    if (Math.abs(aqui.v - v) > 0.05) pontos.push(quina(aqui.u, uv), quina(cu, uv), quina(cu, v));
    pontos.push(quina(u, v));
    return pontos;
  }
  function rotaPorta(ator, porta) {
    const pontos = [];
    if (noCampo(ator.x, ator.y)) { const g = naGrade(ator.x, ator.y); pontos.push(quina(0, Math.round(g.v)), quina(0, 0), ENTRADA); } else if (volta(ator).length) pontos.push(...volta(ator), ENTRADA);
    pontos.push(porta);
    return pontos;
  }
  function irAoCanteiro(ator, i, tarefa) {
    const [c, r] = CELULAS[i];
    ator.rota = rotaAte(ator, c + 0.42, r + 1);
    ator.fazer = { ms: tarefa === 'olhar' ? 1500 : 900, pose: { water: 'regar', olhar: '' }[tarefa] ?? 'colher', mao: { harvest: 'cesta', water: 'regador', plant: 'enxada', plan: 'enxada' }[tarefa] || '', vira: 1, tarefa };
  }
  function irACriacao(ator, id, tarefa) {
    const { porta, desvio } = CRIACAO[id];
    const perto = volta(ator)[0] === desvio;
    ator.rota = perto ? [porta] : [...rotaPorta(ator, ENTRADA), desvio, porta];
    ator.fazer = { ms: 1100, pose: 'colher', mao: tarefa === 'collect' ? 'cesta' : '', vira: id === 'vaca' ? 1 : -1, tarefa: tarefa === 'collect' ? 'harvest' : tarefa };
  }
  function irAPorta(ator, nome, fazer) { ator.rota = rotaPorta(ator, PORTA[nome]); ator.fazer = { ms: 700, lado: 'costas', ...fazer }; }

  // Um ponto qualquer dentro do losango da criação.
  function pontoNa(id) { const { x, y, rx, ry } = CRIACAO[id]; const a = Math.random() - 0.5; const b = Math.random() - 0.5; return { x: x + (a - b) * rx, y: y + (a + b) * ry }; }

  function passear(ator, agora) {
    if (ator.tipo === 'pato') { const g = Math.random() * 6.28; ator.rota = [{ x: LUGAR.lago.x + Math.cos(g) * LUGAR.lago.rx * 0.68, y: LUGAR.lago.y + Math.sin(g) * LUGAR.lago.ry * 0.62 }]; ator.fazer = { ms: 2000 + Math.random() * 5000 }; return; }
    if (ator.tipo === 'vaca' || ator.tipo === 'porco') { ator.rota = [pontoNa(ator.tipo)]; ator.fazer = { ms: 4000 + Math.random() * 7000, pose: ator.tipo === 'vaca' && Math.random() < 0.75 ? 'pastar' : '' }; return; }
    if (ator.tipo === 'galinha') { ator.rota = [pontoNa('galinha')]; ator.fazer = { ms: 900 + Math.random() * 3000, pose: Math.random() < 0.75 ? 'bicar' : '' }; return; }
    // cachorro: acompanha o dono e senta quando ele para
    if (Math.hypot(dono.x - ator.x, dono.y - ator.y) > 58) {
      const g = naGrade(dono.x, dono.y);
      ator.rota = noCampo(dono.x, dono.y) ? rotaAte(ator, Math.max(0, g.u - 0.45), Math.round(g.v)) : rotaPorta(ator, { x: dono.x + 30, y: dono.y + 12 });
      ator.fazer = { ms: 250 };
    } else ator.livreEm = agora + 400;
  }

  function escolher(ator, agora) {
    if (ator.tipo !== 'pessoa') return passear(ator, agora);
    if (ator.fila.length) { const { i, bicho, tarefa } = ator.fila.shift(); return bicho ? irACriacao(ator, bicho, tarefa) : irAoCanteiro(ator, i, tarefa); }
    if (ator.caixa) return irAPorta(ator, ator.trouxe ? 'balcao' : 'celeiro', { solta: true, lado: ator.trouxe ? 'frente' : 'costas' });
    const { plots, helpers } = lerEstado();
    const i = Math.floor(Math.random() * plots.length);
    if (ator === dono) {
      // sem ordem do jogador, dá uma volta para olhar a plantação
      if (agora - ator.ultima > 7000 && Math.random() < 0.4) return irAoCanteiro(ator, i, 'olhar');
      ator.lado = 'frente'; ator.livreEm = agora + 2600;
      return undefined;
    }
    const tarefa = helpers.find((h) => h.id === ator.ajudante)?.task;
    if (tarefa === 'feira') {
      if (Math.hypot(ator.x - PORTA.balcao.x, ator.y - PORTA.balcao.y) > 20) return irAPorta(ator, 'balcao', { ms: 4500, lado: 'frente' });
      if (Math.random() < 0.4) return irAPorta(ator, 'celeiro', { pega: true });
      ator.livreEm = agora + 3000;
      return undefined;
    }
    if (tarefa === 'bichos') {
      const abertas = R.ANIMALS.filter((a) => lerEstado().pens[a.id].open);
      if (abertas.length) { irACriacao(ator, abertas[Math.floor(Math.random() * abertas.length)].id, 'pet'); ator.fazer.ms = 3500; return undefined; }
      return irAoCanteiro(ator, i, 'olhar');
    }
    return irAoCanteiro(ator, i, !plots[i].crop ? 'olhar' : tarefa === 'rega' ? 'water' : 'plant');
  }

  const PASSO = { cachorro: 105, galinha: 20, vaca: 9, porco: 11, pato: 8 };
  function mover(ator, dt, agora) {
    if (agora < ator.livreEm) return;
    if (ator.fazendo) {
      const f = ator.fazendo;
      if (f.solta) { ator.caixa = false; ator.trouxe = false; }
      if (f.pega) { ator.caixa = true; ator.trouxe = true; }
      if (f.tarefa === 'harvest' && ator !== dono) ator.caixa = true;
      ator.pose = ''; ator.mao = ''; ator.fazendo = null;
    }
    const alvo = ator.rota[0];
    ator.andando = !!alvo;
    if (!alvo) {
      const f = ator.fazer;
      if (!f) { escolher(ator, agora); return; }
      ator.fazer = null; ator.fazendo = f; ator.pose = f.pose || ''; ator.mao = f.mao || '';
      if (ator.tipo === 'pessoa') { ator.lado = f.lado || (f.pose ? 'lado' : 'frente'); if (f.vira) ator.vira = f.vira; }
      ator.livreEm = agora + f.ms * (ator.fila.length ? 0.35 : 1);
      return;
    }
    const dx = alvo.x - ator.x; const dy = alvo.y - ator.y; const falta = Math.hypot(dx, dy);
    const v = ator === dono ? (ator.fila.length > 1 ? 330 : ator.fazer?.tarefa === 'olhar' ? 48 : 190) : PASSO[ator.tipo] || 52;
    const passo = v * dt;
    ator.andado += Math.min(passo, falta);
    if (falta <= passo || calmo.matches) { ator.x = alvo.x; ator.y = alvo.y; ator.rota.shift(); return; }
    ator.x += (dx / falta) * passo; ator.y += (dy / falta) * passo;
    if (Math.abs(dx) > 1) ator.vira = dx < 0 ? -1 : 1;
    ator.lado = Math.abs(dx) > Math.abs(dy) * 0.8 ? 'lado' : dy < 0 ? 'costas' : 'frente';
  }

  const pessoas = new Map();
  function pessoaPronta(a, n, pose, pisca) {
    const chave = `${a.marca}|${n}|${a.lado}|${a.mao}|${a.caixa}|${pose.fase ?? ''}|${pose.gesto || ''}${pose.quadro ?? ''}|${pisca}`;
    let img = pessoas.get(chave);
    if (!img) {
      if (pessoas.size > 900) pessoas.clear();
      img = P.desenhar(pisca ? { ...P.limpar(a.visual), formaOlho: 'feliz' } : a.visual, { lado: a.lado, mao: a.mao, caixa: a.caixa, pose, n });
      pessoas.set(chave, img);
    }
    return img;
  }

  function pintarAtor(c, a, agora) {
    const meio = Math.floor(a.andado / 7) % 2;
    if (a.tipo !== 'pessoa') {
      const q = a.andando ? meio : Math.floor(agora / 420 + a.x) % 2;
      const feita = a.tipo === 'vaca' ? D.vaca(a.andando ? Math.floor(a.andado / 5) % 2 : 0, a.pose === 'pastar') : a.tipo === 'porco' ? D.porco(a.andando ? 1 + meio : 0) : a.tipo === 'pato' ? D.pato(q) : a.tipo === 'galinha' ? D.galinha(a.andando ? q : 0, a.cor, a.pose === 'bicar' && q) : D.cachorro(q, !a.andando);
      colar(c, feita, a.x, a.y, { vira: a.vira, k: a.tipo === 'vaca' ? 1 : 0.92 });
      return;
    }
    const bate = Math.floor(agora / 260) % 2;
    const pose = a.andando ? { fase: (Math.floor(a.andado / 5) % 6) / 6 } : a.pose ? { gesto: a.mao === 'enxada' ? 'cavar' : a.pose, quadro: bate } : {};
    const pisca = (agora + a.x * 90) % 3800 < 130;
    c.beginPath(); c.ellipse(a.x + 1, a.y, 11, 4.4, 0, 0, 7); c.fillStyle = 'rgba(28,38,10,.34)'; c.fill();
    // A pessoa é desenhada na grade final de pixels: só estica quando o zoom pede.
    const medida = TAMANHO * escala * 2; const n = medida > 1.7 ? 1 : 0.5; const r = n === 1 ? medida / 2 : medida;
    const estica = r > 0.78 && r < 1.28 ? 1 : r;
    const img = pessoaPronta(a, n, pose, pisca);
    const w = Math.round(img.width * estica); const h = Math.round(img.height * estica); const vira = a.lado === 'lado' ? a.vira : 1;
    c.setTransform(vira, 0, 0, 1, Math.round(a.x * escala) + origemX, Math.round(a.y * escala) + origemY);
    c.drawImage(img, -Math.round(w / 2), Math.round((P.TOPO / P.ALTO) * h), w, h);
    c.setTransform(escala, 0, 0, escala, origemX, origemY);
    if (a.pose === 'regar') for (let i = 0; i < 9; i++) { const t = (agora / 420 + i / 9) % 1; D.bola(c, a.x + a.vira * (24 + (i % 3) * 4), a.y - 23 + t * 23, 1.2, '#bfe9ff', 1.9); }
  }

  function ajustarElenco() {
    const estado = lerEstado();
    const visual = P.limpar(estado.fazendeiro?.visual);
    if (!dono) {
      dono = novoAtor('pessoa', { ...PORTA.casa, ultima: 0 });
      novoAtor('cachorro', { x: PORTA.casa.x + 26, y: PORTA.casa.y + 12 });
      for (const x of [-40, 0, 50]) novoAtor('pato', { x: LUGAR.lago.x + x, y: LUGAR.lago.y + x * 0.3 });
    }
    for (const { id } of R.ANIMALS) {
      const rebanho = atores.filter((a) => a.tipo === id);
      for (let k = rebanho.length; k < estado.pens[id].n; k++) novoAtor(id, { ...pontoNa(id), cor: CRIACAO[id].cores?.[k], vira: k % 2 ? -1 : 1, livreEm: performance.now() + Math.random() * 4000 });
      for (const a of rebanho.slice(estado.pens[id].n)) atores.splice(atores.indexOf(a), 1);
    }
    dono.visual = visual; dono.marca = JSON.stringify(visual);
    for (const { id } of estado.helpers) if (!atores.some((a) => a.ajudante === id)) novoAtor('pessoa', { x: PORTA.balcao.x, y: PORTA.balcao.y, ajudante: id, visual: P.EQUIPE[id], marca: id });
    for (const a of atores.filter((x) => x.ajudante && !estado.helpers.some((h) => h.id === x.ajudante))) atores.splice(atores.indexOf(a), 1);
  }

  // ---- câmera ----
  // Espaço coberto pelos botões da tela em cada formato.
  function bordas() {
    if (largura >= 1000) return { t: 40, b: 130, e: 20, d: 20 };
    if (altura <= 480) return { t: 58, b: 74, e: 8, d: 84 };
    return { t: 116, b: 184, e: 8, d: 8 };
  }
  const zoomMinimo = () => Math.max(largura / (MUNDO.x1 - MUNDO.x0), altura / (MUNDO.y1 - MUNDO.y0), 0.5);
  function limitar(c) {
    c.z = Math.min(2.4, Math.max(zoomMinimo(), c.z));
    const w = largura / 2 / c.z; const h = altura / 2 / c.z;
    c.x = Math.min(MUNDO.x1 - w, Math.max(MUNDO.x0 + w, c.x)); c.y = Math.min(MUNDO.y1 - h, Math.max(MUNDO.y0 + h, c.y));
    return c;
  }
  function enquadrar() {
    const pontos = CELULAS.slice(0, Math.min(CELULAS.length, lerEstado().plots.length + 1)).map(centro);
    const xs = pontos.map((p) => p.x); const ys = pontos.map((p) => p.y);
    // a casa e o celeiro entram inteiros no enquadramento
    const x0 = Math.min(-272, Math.min(...xs) - 78); const x1 = Math.max(284, Math.max(...xs) + 78); const y0 = -412; const y1 = Math.max(...ys) + 58;
    const b = bordas(); const w = largura - b.e - b.d; const h = altura - b.t - b.b;
    const z = Math.min(largura >= 1000 ? 1.55 : 1.25, w / (x1 - x0), h / (y1 - y0));
    const c = limitar({ x: 0, y: 0, z: Math.max(z, 0.5) });
    c.x = (x0 + x1) / 2 - (b.e + w / 2 - largura / 2) / c.z; c.y = (y0 + y1) / 2 - (b.t + h / 2 - altura / 2) / c.z;
    return limitar(c);
  }
  const paraTela = (x, y) => ({ x: (x - camera.x) * camera.z + largura / 2, y: (y - camera.y) * camera.z + altura / 2 });
  const paraMundo = (x, y) => ({ x: (x - largura / 2) / camera.z + camera.x, y: (y - altura / 2) / camera.z + camera.y });

  function medir() {
    const w = campo.clientWidth; const h = campo.clientHeight;
    if (!w || !h) return;
    const primeira = !largura;
    const mudou = Math.abs(w - largura) > 1 || Math.abs(h - altura) > 120;
    largura = w; altura = h;
    const denso = devicePixelRatio || 1;
    const ponto = Math.max(1, Math.round((w >= 1000 ? 2 : 1) * denso)) / denso;
    dpr = 1 / ponto; nitido = Math.min(2, denso);
    tela.width = Math.ceil(w / ponto); tela.height = Math.ceil(h / ponto);
    tela.style.width = `${tela.width * ponto}px`; tela.style.height = `${tela.height * ponto}px`;
    letras.width = Math.round(w * nitido); letras.height = Math.round(h * nitido);
    if (primeira || mudou) Object.assign(camera, enquadrar(), { alvo: null }); else limitar(camera);
  }

  // ---- pixels ----
  // Cada peça vira pixel art no tamanho exato do zoom atual. Durante a pinça, estica a última versão.
  let escala = 0; let origemX = 0; let origemY = 0; let base = 0; let vista = 0; let vistaDesde = 0; let miudas = new WeakMap();
  function prepararPixels(agora) {
    escala = dpr * camera.z;
    origemX = Math.round((largura / 2 - camera.x * camera.z) * dpr); origemY = Math.round((altura / 2 - camera.y * camera.z) * dpr);
    if (escala !== vista) { vista = escala; vistaDesde = agora; }
    if (base !== escala && (!base || agora - vistaDesde > 180)) { base = escala; miudas = new WeakMap(); }
  }
  function miuda(origem, w, h, k) {
    let porTamanho = miudas.get(origem);
    if (!porTamanho) miudas.set(origem, porTamanho = {});
    return porTamanho[k] || (porTamanho[k] = D.pixelar(origem, Math.round(w * k * base), Math.round(h * k * base)));
  }
  // pulo: estica na hora, sem refazer os pixels.
  function colar(c, feita, x, y, { k = 1, vira = 1, inclina = 0, pulo = 1 } = {}) {
    const img = miuda(feita.tela, feita.w, feita.h, k); const r = (escala / base) * pulo;
    const px = Math.round(x * escala) + origemX; const py = Math.round(y * escala) + origemY;
    const dx = Math.round(feita.x * k * escala * pulo); const dy = Math.round(feita.y * k * escala * pulo); const w = Math.round(img.width * r); const h = Math.round(img.height * r);
    if (vira !== 1 || inclina) c.setTransform(vira, 0, -inclina, 1, px, py); else c.setTransform(1, 0, 0, 1, px, py);
    c.drawImage(img, dx, dy, w, h);
    c.setTransform(escala, 0, 0, escala, origemX, origemY);
  }

  // ---- luz e tempo ----
  function hora() { const h = new Date().getHours() + new Date().getMinutes() / 60; return h < 5 || h >= 19 ? 'noite' : h < 7 ? 'manha' : h >= 17 ? 'tarde' : 'dia'; }
  const LUZ = { manha: '#ffe9d2', tarde: '#ffe2b4', noite: '#a9b4e6' };
  let horaPintada = '';

  function pintarTempo(c, agora) {
    // sombras de nuvem passando
    if (tempo !== 'chuva' && !calmo.matches) for (let i = 0; i < 4; i++) {
      const x = ((agora / 55 + i * 560) % 2400) - 1200; const y = -420 + i * 270;
      c.fillStyle = 'rgba(20,50,20,.09)';
      for (const [dx, dy, r] of [[0, 0, 120], [90, 20, 90], [-100, 16, 80]]) { c.beginPath(); c.ellipse(x + dx, y + dy, r, r * 0.42, 0, 0, 7); c.fill(); }
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cor = tempo === 'chuva' ? D.mistura(LUZ[hora()] || '#ffffff', '#8fa9c9', 0.45) : tempo === 'seca' ? '#ffdfa6' : LUZ[hora()];
    if (cor) { c.globalCompositeOperation = 'multiply'; c.fillStyle = cor; c.fillRect(0, 0, largura, altura); c.globalCompositeOperation = 'source-over'; }
    if (hora() === 'noite') {
      c.globalCompositeOperation = 'lighter';
      for (const [x, y, r] of [[-226, -272, 90], [-122, -282, 80], [330, -150, 90]]) { const p = paraTela(x, y); const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * camera.z); g.addColorStop(0, 'rgba(255,190,80,.5)'); g.addColorStop(1, 'rgba(255,170,60,0)'); c.fillStyle = g; c.fillRect(p.x - r * camera.z, p.y - r * camera.z, r * 2 * camera.z, r * 2 * camera.z); }
      if (!calmo.matches) for (let i = 0; i < 26; i++) { const p = paraTela(Math.sin(i * 77 + agora / 4000) * 420, -40 + Math.cos(i * 31 + agora / 5200) * 300); D.bola(c, p.x, p.y, 1.7, `rgba(230,255,120,${(0.5 + 0.5 * Math.sin(agora / 500 + i * 2)).toFixed(2)})`); }
      c.globalCompositeOperation = 'source-over';
    }
    if (tempo === 'chuva') {
      c.beginPath();
      for (let i = 0; i < 120; i++) { const x = ((i * 137.5 + (calmo.matches ? 0 : -agora * 0.12)) % (largura + 60) + largura + 60) % (largura + 60); const y = (i * 91.7 + (calmo.matches ? 0 : agora * (0.75 + (i % 5) * 0.08))) % (altura + 40) - 20; c.moveTo(x, y); c.lineTo(x - 3.4, y + 17); }
      c.strokeStyle = 'rgba(222,240,255,.55)'; c.lineWidth = 1.4; c.stroke();
    }
    if (tempo === 'geada') for (let i = 0; i < 70; i++) { const x = ((i * 137.5 + Math.sin(agora / 900 + i) * 18) % largura + largura) % largura; const y = (i * 91.7 + (calmo.matches ? 0 : agora * (0.03 + (i % 4) * 0.012))) % (altura + 20) - 10; D.bola(c, x, y, 1.3 + (i % 3) * 0.7, 'rgba(255,255,255,.85)'); }
  }

  // ---- canteiros ----
  function faseDe(plot, agora) {
    if (R.isRipe(plot, agora)) return 3;
    const k = (agora - plot.plantedAt) / (plot.readyAt - plot.plantedAt);
    return k < 0.18 ? 0 : k < 0.55 ? 1 : 2;
  }
  function pilula(c, x, y, texto, { fundo = 'rgba(48,26,12,.82)', cor = '#fff', letra = 14 } = {}) {
    const k = 1 / camera.z; c.font = `400 ${letra * k}px ${LETRA}`;
    const w = c.measureText(texto).width + 11 * k; const h = (letra + 6) * k;
    c.fillStyle = fundo; c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, h / 2.4); c.fill();
    c.fillStyle = cor; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(texto, x, y + 0.5 * k); c.textBaseline = 'alphabetic';
    return w;
  }
  const LETRA = "'Jersey 15', sans-serif";
  function gravar(c, texto, x, y, cabe, tamanho) {
    c.font = `400 ${tamanho}px ${LETRA}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = tamanho * 0.26; c.strokeStyle = D.TINTA; c.fillStyle = '#fff4d6';
    c.strokeText(texto, x, y, cabe); c.fillText(texto, x, y, cabe);
    return Math.min(cabe, c.measureText(texto).width);
  }
  function brilho(c, x, y, r) { c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * 0.785; const k = i % 2 ? r * 0.28 : r; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } c.closePath(); c.fillStyle = '#fffbd0'; c.fill(); }

  function pintarCena(agora) {
    const c = ctx; const estado = lerEstado(); const t = Date.now(); const { plots } = estado;
    prepararPixels(agora);
    c.imageSmoothingEnabled = false;
    c.setTransform(escala, 0, 0, escala, origemX, origemY);
    colar(c, { tela: chao, x: MUNDO.x0, y: MUNDO.y0, w: MUNDO.x1 - MUNDO.x0, h: MUNDO.y1 - MUNDO.y0 }, 0, 0);
    colar(c, { tela: remendo, x: -360, y: -200, w: 720, h: 400 }, 0, 0);
    // brilho correndo na água
    if (!calmo.matches) { c.lineCap = 'round'; for (let i = 0; i < 16; i++) { const x = ((agora / 42 + i * 118) % 1800) - 900; D.curva(c, `M${x} ${leito(x) - 8 + (i % 4) * 9}q8 -3 18 0`, 'rgba(240,252,255,.75)', 1.6); } }

    const lista = [];
    const a = paraMundo(-90, -20); const b = paraMundo(largura + 90, altura + 160);
    for (const e of enfeites) if (e.x > a.x - 70 && e.x < b.x + 70 && e.y > a.y && e.y < b.y + 40) lista.push(e);
    for (const x of atores) lista.push({ ator: x, z: x.y });
    for (const { id, feed } of R.ANIMALS) {
      const pen = estado.pens[id]; const { cocho, produto } = CRIACAO[id];
      if (!pen.open) continue;
      const pronto = R.isReady(pen, t);
      lista.push({ feita: D.cocho(pen.load && !pronto ? feed : ''), x: cocho[0], y: cocho[1], z: cocho[1] });
      if (pronto) lista.push({ feita: D.produto(id), x: produto[0], y: produto[1], z: produto[1] });
    }
    CELULAS.forEach((cel, i) => {
      const { x, y } = centro(cel); const plot = plots[i];
      if (!plot) { if (i !== plots.length) lista.push({ feita: mato(i), x: x + ((i * 13) % 5) * 5 - 10, y: y + 6, z: y + 6 }); return; }
      const tipo = plot.terrain || '';
      colar(c, D.terra(tipo, plot.watered || tempo === 'chuva'), x, y);
      if (plot.crop) lista.push({ planta: plot, i, x, y, z: y });
    });
    const proximo = plots.length < CELULAS.length ? centro(CELULAS[plots.length]) : null;
    if (proximo) {
      const pode = textos.daParaAbrir();
      c.save(); c.translate(proximo.x, proximo.y); D.losango(c, 3); c.fillStyle = pode ? `rgba(255,226,90,${0.3 + Math.sin(agora / 300) * 0.12})` : 'rgba(255,255,255,.2)'; c.fill();
      c.setLineDash([9, 6]); c.lineWidth = 2.6; c.strokeStyle = '#fff'; c.stroke(); c.restore();
      lista.push({ venda: true, x: proximo.x, y: proximo.y + 12, z: proximo.y + 12 });
    }
    if (destaque >= 0) { const p = centro(CELULAS[destaque]); c.save(); c.translate(p.x, p.y); D.losango(c, 0); c.lineWidth = 5; c.strokeStyle = '#3b2212'; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); c.restore(); }

    lista.sort((m, n) => m.z - n.z);
    const vento = calmo.matches ? 0 : (tempo === 'chuva' ? 1.7 : 1);
    for (const o of lista) {
      if (o.ator) pintarAtor(c, o.ator, agora);
      else if (o.planta) {
        const { crop, variety } = o.planta; const fase = faseDe(o.planta, t);
        const salto = o.i === ultimo.i && agora - ultimo.t < 260 ? 0.72 + ((agora - ultimo.t) / 260) * 0.28 : 1;
        colar(c, D.plantacao(crop, fase, variety), o.x, o.y, { pulo: salto, inclina: fase ? Math.sin(agora / 850 + o.x * 0.02 + o.y * 0.03) * D.ALTAS[crop] * vento : 0 });
        if (fase === 3 && !calmo.matches) for (let k = 0; k < 3; k++) { const f = (agora / 1500 + k / 3 + o.i * 0.37) % 1; const n = Math.floor(agora / 1500 + k / 3 + o.i * 0.37); brilho(c, o.x + Math.sin(n * 9 + k * 4) * 36, o.y - 14 + Math.cos(n * 5 + k) * 11, Math.sin(f * 3.14) * 5); }
      } else if (o.venda) {
        colar(c, D.placa('MMMM', 0), o.x, o.y);
      } else colar(c, o.feita, o.x, o.y, { inclina: o.mole ? Math.sin(agora / 1300 + o.x) * o.mole * vento : 0 });
      if (o.nome === 'casa' && !calmo.matches) for (let k = 0; k < 4; k++) { const f = (agora / 3600 + k / 4) % 1; D.bola(c, o.x + 35 + Math.sin(f * 5) * 4 + f * 12, o.y - 98 - f * 44, 3.5 + f * 8, `rgba(255,255,255,${(0.5 * (1 - f)).toFixed(2)})`); }
    }
    // borboletas
    if (!calmo.matches && hora() !== 'noite' && tempo !== 'chuva' && D.ESTACAO[estacao].flores) for (let i = 0; i < 5; i++) {
      const x = Math.sin(agora / 3100 + i * 2.1) * 170 + (i - 2) * 95; const y = Math.cos(agora / 2300 + i * 1.7) * 90 + 10; const asa = Math.abs(Math.sin(agora / 90 + i)) * 4 + 0.8; const cor = ['#ffd42e', '#ff8ab8', '#8fd0ff', '#fff', '#ffa43d'][i];
      D.bola(c, x - asa / 2, y, asa * 0.7, cor, 3, 0.4); D.bola(c, x + asa / 2, y, asa * 0.7, cor, 3, -0.4); D.risco(c, [[x, y - 2.6], [x, y + 2.6]], D.TINTA, 1.1);
    }
    pintarTempo(c, agora);
    escrever(plots, t, proximo);
  }

  // Textos por cima dos pixels e da luz, na nitidez da tela.
  function escrever(plots, t, proximo) {
    const c = letras.getContext('2d'); const z = camera.z * nitido;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, letras.width, letras.height);
    c.setTransform(z, 0, 0, z, (origemX / dpr) * nitido, (origemY / dpr) * nitido);
    const nome = lerEstado().fazendeiro?.fazenda;
    if (nome) gravar(c, nome, -76, -217.5, 80, 15);
    if (proximo) {
      const m = icone('moeda'); const y = proximo.y - 15.5; const k = Math.max(1, 0.95 / camera.z);
      const w = gravar(c, textos.preco(), proximo.x + 8 * k, y, 58 * k, 16 * k);
      if (m) c.drawImage(m, proximo.x + 8 * k - w / 2 - 17 * k, y - 8 * k, 15 * k, 15 * k);
    }
    // balão da criação: o que está pronto, a comida que falta ou o tempo
    for (const { id, feed, gives, open } of R.ANIMALS) {
      const pen = lerEstado().pens[id]; const [x, y] = CRIACAO[id].balao; const k = Math.max(1, 0.8 / camera.z);
      if (!pen.open) {
        const w = pilula(c, x + 9 * k, y, textos.numero(open), { letra: 16 }); const m = icone('moeda');
        if (m) c.drawImage(m, x + 9 * k - w / 2 - 17 * k, y - 8 * k, 16 * k, 16 * k);
      } else if (pen.load && !R.isReady(pen, t)) pilula(c, x, y, textos.falta(pen.readyAt), { letra: 16 });
      else {
        const m = icone(pen.load ? gives : feed); const sobe = pen.load && !calmo.matches ? Math.sin(performance.now() / 260) * 3 : 0;
        c.beginPath(); c.roundRect(x - 17 * k, y - 17 * k + sobe, 34 * k, 34 * k, 6 * k); c.moveTo(x - 6 * k, y + 17 * k + sobe); c.lineTo(x, y + 25 * k + sobe); c.lineTo(x + 6 * k, y + 17 * k + sobe);
        c.fillStyle = pen.load ? '#fff1a6' : '#fdeec9'; c.lineWidth = 2.5 * k; c.strokeStyle = D.TINTA; c.stroke(); c.fill();
        if (m) c.drawImage(m, x - 13 * k, y - 13 * k + sobe, 26 * k, 26 * k);
      }
    }
    plots.forEach((plot, i) => {
      if (!plot.crop) return;
      const { x, y } = centro(CELULAS[i]);
      if (!R.isRipe(plot, t) && camera.z > 0.62) pilula(c, x, y + 19, textos.tempo(i));
      if (plot.plan && plot.plan !== plot.crop) { const m = icone(plot.plan); c.beginPath(); c.arc(x, y - 30, 12, 0, 7); c.fillStyle = '#fdeec9'; c.fill(); c.lineWidth = 2; c.strokeStyle = D.TINTA; c.stroke(); if (m) c.drawImage(m, x - 8.5, y - 38.5, 17, 17); }
    });
  }

  let antes = 0;
  function quadro(agora) {
    requestAnimationFrame(quadro);
    if (document.hidden || !largura || !chao || agora - antes < (calmo.matches ? 400 : 24) || document.querySelector('.abertura[open]')) return;
    const dt = Math.min(0.1, (agora - antes) / 1000); antes = agora;
    if (camera.alvo) {
      const k = calmo.matches ? 1 : 1 - Math.exp(-dt * 6); const a = camera.alvo;
      camera.x += (a.x - camera.x) * k; camera.y += (a.y - camera.y) * k; camera.z += (a.z - camera.z) * k;
      if (Math.abs(a.x - camera.x) + Math.abs(a.y - camera.y) < 0.5) camera.alvo = null;
    }
    for (const a of atores) mover(a, dt, agora);
    pintarCena(agora);
    if (agora - relogio > 200) { relogio = agora; seguirLetreiros(); }
  }

  // ---- toques ----
  // A criação embaixo do dedo: a área cercada, o balão ou o galinheiro.
  function criacaoEm(x, y) {
    if (Math.abs(x - LUGAR.galinheiro.x) < 46 && y < LUGAR.galinheiro.y + 22 && y > LUGAR.galinheiro.y - 60) return 'galinha';
    return R.ANIMALS.map((a) => a.id).find((id) => {
      const p = CRIACAO[id]; const [bx, by] = p.balao; const cerca = { galinha: [80, 34], vaca: [150, 75], porco: [90, 45] }[id];
      return Math.abs(x - p.x) / cerca[0] + Math.abs(y + 6 - p.y) / cerca[1] < 1 || Math.hypot(x - bx, y - by) < 26 / Math.min(1, camera.z);
    });
  }
  const dedos = new Map();
  let gesto = null; // { tipo: 'lavoura' | 'mapa' | 'pinca' }
  function ligarToques() {
    const ponto = (e) => { const r = tela.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const plantar = (p) => { const m = paraMundo(p.x, p.y); const i = indiceEm(m.x, m.y); if (i >= 0 && i < lerEstado().plots.length && !gesto.vistos.has(i)) { gesto.vistos.add(i); avisar.aoTocar(i); } };
    tela.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      tela.setPointerCapture?.(e.pointerId);
      const p = ponto(e); dedos.set(e.pointerId, p); camera.alvo = null;
      if (dedos.size === 2) { const [a, b] = [...dedos.values()]; gesto = { tipo: 'pinca', d: Math.hypot(a.x - b.x, a.y - b.y), z: camera.z, m: paraMundo((a.x + b.x) / 2, (a.y + b.y) / 2) }; return; }
      if (dedos.size > 2) return;
      const m = paraMundo(p.x, p.y); const i = indiceEm(m.x, m.y);
      if (i >= 0 && i < lerEstado().plots.length) { gesto = { tipo: 'lavoura', vistos: new Set() }; plantar(p); } else gesto = { tipo: 'mapa', de: p, x: camera.x, y: camera.y, i };
    });
    tela.addEventListener('pointermove', (e) => {
      if (!dedos.has(e.pointerId) || !gesto) return;
      const p = ponto(e); const velho = dedos.get(e.pointerId); dedos.set(e.pointerId, p);
      if (gesto.tipo === 'pinca') {
        const [a, b] = [...dedos.values()]; if (!b) return;
        camera.z = Math.min(2.4, Math.max(zoomMinimo(), gesto.z * Math.hypot(a.x - b.x, a.y - b.y) / gesto.d));
        camera.x = gesto.m.x - ((a.x + b.x) / 2 - largura / 2) / camera.z; camera.y = gesto.m.y - ((a.y + b.y) / 2 - altura / 2) / camera.z; limitar(camera);
      } else if (gesto.tipo === 'mapa') {
        if (Math.hypot(p.x - gesto.de.x, p.y - gesto.de.y) > 8) gesto.andou = true;
        if (gesto.andou) { camera.x = gesto.x - (p.x - gesto.de.x) / camera.z; camera.y = gesto.y - (p.y - gesto.de.y) / camera.z; limitar(camera); }
      } else { // passa por todos os canteiros entre dois pontos, mesmo com o dedo rápido
        const n = Math.ceil(Math.hypot(p.x - velho.x, p.y - velho.y) / 14); for (let k = 1; k <= n; k++) plantar({ x: velho.x + ((p.x - velho.x) * k) / n, y: velho.y + ((p.y - velho.y) * k) / n });
      }
    });
    const soltar = (e) => {
      if (!dedos.delete(e.pointerId)) return;
      const g = gesto;
      if (g?.tipo === 'pinca') { if (!dedos.size) gesto = null; return; }
      gesto = null;
      if (g?.tipo === 'mapa' && !g.andou && e.type === 'pointerup') {
        if (g.i === lerEstado().plots.length) avisar.aoAbrir();
        else {
          const m = paraMundo(g.de.x, g.de.y);
          const quem = atores.find((a) => a.ajudante && Math.abs(a.x - m.x) < 16 && m.y < a.y + 6 && m.y > a.y - 64);
          const predio = enfeites.find((o) => o.nome && Math.abs(m.x - o.x) < 70 && m.y < o.y + 40 && m.y > o.y - 100);
          const bicho = criacaoEm(m.x, m.y);
          if (quem) avisar.aoVisitar('equipe'); else if (bicho) avisar.aoCuidar(bicho); else if (predio && predio.nome !== 'casa') avisar.aoVisitar(predio.nome);
        }
      }
      avisar.aoSoltar();
    };
    tela.addEventListener('pointerup', soltar); tela.addEventListener('pointercancel', soltar);
    tela.addEventListener('wheel', (e) => { e.preventDefault(); const p = ponto(e); const m = paraMundo(p.x, p.y); camera.alvo = null; camera.z = Math.min(2.4, Math.max(zoomMinimo(), camera.z * Math.exp(-e.deltaY * 0.0014))); camera.x = m.x - (p.x - largura / 2) / camera.z; camera.y = m.y - (p.y - altura / 2) / camera.z; limitar(camera); }, { passive: false });
  }

  // ---- chamadas da tela ----
  let abertosAntes = 0;
  let nomePintado = '';
  function atualizar() {
    const { estacao: e, tempo: t } = document.body.dataset;
    const estado = lerEstado(); const nome = estado.fazendeiro?.fazenda || '';
    tempo = t;
    const n = estado.plots.length;
    if (e !== estacao) { estacao = e; pintarChao(); montarEnfeites(); remendoDe = ''; horaPintada = hora(); nomePintado = nome; } else if (hora() !== horaPintada || nome !== nomePintado) { horaPintada = hora(); nomePintado = nome; montarEnfeites(); }
    if (remendoDe !== `${n}|${estacao}`) { remendoDe = `${n}|${estacao}`; pintarRemendo(n); }
    if (n !== abertosAntes) { if (abertosAntes && largura) camera.alvo = enquadrar(); abertosAntes = n; }
    if (!largura) medir();
    ajustarElenco();
  }

  const ultimo = { i: -1, t: 0 };
  // O jogador tocou no canteiro ou em uma criação: o fazendeiro vai até lá.
  const agir = (i, tarefa) => mandar({ i, tarefa });
  const cuidar = (bicho, tarefa) => mandar({ bicho, tarefa });
  function mandar(ordem) {
    const { i, tarefa } = ordem;
    if (i >= 0 && (tarefa === 'harvest' || tarefa === 'plant')) Object.assign(ultimo, { i, t: performance.now() });
    if (!dono) return;
    dono.ultima = performance.now();
    if (dono.fazer?.tarefa === 'olhar') { dono.rota = []; dono.fazer = null; }
    if (!dono.fazendo?.pose) dono.livreEm = Math.min(dono.livreEm, performance.now());
    dono.fila.push(ordem);
    if (dono.fila.length > 5) dono.fila.splice(0, dono.fila.length - 5);
  }
  // Um ajudante acabou de cuidar deste canteiro: mostra a pessoa indo até lá.
  function ajudou(i, id) {
    const ator = atores.find((a) => a.ajudante === id);
    if (!ator || !CELULAS[i]) return;
    const rega = lerEstado().helpers.find((h) => h.id === id)?.task === 'rega';
    Object.assign(ator, { caixa: false, trouxe: false, rota: [], fazer: null, fila: [{ i, tarefa: rega ? 'water' : 'harvest' }] });
  }

  function ajudouBicho(bicho, id) {
    const ator = atores.find((a) => a.ajudante === id);
    if (ator) Object.assign(ator, { caixa: false, trouxe: false, rota: [], fazer: null, fila: [{ bicho, tarefa: 'collect' }] });
  }
  // Leva a câmera até a criação.
  function mostrar(bicho) { camera.alvo = limitar({ x: CRIACAO[bicho].x, y: CRIACAO[bicho].y - 20, z: Math.max(camera.z, 1) }); }

  const soltos = [];
  function seguirLetreiros() { for (const s of soltos) { const p = paraTela(s.x, s.y); s.el.style.left = `${p.x}px`; s.el.style.top = `${p.y}px`; } }
  function flutuar(onde, conteudo) {
    const { x, y } = CRIACAO[onde] || centro(CELULAS[onde]); const el = document.createElement('span'); el.className = 'voo'; el.innerHTML = conteudo;
    const s = { el, x, y: y - 34 }; soltos.push(s); letreiros.append(el); seguirLetreiros();
    setTimeout(() => { el.remove(); soltos.splice(soltos.indexOf(s), 1); }, 1000);
  }

  function iniciar(opcoes) {
    ({ campo, lerEstado, textos } = opcoes); avisar = opcoes;
    tela = document.createElement('canvas'); tela.className = 'mundo'; tela.setAttribute('aria-hidden', 'true');
    letreiros = document.createElement('div'); letreiros.className = 'letreiros'; letreiros.setAttribute('aria-hidden', 'true');
    letras = document.createElement('canvas'); letras.className = 'mundo letras'; letras.setAttribute('aria-hidden', 'true');
    campo.prepend(tela, letras); campo.append(letreiros);
    ctx = tela.getContext('2d', { alpha: false });
    ligarToques();
    new ResizeObserver(medir).observe(campo);
    // as fontes chegam depois: refaz as placas com a letra certa
    document.fonts?.load("400 15px 'Jersey 15'").then(() => { nomePintado = null; });
    requestAnimationFrame(quadro);
  }

  root.Cena = { iniciar, atualizar, agir, cuidar, ajudou, ajudouBicho, mostrar, flutuar, ocupada: () => !!gesto, destacar: (i) => { destaque = i; } };
})(globalThis);
