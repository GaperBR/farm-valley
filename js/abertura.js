// Tela de título, historinha e criação do fazendeiro.
(function (root) {
  'use strict';

  const C = root.Cenario;
  const P = root.Personagem;
  const { p, risco, bola, caixa } = C;
  const caixaDeDialogo = () => document.getElementById('abertura');
  const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');

  const ZEFA = { pele: 4, cabelo: 'coque', corCabelo: 6, olhos: 0, rosto: 'oculos', chapeu: 'nenhum', roupa: 'vestido', corRoupa: 5 };
  const TEMPO_DO_QUADRO = 9000;

  // ---- peças dos quadros (1000 x 1000; o miolo aparece em qualquer tela) ----
  const at = (x, y, k, corpo) => `<g transform="translate(${x} ${y}) scale(${k})">${corpo}</g>`;
  const pessoa = (x, y, k, visual, opcoes = {}, cls = 'respira') => `<g transform="translate(${x} ${y}) scale(${opcoes.vira ? -k : k} ${k})"><g class="${cls}">
    <svg x="-30" y="-80" width="60" height="84" viewBox="0 0 60 84" overflow="visible">${P.desenhar(visual, opcoes)}</svg></g></g>`;
  const degrade = (id, cores) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${cores.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const nuvem = (x, y, k, o = 0.9) => at(x, y, k, `<g opacity="${o}">${bola(0, 0, 60, '#fff', 22)}${bola(-26, -14, 30, '#fff', 24)}${bola(14, -22, 38, '#fff', 30)}</g>`);
  const nuvens = `<g class="nuvens">${nuvem(180, 170, 1.2)}${nuvem(560, 110, 0.9)}${nuvem(820, 230, 1.3)}${nuvem(1080, 150, 1)}</g>`;
  const morros = (a, b, c) => p('M-60 520C80 400 210 400 340 480C450 380 620 370 740 470C860 390 980 400 1080 500V1010H-60Z', a) + p('M-60 580C120 490 260 520 420 560C600 480 760 510 1080 590V1010H-60Z', b) + p('M-60 660C200 610 520 640 1080 640V1010H-60Z', c);
  const fileiras = (x, y, n, planta, k = 0.5) => Array.from({ length: n }, (_, i) => at(x + i * 46, y, k, planta)).join('');
  const terra = (x, y, w, h, cor = '#7c3a24') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="${cor}"/>` + Array.from({ length: Math.floor(h / 13) }, (_, i) => risco(`M${x + 12} ${y + 9 + i * 13}H${x + w - 12}`, '#5b2516', 3)).join('');
  const planta = (id) => `<svg x="-50" y="-92" width="100" height="100" viewBox="0 0 100 100" overflow="visible">${root.Arte.plant(id)}</svg>`;

  const lata = (k = 1) => `<g transform="scale(${k})">${bola(4, 30, 40, '#10240d', 9, 'opacity=".3"')}${p('M-32 -30V26C-32 38 32 38 32 26V-30Z', '#d7372c')}${p('M-32 -12V12C-32 22 32 22 32 12V-12C32 -2 -32 -2 -32 -12Z', '#fff3d6')}${bola(0, -30, 32, '#f0c14f', 10)}${bola(0, -31, 26, '#8c5a31', 7)}
    ${[[-14, -33], [-4, -30], [7, -34], [15, -30], [0, -35]].map(([x, y], i) => bola(x, y, 5, ['#ffc928', '#6b3d1c', '#e8c057', '#3f8a38', '#ff9b45'][i], 3.6)).join('')}${risco('M0 14V3M0 6C-8 6 -10 0 -10 -3C-3 -3 0 1 0 6C0 1 3 -3 10 -3C10 0 8 6 0 6', '#3f8a38', 3)}</g>`;

  const caminhao = (cor = '#2c8fce') => `<g class="sacode">${bola(70, 4, 104, '#10240d', 9, 'opacity=".25"')}${p('M-30 -62H70V-12H-30Z', '#b97b42')}${risco('M-30 -46H70M-30 -29H70', '#8c5a31', 3)}${p('M70 -84H112C122 -84 128 -66 132 -52L160 -46C166 -44 168 -38 168 -30V-12H70Z', cor)}${p('M80 -76H110C116 -76 120 -64 122 -52H80Z', '#cdeefb')}${caixa(-36, -14, 208, 9, '#4b4a4a', 4)}${bola(164, -30, 6, '#ffe169', 7)}</g>
    ${[4, 130].map((x) => bola(x, -6, 20, '#2a1a12') + bola(x, -6, 9, '#cfc6b8')).join('')}`;

  const VALE_CEU = [[0, '#5fb7e6'], [0.55, '#cfeefa']];
  const cenario = (ceu, a, b, c, extra) => `<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>${degrade('ceu', ceu)}</defs><rect x="-60" y="-60" width="1120" height="1120" fill="url(#ceu)"/>${extra.ceu || ''}${morros(a, b, c)}${extra.chao}</svg>`;

  function valeVivo() {
    const rnd = C.sorteio(5);
    return cenario(VALE_CEU, '#5b9a58', '#6fae4a', '#7fb644', {
      ceu: `${bola(690, 180, 62, '#ffe169')}${nuvens}`,
      chao: `${at(300, 560, 0.8, C.arvore(rnd))}${at(705, 552, 0.8, C.arvore(rnd, 'ipe'))}${at(385, 600, 0.95, C.casa())}${at(600, 596, 0.95, C.celeiro())}${at(790, 610, 0.9, C.casa())}${at(200, 610, 0.9, C.casa())}${at(480, 575, 0.8, C.arvore(rnd, 'araucaria'))}
        ${terra(290, 640, 200, 66)}${fileiras(322, 700, 4, planta('milho'))}${terra(520, 640, 200, 66)}${fileiras(552, 700, 4, planta('tomate'))}${terra(40, 650, 210, 66)}${fileiras(75, 710, 4, planta('abobora'))}${terra(750, 650, 210, 66)}${fileiras(785, 710, 4, planta('cafe'))}
        ${pessoa(505, 712, 0.95, P.EQUIPE.tiao, { lado: 'lado', mao: 'enxada' }, 'mexendo')}${pessoa(420, 762, 1.05, P.EQUIPE.jurema, { caixa: true }, 'carregando')}${pessoa(590, 768, 1.05, ZEFA, { mao: 'cesta' })}${pessoa(270, 740, 1, P.EQUIPE.raimundo, { lado: 'lado', mao: 'regador' }, 'regando')}${pessoa(735, 752, 1, P.EQUIPE.iara, { mao: 'cesta' })}
        ${at(330, 800, 1.2, C.moita())}${at(690, 815, 1.2, C.moita())}`,
    });
  }

  const morta = (x, y) => at(x, y, 1, risco('M0 0C-2 -12 2 -18 -4 -28M-2 -14L-13 -20M-1 -9L10 -17', '#7a5a33', 4));
  function tempoRuim() {
    const base = (corpo) => `<g class="fase">${corpo}</g>`;
    const cena = (id, ceu, a, b, c, resto) => `<defs>${degrade(id, ceu)}</defs><rect x="-60" y="-60" width="1120" height="1120" fill="url(#${id})"/>${morros(a, b, c)}${at(430, 600, 1, C.casa())}${at(620, 604, 0.9, C.celeiro())}${resto}`;
    const pes = [0, 1, 2, 3, 4, 5].map((i) => morta(350 + i * 58, 690 + (i % 2) * 34)).join('');
    const seca = base(cena('c1', [[0, '#e8722c'], [0.6, '#ffd98a']], '#c98a4e', '#d59a55', '#dba968', `${bola(560, 190, 92, '#fff0b8', 92, 'class="brilho"')}${risco('M300 680L350 720L330 780M350 720L430 735L470 690M430 735L450 800M560 690L600 740L700 750M600 740L580 800', '#9a5f2e', 6)}${pes}`));
    const cheia = base(cena('c2', [[0, '#2f4256'], [0.6, '#6d8597']], '#4a6b58', '#4f7752', '#5a8553', `${p('M-60 600C80 585 200 615 340 600S640 585 780 602S980 590 1060 600V1010H-60Z', '#3b7aa6', 'opacity=".93"')}${risco('M260 660h90M420 700h120M610 650h100M330 770h110M590 780h120', '#a9d3ea', 6)}${at(520, 690, 1, `<g class="sacode">${p('M-34 -8H34L26 12H-26Z', '#a8713c')}${bola(0, -14, 12, '#ff9b45', 9)}</g>`)}
      <g class="chuvisco" stroke="#cfe6f5" stroke-width="4" stroke-linecap="round" opacity=".8">${Array.from({ length: 70 }, (_, i) => `<path d="M${(i * 137) % 1060} ${(i * 263) % 1000 - 60}l-9 42"/>`).join('')}</g>`));
    const gelo = base(cena('c3', [[0, '#7da3bd'], [0.6, '#dfeef5']], '#a9c4cc', '#c7dbe0', '#e4eff1', `${pes}<g fill="#fff">${Array.from({ length: 80 }, (_, i) => `<circle cx="${(i * 173) % 1000}" cy="${(i * 307) % 1000}" r="${3 + (i % 4)}"/>`).join('')}</g>`));
    return `<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect x="-60" y="-60" width="1120" height="1120" fill="#c98a4e"/>${seca}${cheia}${gelo}</svg>`;
  }

  function partida() {
    return cenario([[0, '#8f86a8'], [0.55, '#f0c9a4']], '#8a8468', '#9a8f62', '#a99a62', {
      ceu: `<g opacity=".6">${nuvens}</g>`,
      chao: `${p('M470 1010C560 860 700 760 760 660C790 610 770 580 740 560H765C810 580 830 620 800 670C760 760 740 860 760 1010Z', '#c9a873')}${at(330, 600, 1, C.casa())}<g class="embora">${at(560, 730, 0.95, caminhao('#8b949c') + at(-6, -62, 1, caixa(-14, -26, 30, 26, '#a8713c', 3) + caixa(20, -36, 34, 36, '#c48a45', 3) + bola(4, -34, 12, '#e5457f', 9)))}</g>
        ${at(255, 740, 1.3, C.cerca(110))}${pessoa(432, 772, 1.75, ZEFA, { lado: 'lado' })}${at(458, 742, 0.42, lata())}${[0, 1, 2].map((i) => morta(520 + i * 40, 810 + (i % 2) * 14)).join('')}`,
    });
  }

  function carta() {
    const predios = [[60, 330, 120], [190, 250, 100], [300, 380, 110], [590, 300, 110], [710, 220, 120], [840, 350, 120]].map(([x, y, w], n) => caixa(x, y, w, 500, n % 2 ? '#26325c' : '#2f3d6e', 4) + Array.from({ length: 18 }, (_, i) => ((i * 7 + n * 5) % 3 ? caixa(x + 14 + (i % 3) * 32, y + 22 + Math.floor(i / 3) * 42, 16, 22, (i + n) % 4 ? '#ffd76a' : '#4a5b95', 2) : '')).join('')).join('');
    return `<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect x="-60" y="-60" width="1120" height="1120" fill="#5b4a6e"/><rect x="290" y="150" width="420" height="400" rx="10" fill="#1b2449"/><svg x="290" y="150" width="420" height="400" viewBox="40 120 940 640" preserveAspectRatio="xMidYMid slice">${bola(800, 190, 46, '#fff3c4')}${predios}</svg>
      <path d="M290 150H710V550H290ZM500 150V550M290 350H710" fill="none" stroke="#efe5d0" stroke-width="14"/>${p('M270 130C300 260 290 420 262 580H330C372 420 360 240 372 130Z', '#c8503f')}${p('M730 130C700 260 710 420 738 580H670C628 420 640 240 628 130Z', '#c8503f')}
      ${caixa(-60, 660, 1120, 360, '#8c5a31')}${caixa(-60, 646, 1120, 26, '#b97b42')}${bola(480, 690, 250, '#ffe9a8', 70, 'opacity=".25" class="brilho"')}${at(400, 640, 1.9, lata())}
      <g transform="translate(560 660) rotate(-5)">${p('M-86 -72H92V54H-86Z', '#fffaf0')}${p('M-86 -72H92V-66H-86Z', '#e9dcc0')}<text font-family="Grandstander, sans-serif" font-weight="600" font-size="19" fill="#3a1f10"><tspan x="-70" y="-40">Semente lembra</tspan><tspan x="-70" y="-15">do tempo que viveu.</tspan><tspan x="-70" y="10">Venha ensinar estas.</tspan><tspan x="10" y="38" fill="#a81c14">Zefa</tspan></text></g></svg>`;
  }

  function estrada() {
    const rnd = C.sorteio(9);
    return cenario([[0, '#f08a5a'], [0.35, '#ffc58a'], [0.6, '#ffeec2']], '#7a8f5c', '#7ea24c', '#7fb644', {
      ceu: `${bola(500, 440, 80, '#fff6cf', 80, 'class="brilho"')}${nuvens}`,
      chao: `${[[90, 640, 1.1], [240, 625, 0.9], [330, 630, 0.8, 'ipe'], [640, 628, 0.9, 'araucaria'], [760, 632, 1, 'ipe'], [900, 640, 1.2]].map(([x, y, k, t]) => at(x, y, k, C.arvore(rnd, t))).join('')}${caixa(-60, 690, 1120, 84, '#d9b878')}${risco('M-60 692H1060M-60 772H1060', '#b98d4e', 6)}<g class="vai">${at(430, 746, 1.15, caminhao('#d7372c') + at(0, -62, 0.7, lata()))}</g>${at(-20, 830, 1.5, C.cerca(700))}${at(380, 850, 1.4, C.moita())}${at(660, 860, 1.4, C.moita())}`,
    });
  }

  function porteira(visual) {
    const rnd = C.sorteio(12);
    return cenario(VALE_CEU, '#5b9a58', '#6fae4a', '#7fb644', {
      ceu: nuvens,
      chao: `${at(240, 610, 1.1, C.arvore(rnd))}${at(760, 610, 1.1, C.arvore(rnd, 'ipe'))}${at(500, 596, 1, C.casa())}${p('M440 1010C450 820 470 700 478 602H522C530 700 550 820 560 1010Z', '#dcb878')}${at(-40, 690, 1.5, C.cerca(290))}${at(605, 690, 1.5, C.cerca(290))}
        ${caixa(384, 560, 16, 140, '#7a4a2a', 3)}${caixa(600, 560, 16, 140, '#7a4a2a', 3)}${caixa(360, 540, 280, 34, '#b97b42', 6)}<text x="500" y="564" text-anchor="middle" font-family="Grandstander, sans-serif" font-weight="800" font-size="24" fill="#3a1f10">${escapar(visual ? visual.fazenda : 'Farm Valley')}</text>
        ${visual ? pessoa(432, 806, 2.1, ZEFA, { lado: 'lado' }) + pessoa(566, 806, 2.1, visual.visual, {}) : pessoa(500, 812, 2.4, ZEFA, { mao: 'cesta' })}`,
    });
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
  const GRUPOS = [
    { campo: 'pele', nome: 'Pele', cores: P.PELES },
    { campo: 'cabelo', nome: 'Cabelo', modelos: P.CABELOS, sem: { chapeu: 'nenhum' } },
    { campo: 'corCabelo', nome: 'Cor do cabelo', cores: P.CABELOS_COR },
    { campo: 'olhos', nome: 'Cor dos olhos', cores: P.OLHOS },
    { campo: 'rosto', nome: 'Rosto', modelos: P.ROSTOS },
    { campo: 'chapeu', nome: 'Chapéu', modelos: P.CHAPEUS },
    { campo: 'roupa', nome: 'Roupa', modelos: P.ROUPAS, inteiro: true },
    { campo: 'corRoupa', nome: 'Cor da roupa', cores: P.ROUPAS_COR },
  ];
  const GIRO = [['frente', 1], ['lado', 1], ['costas', 1], ['lado', -1]];
  const seta = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  function criar(caixaEl, { inicial, aoConfirmar, aoCancelar }) {
    let visual = P.limpar(inicial?.visual);
    let giro = 0;
    const rnd = C.sorteio(4);
    caixaEl.innerHTML = `<form class="criador" novalidate>
      <div class="palco"><svg viewBox="0 0 600 330" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><rect width="600" height="330" fill="#a9dcf4"/>${nuvem(120, 70, 0.7)}${nuvem(480, 50, 0.6)}${p('M0 215C120 160 220 190 320 205S520 170 600 210V330H0Z', '#6fae4a')}${p('M0 245C180 222 400 226 600 244V330H0Z', '#7fb644')}${at(75, 262, 0.95, C.arvore(rnd, 'ipe'))}${at(520, 260, 0.95, C.arvore(rnd))}${bola(300, 304, 84, '#dcb878', 17)}</svg><div class="modelo-vivo" style="display:contents"></div>
        <button type="button" class="sorte">Sortear</button>
        <button type="button" class="girar esq" aria-label="Girar para a esquerda">${seta('M15 5L8 12L15 19')}</button><button type="button" class="girar dir" aria-label="Girar para a direita">${seta('M9 5L16 12L9 19')}</button></div>
      <div class="opcoes-criador"><h2 tabindex="-1">Quem vai cuidar da fazenda?</h2>
        <div class="nomes"><label>Seu nome<input name="nome" maxlength="16" autocomplete="off" value="${escapar(inicial?.nome || '')}" aria-describedby="erro-nome"><span id="erro-nome" role="alert"></span></label>
        <label>Nome da fazenda<input name="fazenda" maxlength="18" autocomplete="off" placeholder="Boa Esperança" value="${escapar(inicial?.fazenda || '')}"></label></div>
        ${GRUPOS.map((g) => `<fieldset class="grupo" data-campo="${g.campo}"><legend>${g.nome}</legend><div>${g.cores
    ? g.cores.map((cor, i) => `<button type="button" class="tinta" data-v="${i}" style="background:${cor}" aria-label="${g.nome} ${i + 1}"></button>`).join('')
    : Object.entries(g.modelos).map(([v, nome]) => `<button type="button" class="modelo" data-v="${v}"><i></i><span>${nome}</span></button>`).join('')}</div></fieldset>`).join('')}
      </div>
      <div class="pronto-criador">${aoCancelar ? '<button type="button" class="botao claro cancelar">Cancelar</button>' : ''}<button class="botao">${aoCancelar ? 'Salvar' : 'Pronto'}</button></div></form>`;
    const $ = (s) => caixaEl.querySelector(s);

    function desenhar() {
      const [lado, vira] = GIRO[giro];
      $('.modelo-vivo').innerHTML = P.desenhar(visual, { lado });
      const boneco = $('.modelo-vivo svg');
      boneco.classList.add('respira');
      boneco.style.transform = vira < 0 ? 'scaleX(-1)' : '';
      for (const g of GRUPOS) {
        for (const b of caixaEl.querySelectorAll(`[data-campo=${g.campo}] button`)) {
          const v = g.cores ? +b.dataset.v : b.dataset.v;
          b.setAttribute('aria-pressed', String(visual[g.campo] === v));
          if (g.modelos) b.querySelector('i').innerHTML = P.desenhar({ ...visual, ...g.sem, [g.campo]: v }, { busto: !g.inteiro });
        }
      }
    }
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
        campoNome.classList.add('erro');
        $('#erro-nome').textContent = 'Escreva um nome para continuar.';
        campoNome.focus();
        return;
      }
      aoConfirmar({ nome, fazenda: $('[name=fazenda]').value.trim() || 'Boa Esperança', visual });
    });
    desenhar();
    $('h2').focus({ preventScroll: true });
  }

  // so: 'criar' abre só a criação; 'historia' só conta a historinha; sem ele, tudo em ordem.
  function abrir({ inicial, som, so, aoPronto }) {
    const el = caixaDeDialogo();
    let parar = () => {};
    let relogio;
    const fechar = () => { clearTimeout(relogio); parar(); el.close(); el.innerHTML = ''; };
    el.oncancel = (e) => { e.preventDefault(); if (so) fechar(); };

    function mostrar({ arte, quem, texto }, botao, seguir, pular) {
      clearTimeout(relogio);
      el.innerHTML = `<div class="quadro">${arte()}</div>${pular ? '<button type="button" class="pular">Pular</button>' : ''}
        <div class="narracao" aria-live="polite"><p><span>${quem ? `<small>${quem}</small>` : ''}${escapar(texto)}</span></p><button type="button" class="botao">${botao}</button></div>`;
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
    else {
      el.innerHTML = `<div class="quadro">${valeVivo()}</div><div class="titulo"><strong>Farm<br>Valley</strong><button type="button" class="botao">Jogar</button></div>`;
      el.querySelector('.titulo button').addEventListener('click', comecar);
    }
    if (!el.open) el.showModal();
  }

  root.Abertura = { abrir };
})(globalThis);
