// Tela de título, historinha e criação do fazendeiro.
(function (root) {
  'use strict';

  const D = root.Pintura;
  const P = root.Personagem;
  const p = (d, cor, resto = '') => `<path d="${d}" fill="${cor}" ${resto}/>`;
  const risco = (d, cor, w) => `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const bola = (x, y, rx, cor, ry = rx, resto = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${cor}" ${resto}/>`;
  const caixa = (x, y, w, h, cor, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${cor}"/>`;
  const caixaDeDialogo = () => document.getElementById('abertura');
  const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');

  const ZEFA = { pele: 6, cabelo: 'coque', corCabelo: 6, olhos: 1, rosto: 'liso', oculos: 'redondo', chapeu: 'nenhum', corChapeu: 5, roupa: 'vestido', corRoupa: 5, corBota: 1, extra: 'cachecol', corExtra: 2, corpo: 'medio' };
  const TEMPO_DO_QUADRO = 9000;

  // ---- peças dos quadros (1000 x 1000; o miolo aparece em qualquer tela) ----
  const at = (x, y, k, corpo) => `<g transform="translate(${x} ${y}) scale(${k})">${corpo}</g>`;
  // Tudo na historinha vira pixel art. Um desenho em SVG demora um instante para virar imagem:
  // na primeira volta ele entra na fila, e o quadro é montado de novo quando a fila acaba.
  const PONTO = 1.7; // tamanho do pixel, em unidades do quadro
  const prontos = new Map();
  let fila = [];
  const imagem = (tela, x, y, w, h, tipo) => `<image class="px" href="${endereco(tela, tipo)}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" preserveAspectRatio="none"/>`;
  function emPixels(corpo, [vx, vy, vw, vh], k, contorno, nome = corpo) {
    const chave = `${k}|${nome}`;
    if (prontos.has(chave)) return prontos.get(chave);
    fila.push(new Promise((fim) => {
      const img = new Image(); const n = 3 / PONTO; const w = Math.ceil(vw * k * n); const h = Math.ceil(vh * k * n);
      img.onload = () => {
        let tela = D.novaTela(w, h); tela.getContext('2d').drawImage(img, 0, 0, w, h);
        if (contorno) tela = D.contornar(tela, contorno);
        prontos.set(chave, D.pixelar(tela, (vw * k) / PONTO, (vh * k) / PONTO)); fim();
      };
      img.onerror = fim;
      img.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" width="${w}" height="${h}">${corpo}</svg>`)}`;
    }));
    return null;
  }
  // Roda a montagem até todas as imagens estarem prontas.
  async function montar(arte) {
    fila = []; let html = arte();
    if (fila.length) { await Promise.all(fila); fila = []; html = arte(); fila = []; }
    return html;
  }
  const pix = (corpo, caixaVista, x = 0, y = 0, k = 1) => { const tela = emPixels(corpo, caixaVista, k); return tela ? imagem(tela, x + caixaVista[0] * k, y + caixaVista[1] * k, caixaVista[2] * k, caixaVista[3] * k) : ''; };
  // Pessoas: k = 1 dá mais ou menos 84 unidades de altura no quadro.
  const POSES = {
    mexendo: [{ gesto: 'cavar', quadro: 0 }, { gesto: 'cavar', quadro: 1 }], regando: [{ gesto: 'regar', quadro: 0 }, { gesto: 'regar', quadro: 1 }],
    respira: [{}],
  };
  const pessoa = (x, y, k, visual, opcoes = {}, cls = 'respira') => {
    const u = k * 0.92; const n = k < 1.4 ? 0.5 : 1;
    const quadros = (POSES[cls] || POSES.respira).map((pose, i) => {
      const chave = `gente|${n}|${JSON.stringify([visual, opcoes, pose])}`;
      if (!prontos.has(chave)) prontos.set(chave, P.desenhar(visual, { ...opcoes, pose, n }));
      return `<g class="${i ? 'pose dois' : 'pose'}">${imagem(prontos.get(chave), x - (P.LARGO / 2) * u, y + P.TOPO * u, P.LARGO * u, P.ALTO * u)}</g>`;
    });
    return `${pix(bola(0, 0, 17, '#1c260a', 5, 'opacity=".3"'), [-20, -7, 40, 14], x, y, k)}<g class="${quadros.length > 1 ? 'alterna' : 'respira'}">${quadros.join('')}</g>`;
  };
  const nuvem = (x, y, k, o = 0.95) => `<g opacity="${o}">${pix(`${bola(0, 6, 60, '#c6dff0', 18)}${bola(0, 0, 60, '#fff', 22)}${bola(-26, -14, 30, '#fff', 24)}${bola(14, -22, 38, '#fff', 30)}`, [-64, -56, 130, 82], x, y, k)}</g>`;
  const nuvens = () => `<g class="nuvens">${nuvem(180, 400, 1.1)}${nuvem(560, 260, 0.9)}${nuvem(820, 410, 1.2)}${nuvem(1080, 330, 1)}</g>`;

  // As peças da fazenda entram na historinha como imagens. Cada uma é convertida uma vez.
  const enderecos = new WeakMap();
  const endereco = (tela, tipo) => { if (!enderecos.has(tela)) enderecos.set(tela, tela.toDataURL(tipo, 0.88)); return enderecos.get(tela); };
  const reduzidas = new WeakMap();
  const pecaEm = (feita, x, y, k = 1) => {
    if (!reduzidas.has(feita.tela)) reduzidas.set(feita.tela, {});
    const r = reduzidas.get(feita.tela);
    r[k] = r[k] || D.pixelar(feita.tela, (feita.w * k) / PONTO, (feita.h * k) / PONTO);
    return imagem(r[k], x + feita.x * k, y + feita.y * k, feita.w * k, feita.h * k);
  };
  const fundos = new Map();
  function fundo(nome, ...pedido) {
    if (!fundos.has(nome)) fundos.set(nome, D.pixelar(D.paisagem(...pedido), 1120 / PONTO, 1344 / PONTO));
    return imagem(fundos.get(nome), -60, -60, 1120, 1344);
  }
  const cercado = (x, y, n, dir, k = 1.5) => Array.from({ length: n }, (_, i) => pecaEm(D.cerca(dir), x + i * 30 * k, y + i * 15 * k * dir, k)).join('');

  const lata = (k = 1) => `<g transform="scale(${k})">${bola(4, 30, 40, '#10240d', 9, 'opacity=".3"')}${p('M-32 -30V26C-32 38 32 38 32 26V-30Z', '#d7372c')}${p('M-32 -12V12C-32 22 32 22 32 12V-12C32 -2 -32 -2 -32 -12Z', '#fff3d6')}${bola(0, -30, 32, '#f0c14f', 10)}${bola(0, -31, 26, '#8c5a31', 7)}
    ${[[-14, -33], [-4, -30], [7, -34], [15, -30], [0, -35]].map(([x, y], i) => bola(x, y, 5, ['#ffc928', '#6b3d1c', '#e8c057', '#3f8a38', '#ff9b45'][i], 3.6)).join('')}${risco('M0 14V3M0 6C-8 6 -10 0 -10 -3C-3 -3 0 1 0 6C0 1 3 -3 10 -3C10 0 8 6 0 6', '#3f8a38', 3)}</g>`;

  const caminhao = (cor = '#2c8fce') => `${bola(70, 4, 104, '#10240d', 9, 'opacity=".25"')}${p('M-30 -62H70V-12H-30Z', '#b97b42')}${risco('M-30 -46H70M-30 -29H70', '#8c5a31', 3)}${p('M70 -84H112C122 -84 128 -66 132 -52L160 -46C166 -44 168 -38 168 -30V-12H70Z', cor)}${p('M80 -76H110C116 -76 120 -64 122 -52H80Z', '#cdeefb')}${caixa(-36, -14, 208, 9, '#4b4a4a', 4)}${bola(164, -30, 6, '#ffe169', 7)}
    ${[4, 130].map((x) => bola(x, -6, 20, '#2a1a12') + bola(x, -6, 9, '#cfc6b8')).join('')}`;

  // Olha um pouco para baixo, para a caixa de texto não cobrir as pessoas.
  const quadroCom = (chaoPintado, corpo) => `<svg viewBox="0 170 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${chaoPintado}${corpo}</svg>`;
  const VALE = ['vale', ['#4fb0e8', '#a5dcf7', '#eefaf4'], 'primavera', 5];
  const canteiro = (planta, x, y, k, fase = 3) => pecaEm(D.terra('', false), x, y, k) + (planta ? pecaEm(D.plantacao(planta, fase, ''), x, y, k) : '');

  function valeVivo() {
    return quadroCom(fundo(...VALE), `${nuvens()}
      ${pecaEm(D.arvore('comum', 1, 'primavera'), 225, 590)}${pecaEm(D.arvore('pinheiro', 1, 'primavera'), 480, 560, 0.9)}${pecaEm(D.arvore('ipe', 2, 'primavera'), 730, 588)}${pecaEm(D.arvore('comum', 3, 'primavera'), 905, 600, 1.1)}${pecaEm(D.arvore('ipe', 1, 'primavera'), 75, 610, 1.1)}
      ${pecaEm(D.casa(false), 385, 600, 0.98)}${pecaEm(D.celeiro(), 612, 596, 0.95)}${pecaEm(D.casa(false), 850, 640, 0.9)}${pecaEm(D.casa(false), 130, 645, 0.9)}
      ${canteiro('milho', 500, 672, 1.12)}${canteiro('abobora', 365, 700, 1.12)}${canteiro('cafe', 635, 700, 1.12)}${canteiro('tomate', 432, 738, 1.12)}${canteiro('alface', 568, 738, 1.12)}${canteiro('milho', 232, 740, 1.12)}${canteiro('cacau', 770, 740, 1.12)}
      ${pessoa(500, 716, 0.95, P.EQUIPE.tiao, { lado: 'lado', mao: 'enxada' }, 'mexendo')}${pessoa(338, 768, 1.05, P.EQUIPE.jurema, { caixa: true }, 'carregando')}${pessoa(500, 792, 1.1, ZEFA, { mao: 'cesta' })}${pessoa(660, 772, 1.05, P.EQUIPE.iara, { mao: 'cesta' })}${pessoa(175, 800, 1.05, P.EQUIPE.raimundo, { lado: 'lado', mao: 'regador' }, 'regando')}
      ${pecaEm(D.galinha(0, '#fff8ee'), 575, 806, 1.3)}${pecaEm(D.cachorro(0, true), 430, 806, 1.2)}${[330, 610, 700, 250, 480].map((x, i) => pecaEm(D.flores(i), x, 860 + (i % 2) * 36, 1.4)).join('')}`);
  }

  const TODA = [-60, -60, 1120, 1344];
  const morta = (x, y) => pix(risco('M0 0C-2 -12 2 -18 -4 -28M-2 -14L-13 -20M-1 -9L10 -17', '#5f4120', 4.5), [-20, -34, 40, 40], x, y);
  function tempoRuim() {
    const casas = pecaEm(D.casa(false), 425, 604) + pecaEm(D.celeiro(), 620, 600, 0.9);
    const vazios = (k) => [[500, 690], [380, 735], [620, 735], [500, 782]].map(([x, y]) => pecaEm(D.terra(k, false), x, y, 1.3)).join('');
    const pes = [0, 1, 2, 3, 4, 5].map((i) => morta(385 + i * 48, 716 + (i % 2) * 42)).join('');
    const fase = (corpo) => `<g class="fase">${corpo}</g>`;
    const seca = fase(`${fundo('seca', ['#e8722c', '#ffb35a', '#ffe2a0'], 'outono', 6, { seco: '#f2c078' })}<g class="brilho">${pix(bola(0, 0, 78, '#fff0b8'), [-80, -80, 160, 160], 560, 335)}</g>${casas}${vazios('nova')}${pes}${pix(risco('M330 800L372 822L352 868M372 822L440 836L468 806M440 836L460 890M560 800L600 842L700 850M600 842L580 896', '#7a4a22', 5), [320, 790, 390, 115])}`);
    const cheia = fase(`${fundo('cheia', ['#26384a', '#52697c', '#8da3b0'], 'primavera', 7, { seco: '#8fa3b5' })}${casas}${pix(p('M-60 622C80 604 200 634 340 618S640 604 780 622S980 610 1060 618V1200H-60Z', '#2f7fb4') + p('M-60 640C80 622 200 652 340 636S640 622 780 640S980 628 1060 636V1200H-60Z', '#48a0d2') + risco('M260 680h90M420 720h120M610 670h100M330 790h110M590 800h120M300 850h80M640 740h70', '#c4e8f8', 6), TODA)}
      <g class="sacode">${pecaEm(D.caixote(), 520, 730, 2)}</g><g class="chuvisco" stroke="#dcedf8" stroke-width="4" stroke-linecap="round" opacity=".8">${Array.from({ length: 80 }, (_, i) => `<path d="M${(i * 137) % 1060} ${((i * 263) % 1200) + 40}l-9 42"/>`).join('')}</g>`);
    const gelo = fase(`${fundo('gelo', ['#6f9bb8', '#b9d8e8', '#eef8fb'], 'inverno', 8, { seco: '#e6f2f8' })}${pecaEm(D.arvore('comum', 2, 'inverno'), 300, 610)}${casas}${vazios('escura')}${pes}<g fill="#fff">${Array.from({ length: 90 }, (_, i) => `<circle cx="${(i * 173) % 1000}" cy="${170 + ((i * 307) % 1000)}" r="${3 + (i % 4)}"/>`).join('')}</g>`);
    return quadroCom(fundo('seca', ['#e8722c', '#ffb35a', '#ffe2a0'], 'outono', 6, { seco: '#f2c078' }), seca + cheia + gelo);
  }

  function partida() {
    return quadroCom(fundo('partida', ['#7f7aa8', '#d9a58f', '#ffdcae'], 'outono', 9, { seco: '#e6cfae' }), `<g opacity=".6">${nuvens()}</g>
      ${pix(p('M330 1200C350 1120 380 1070 420 1010C520 880 640 790 720 700C770 650 790 610 760 570H782C830 610 830 660 800 710C750 800 700 880 700 1010L720 1200Z', '#cfa76c') + risco('M330 1200C350 1120 380 1070 420 1010C520 880 640 790 720 700C770 650 790 610 760 570M782 570C830 610 830 660 800 710C750 800 700 880 700 1010L720 1200', '#8f6635', 4), TODA)}
      ${pecaEm(D.arvore('comum', 2, 'outono'), 255, 610, 1.1)}${pecaEm(D.casa(false), 390, 612)}<g class="embora"><g class="sacode">${pix(at(-6, -62, 1, caixa(-14, -26, 30, 26, '#a8713c', 3) + caixa(20, -36, 34, 36, '#c48a45', 3) + bola(4, -34, 12, '#e5457f', 9)) + caminhao('#8b949c'), [-40, -112, 220, 132], 580, 760, 0.8)}</g></g>
      ${pecaEm(D.terra('nova', false), 470, 700, 1.1)}${morta(450, 700)}${morta(490, 704)}${pessoa(400, 780, 1.75, ZEFA, { lado: 'lado' })}${pix(lata(), [-42, -48, 90, 92], 446, 764, 0.42)}`);
  }

  function carta() {
    const predios = [[60, 330, 120], [190, 250, 100], [300, 380, 110], [590, 300, 110], [710, 220, 120], [840, 350, 120]].map(([x, y, w], n) => caixa(x, y, w, 500, n % 2 ? '#26325c' : '#2f3d6e', 4) + Array.from({ length: 18 }, (_, i) => ((i * 7 + n * 5) % 3 ? caixa(x + 14 + (i % 3) * 32, y + 22 + Math.floor(i / 3) * 42, 16, 22, (i + n) % 4 ? '#ffd76a' : '#4a5b95', 2) : '')).join('')).join('');
    const quarto = `<rect x="-60" y="-60" width="1120" height="1120" fill="#5b4a6e"/><rect x="290" y="150" width="420" height="400" rx="10" fill="#1b2449"/><svg x="290" y="150" width="420" height="400" viewBox="40 120 940 640" preserveAspectRatio="xMidYMid slice">${bola(800, 190, 46, '#fff3c4')}${predios}</svg>
      <path d="M290 150H710V550H290ZM500 150V550M290 350H710" fill="none" stroke="#efe5d0" stroke-width="14"/>${p('M270 130C300 260 290 420 262 580H330C372 420 360 240 372 130Z', '#c8503f')}${p('M730 130C700 260 710 420 738 580H670C628 420 640 240 628 130Z', '#c8503f')}
      ${caixa(-60, 660, 1120, 360, '#8c5a31')}${caixa(-60, 646, 1120, 26, '#b97b42')}${bola(480, 690, 250, '#ffe9a8', 70, 'opacity=".25"')}${at(400, 640, 1.9, lata())}
      <g transform="translate(554 660) rotate(-5)">${p('M-86 -72H140V54H-86Z', '#fffaf0')}${p('M-86 -72H140V-66H-86Z', '#e9dcc0')}</g>`;
    return `<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${pix(quarto, [-60, -60, 1120, 1120])}<g transform="translate(554 660) rotate(-5)"><text font-family="'Jersey 15', sans-serif" font-weight="400" font-size="24" fill="#3a1f10"><tspan x="-70" y="-40">Semente lembra</tspan><tspan x="-70" y="-15">do tempo que viveu.</tspan><tspan x="-70" y="10">Venha ensinar estas.</tspan><tspan x="10" y="38" fill="#a81c14">Zefa</tspan></text></g></svg>`;
  }

  function estrada() {
    const matas = [[70, 640, 1.1, 'comum'], [205, 632, 1, 'ipe'], [330, 626, 0.95, 'comum'], [430, 622, 0.9, 'pinheiro'], [545, 626, 0.95, 'ipe'], [655, 630, 1, 'comum'], [790, 634, 1, 'pinheiro'], [910, 640, 1.1, 'ipe']];
    return quadroCom(fundo('estrada', ['#f07f52', '#ffc07f', '#fff0c4'], 'primavera', 10), `<g class="brilho">${pix(bola(0, 0, 74, '#fff8d6'), [-80, -80, 160, 160], 500, 430)}</g>${nuvens()}
      ${matas.map(([x, y, k, t], i) => pecaEm(D.arvore(t, 1 + (i % 3), 'primavera'), x, y, k)).join('')}
      ${pix(p('M-60 694Q240 682 500 692T1060 690V778Q760 790 480 780T-60 784Z', '#d9b377') + risco('M-60 694Q240 682 500 692T1060 690M1060 778Q760 790 480 780T-60 784', '#94703a', 5) + risco('M-60 722Q240 712 500 720T1060 718M1060 754Q760 764 480 756T-60 760', '#c39a5c', 7), TODA)}
      <g class="vai"><g class="sacode">${pix(at(8, -80, 0.7, lata()) + caminhao('#d7372c'), [-40, -118, 220, 138], 425, 752, 1.05)}</g></g>${[330, 560, 690, 440].map((x, i) => pecaEm(D.flores(i), x, 838 + (i % 2) * 30, 1.6)).join('')}${pecaEm(D.moita(1, 'primavera', true), 250, 850, 1.7)}${pecaEm(D.moita(2, 'primavera', true), 760, 856, 1.7)}`);
  }

  function porteira(fazendeiro) {
    return quadroCom(fundo(...VALE), `${nuvens()}${pecaEm(D.arvore('comum', 1, 'primavera'), 270, 630, 1.15)}${pecaEm(D.arvore('ipe', 2, 'primavera'), 735, 630, 1.15)}${pecaEm(D.casa(false), 500, 606, 1.05)}
      ${pix(p('M350 1200L400 1010C440 860 470 740 474 664L520 676C530 760 570 880 600 1010L640 1200Z', '#d9b377') + risco('M350 1200L400 1010C440 860 470 740 474 664M520 676C530 760 570 880 600 1010L640 1200', '#94703a', 4), TODA)}${pecaEm(D.moita(1, 'primavera', true), 300, 740, 1.4)}${pecaEm(D.moita(2, 'primavera', true), 706, 740, 1.4)}
      ${pix(`<g stroke="${D.TINTA}" stroke-width="3">${caixa(380, 530, 18, 176, '#a06a38', 4)}${caixa(602, 530, 18, 176, '#a06a38', 4)}${caixa(356, 506, 288, 42, '#c98a4b', 8)}</g>${risco('M366 518H634M372 538H630', '#a8713c', 2)}`, [350, 498, 304, 214])}
      <text x="500" y="536" text-anchor="middle" font-family="'Jersey 15', sans-serif" font-weight="400" font-size="30" fill="#fff4d6" stroke="${D.TINTA}" stroke-width="5" paint-order="stroke">${escapar(fazendeiro ? fazendeiro.fazenda : 'Farm Valley')}</text>
      ${fazendeiro ? pessoa(440, 746, 1.95, ZEFA, { lado: 'lado' }) + pessoa(562, 746, 1.95, fazendeiro.visual) + pecaEm(D.cachorro(0, true), 640, 744, 1.9) : pessoa(500, 750, 2.3, ZEFA, { mao: 'cesta' })}`);
  }

  const QUADROS = [
    { arte: valeVivo, texto: 'Este vale já foi o mais verde da região. Cada família guardava as próprias sementes.' },
    { arte: tempoRuim, texto: 'Até o ano em que o tempo enlouqueceu: seca, enchente e geada, uma atrás da outra.' },
    { arte: partida, texto: 'As plantações se perderam e as famílias foram embora. Só Dona Zefa ficou, com uma lata de sementes.' },
    { arte: carta, texto: 'Muitos anos depois, a lata chegou à sua casa, com um bilhete dentro.' },
    { arte: estrada, texto: 'Você pegou a estrada no dia seguinte.' },
    { arte: () => porteira(), quem: 'Dona Zefa', texto: 'Que bom que você veio! Minha vista anda fraca. Chega mais perto, deixa eu ver você.' },
  ];

  // ---- música: uma melodia calma, tocada nota por nota ----
  const MELODIA = [392, 494, 587, 494, 440, 523, 659, 523, 392, 494, 587, 784, 659, 587, 494, 440];
  const BAIXO = [196, 220, 196, 220];
  let audio;
  function musica(ligada) {
    if (!ligada()) return () => {};
    let relogio;
    try {
      audio = audio || new AudioContext();
      audio.resume();
      const nota = (freq, quando, dura, forca) => {
        const osc = audio.createOscillator();
        const volume = audio.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        volume.gain.setValueAtTime(0.0001, quando);
        volume.gain.exponentialRampToValueAtTime(forca, quando + 0.02);
        volume.gain.exponentialRampToValueAtTime(0.0001, quando + dura);
        osc.connect(volume).connect(audio.destination);
        osc.start(quando);
        osc.stop(quando + dura + 0.05);
      };
      let i = 0;
      const passo = () => {
        const agora = audio.currentTime + 0.03;
        if (!document.hidden) {
          nota(MELODIA[i % MELODIA.length], agora, 0.9, 0.045);
          if (i % 4 === 0) nota(BAIXO[(i / 4) % BAIXO.length], agora, 1.7, 0.05);
        }
        i += 1;
      };
      passo();
      relogio = setInterval(passo, 440);
    } catch { /* sem áudio, a historinha segue */ }
    return () => clearInterval(relogio);
  }

  // ---- criação ----
  // Cada aba junta as opções de uma parte. foco diz o que o botão mostra: a cabeça, o corpo ou os pés.
  const semChapeu = { chapeu: 'nenhum' };
  const ABAS = [
    { nome: 'Você', grupos: [
      { campo: 'pele', nome: 'Pele', cores: P.PELES }, { campo: 'corpo', nome: 'Corpo', modelos: P.CORPOS, foco: 'corpo' }] },
    { nome: 'Rosto', grupos: [
      { campo: 'formaOlho', nome: 'Olhos', modelos: P.FORMAS_OLHO, sem: semChapeu }, { campo: 'olhos', nome: 'Cor dos olhos', cores: P.OLHOS },
      { campo: 'boca', nome: 'Boca', modelos: P.BOCAS, sem: semChapeu }, { campo: 'barba', nome: 'Barba', modelos: P.BARBAS, sem: semChapeu },
      { campo: 'rosto', nome: 'Marcas', modelos: P.ROSTOS, sem: semChapeu }, { campo: 'oculos', nome: 'Óculos', modelos: P.LENTES, sem: semChapeu }] },
    { nome: 'Cabelo', grupos: [
      { campo: 'corCabelo', nome: 'Cor', cores: P.CABELOS_COR }, { campo: 'cabelo', nome: 'Corte', modelos: P.CABELOS, sem: semChapeu }] },
    { nome: 'Roupa', grupos: [
      { campo: 'roupa', nome: 'Roupa', modelos: P.ROUPAS, foco: 'corpo' }, { campo: 'corRoupa', nome: 'Cor da roupa', cores: P.ROUPAS_COR },
      { campo: 'baixo', nome: 'Parte de baixo', modelos: P.BAIXOS, foco: 'pes', quando: (v) => !['macacao', 'vestido', 'jardineira'].includes(v.roupa) }, { campo: 'corCalca', nome: 'Cor da parte de baixo', cores: P.CALCAS_COR, quando: (v) => v.roupa !== 'vestido' },
      { campo: 'calcado', nome: 'Calçado', modelos: P.CALCADOS, foco: 'pes' }, { campo: 'corBota', nome: 'Cor do calçado', cores: P.BOTAS_COR }] },
    { nome: 'Extras', grupos: [
      { campo: 'chapeu', nome: 'Chapéu', modelos: P.CHAPEUS }, { campo: 'corChapeu', nome: 'Cor do chapéu e dos laços', cores: P.ROUPAS_COR },
      { campo: 'extra', nome: 'Acessório', modelos: P.EXTRAS, foco: 'corpo' }, { campo: 'corExtra', nome: 'Cor do acessório', cores: P.ROUPAS_COR, quando: (v) => v.extra !== 'nenhum' }] },
  ];
  // Recorte do desenho em cada botão: x, y e lado do quadrado, em pixels.
  const RECORTE = { rosto: [24, 28, 48], corpo: [12, 62, 72], pes: [22, 88, 52] };
  const GIRO = [['frente', 1], ['lado', 1], ['costas', 1], ['lado', -1]];

  async function criar(caixaEl, { inicial, aoConfirmar, aoCancelar }) {
    let visual = P.limpar(inicial?.visual);
    let giro = 0;
    const html = await montar(() => `<form class="criador" novalidate>
      <div class="palco"><svg viewBox="150 380 700 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${fundo(...VALE)}${nuvem(300, 440, 0.7)}${nuvem(720, 420, 0.6)}${pecaEm(D.casa(false), 300, 640, 0.9)}${pecaEm(D.arvore('ipe', 2, 'primavera'), 700, 660, 1.1)}${pecaEm(D.arvore('comum', 1, 'primavera'), 800, 672, 1.2)}${pecaEm(D.arvore('comum', 3, 'primavera'), 185, 676, 1.2)}${pix(bola(0, 0, 92, '#d9b377', 20, 'stroke="#94703a" stroke-width="4"'), [-96, -24, 192, 48], 500, 762)}</svg><div class="modelo-vivo"></div>
        <button type="button" class="botao claro sorte">Sortear</button>
        <button type="button" class="menu girar esq" aria-label="Girar para a esquerda">${root.Arte.icon('seta')}</button><button type="button" class="menu girar dir" aria-label="Girar para a direita">${root.Arte.icon('seta')}</button></div>
      <div class="partes" role="tablist" aria-label="Partes do personagem">${ABAS.map((aba, i) => `<button type="button" role="tab" id="parte-${i}" aria-controls="painel-${i}">${aba.nome}</button>`).join('')}</div>
      <div class="opcoes-criador">${ABAS.map((aba, i) => `<div role="tabpanel" id="painel-${i}" aria-labelledby="parte-${i}">${i ? '' : `<h2 tabindex="-1">Quem vai cuidar da fazenda?</h2>
        <div class="nomes"><label>Seu nome<input name="nome" maxlength="16" autocomplete="off" value="${escapar(inicial?.nome || '')}" aria-describedby="erro-nome"><span id="erro-nome" role="alert"></span></label>
        <label>Nome da fazenda<input name="fazenda" maxlength="18" autocomplete="off" placeholder="Boa Esperança" value="${escapar(inicial?.fazenda || '')}"></label></div>`}
        ${aba.grupos.map((g) => `<fieldset class="grupo" data-campo="${g.campo}"><legend>${g.nome}</legend><div>${g.cores
    ? g.cores.map((cor, n) => `<button type="button" class="tinta" data-v="${n}" style="background:${cor}" aria-label="${g.nome} ${n + 1}"></button>`).join('')
    : Object.entries(g.modelos).map(([v, nome]) => `<button type="button" class="modelo casa" data-v="${v}"><i></i><span>${nome}</span></button>`).join('')}</div></fieldset>`).join('')}</div>`).join('')}
      </div>
      <div class="pronto-criador">${aoCancelar ? '<button type="button" class="botao claro cancelar">Cancelar</button>' : ''}<button class="botao">${aoCancelar ? 'Salvar' : 'Pronto'}</button></div></form>`);
    caixaEl.innerHTML = html;
    const $ = (s) => caixaEl.querySelector(s);

    let aberta = 0;
    let pedido = 0;
    function abrirAba(i, foco) {
      aberta = i;
      ABAS.forEach((_, n) => { const b = $(`#parte-${n}`); b.setAttribute('aria-selected', String(n === i)); b.tabIndex = n === i ? 0 : -1; $(`#painel-${n}`).hidden = n !== i; });
      if (foco) $(`#parte-${i}`).focus();
      $('.opcoes-criador').scrollTop = 0;
      desenhar();
    }
    function desenhar() {
      const este = ++pedido;
      const [lado, vira] = GIRO[giro];
      const boneco = $('.modelo-vivo');
      const tela = P.desenhar(visual, { lado });
      tela.className = 'px respira';
      boneco.replaceChildren(tela);
      boneco.style.transform = vira < 0 ? 'scaleX(-1)' : '';
      const fazer = [];
      for (const g of ABAS[aberta].grupos) {
        const linha = $(`[data-campo=${g.campo}]`);
        linha.hidden = !!g.quando && !g.quando(visual);
        for (const b of linha.querySelectorAll('button')) {
          const v = g.cores ? +b.dataset.v : b.dataset.v;
          b.setAttribute('aria-pressed', String(visual[g.campo] === v));
          if (g.modelos && !linha.hidden) fazer.push([b.querySelector('i'), { ...visual, ...g.sem, [g.campo]: v }, g.foco || 'rosto']);
        }
      }
      // Os botões são pintados aos poucos, para a tela responder na hora.
      const seguir = () => {
        const limite = performance.now() + 9;
        while (este === pedido && fazer.length && performance.now() < limite) {
          const [i, v, foco] = fazer.shift(); const marca = JSON.stringify(v);
          if (i.dataset.feito === marca) continue;
          i.dataset.feito = marca;
          const [x, y, q] = RECORTE[foco]; const c = D.novaTela(q, q); c.className = 'px';
          c.getContext('2d').drawImage(P.desenhar(v), -x, -y); i.replaceChildren(c);
        }
        if (este === pedido && fazer.length) requestAnimationFrame(seguir);
      };
      seguir();
    }
    $('.partes').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) abrirAba(+b.id.slice(6)); });
    $('.partes').addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); abrirAba((aberta + d + ABAS.length) % ABAS.length, true); } });
    caixaEl.querySelector('.opcoes-criador').addEventListener('click', (e) => {
      const b = e.target.closest('[data-v]');
      if (!b) return;
      const { campo } = b.closest('fieldset').dataset;
      visual = P.limpar({ ...visual, [campo]: typeof P.PADRAO[campo] === 'number' ? +b.dataset.v : b.dataset.v });
      desenhar();
    });
    $('.sorte').addEventListener('click', () => { visual = P.sortear(); desenhar(); });
    $('.esq').addEventListener('click', () => { giro = (giro + 3) % 4; desenhar(); });
    $('.dir').addEventListener('click', () => { giro = (giro + 1) % 4; desenhar(); });
    $('.cancelar')?.addEventListener('click', aoCancelar);
    const campoNome = $('[name=nome]');
    campoNome.addEventListener('input', () => { campoNome.classList.remove('erro'); $('#erro-nome').textContent = ''; });
    $('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const nome = campoNome.value.trim();
      if (!nome) {
        abrirAba(0);
        campoNome.classList.add('erro');
        $('#erro-nome').textContent = 'Escreva um nome para continuar.';
        campoNome.focus();
        return;
      }
      aoConfirmar({ nome, fazenda: $('[name=fazenda]').value.trim() || 'Boa Esperança', visual });
    });
    abrirAba(0);
    $('h2').focus({ preventScroll: true });
  }

  // so: 'criar' abre só a criação; 'historia' só conta a historinha; sem ele, tudo em ordem.
  function abrir({ inicial, som, so, aoPronto }) {
    const el = caixaDeDialogo();
    let parar = () => {};
    let relogio;
    const fechar = () => { clearTimeout(relogio); parar(); el.close(); el.innerHTML = ''; };
    el.oncancel = (e) => { e.preventDefault(); if (so) fechar(); };

    let vez = 0;
    async function mostrar({ arte, quem, texto }, botao, seguir, pular) {
      clearTimeout(relogio);
      const esta = ++vez;
      const desenho = await montar(arte);
      if (esta !== vez) return;
      el.innerHTML = `<div class="quadro">${desenho}</div>${pular ? '<button type="button" class="botao claro pular">Pular</button>' : ''}
        <div class="narracao placa" aria-live="polite"><p><span>${quem ? `<small>${quem}</small>` : ''}${escapar(texto)}</span></p><button type="button" class="botao">${botao}</button></div>`;
      el.querySelector('.pular')?.addEventListener('click', pular);
      const continuar = el.querySelector('.narracao button');
      continuar.addEventListener('click', seguir);
      continuar.focus({ preventScroll: true });
    }

    function final(fazendeiro) {
      aoPronto(fazendeiro);
      mostrar({ arte: () => porteira(fazendeiro), quem: 'Dona Zefa', texto: `Então é você, ${fazendeiro.nome}! A fazenda ${fazendeiro.fazenda} é sua. O tempo aqui ninguém manda, mas as sementes aprendem com ele.` }, 'Começar', fechar);
    }

    function criacao() {
      clearTimeout(relogio);
      vez += 1;
      criar(el, {
        inicial,
        aoCancelar: so && fechar,
        aoConfirmar(fazendeiro) {
          if (!so) return final(fazendeiro);
          aoPronto(fazendeiro);
          return fechar();
        },
      });
    }

    const fimDaHistoria = () => (so ? fechar() : criacao());
    function contar(i) {
      const ultimo = i === QUADROS.length - 1;
      const seguir = () => (ultimo ? fimDaHistoria() : contar(i + 1));
      mostrar(QUADROS[i], ultimo && so ? 'Fechar' : 'Continuar', seguir, fimDaHistoria);
      // Anda sozinha, menos no último quadro, que espera a resposta, e para quem pediu menos movimento.
      if (!ultimo && !calmo.matches) relogio = setTimeout(seguir, TEMPO_DO_QUADRO);
    }

    function comecar() {
      parar = musica(som);
      contar(0);
    }
    if (so === 'criar') criacao();
    else if (so) comecar();
    else montar(valeVivo).then((vale) => {
      el.innerHTML = `<div class="quadro">${vale.replace('0 170 1000', '0 115 1000')}</div><div class="titulo"><strong>Farm<br>Valley</strong><button type="button" class="botao">Jogar</button></div>`;
      el.querySelector('.titulo button').addEventListener('click', comecar);
      el.querySelector('.titulo button').focus({ preventScroll: true });
    });
    if (!el.open) el.showModal();
  }

  root.Abertura = { abrir };
})(globalThis);
