// Desenha as pessoas do jogo em pixel art, direto na grade de pixels.
// Tudo é medido em unidades: a pessoa tem 92 de altura, os pés ficam em (0, 0) e y cresce para baixo.
// n é a nitidez: 1 pixel por unidade nos retratos e 0,5 na fazenda. As mesmas formas servem para os dois.
(function (root) {
  'use strict';

  // ---- opções da tela de criação ----
  const PELES = ['#ffe0c8', '#f7c8a0', '#e8ae7e', '#dfa06f', '#c98a58', '#b0703f', '#985a35', '#7a4629', '#5f3520', '#472618'];
  const CABELOS_COR = ['#2a2030', '#4a2c22', '#7d4522', '#b9702f', '#eab54a', '#c8431f', '#b9b4c4', '#e0559a', '#2f9a94', '#f6e2a8', '#4a64d0', '#8a50c8', '#58a848', '#f2f0f6'];
  const OLHOS = ['#4a2c22', '#8a5222', '#2f8a4a', '#2b78c8', '#7a7f92', '#7a4ac0', '#c8851a', '#1f9a9a'];
  const ROUPAS_COR = ['#d8382f', '#f0862a', '#f2c230', '#3f9e4b', '#2a86cc', '#6a4bb8', '#e2588f', '#f2ebe0', '#2f3a5c', '#1f9a94', '#8c5a34', '#7e8498', '#9ccc48', '#b02a5a'];
  const CALCAS_COR = ['#3f6eb0', '#2f4a80', '#7a5232', '#c8a468', '#4a4a5c', '#3f7a4a', '#a03a3a', '#e8dcc4', '#6a4a8c', '#2a2a38'];
  const BOTAS_COR = ['#7a4626', '#4a2c22', '#d8a042', '#c8372c', '#2f8a5a', '#3468b0', '#f0e8dc', '#34303f'];

  const CABELOS = {
    curto: 'Curto', espetado: 'Espetado', topete: 'Topete', repartido: 'Repartido', raspado: 'Raspado', moicano: 'Moicano', calvo: 'Calvo',
    cacheado: 'Cacheado', black: 'Black', dreads: 'Dreads', chanel: 'Chanel', medio: 'Médio', ondulado: 'Ondulado', longo: 'Longo',
    trancas: 'Tranças', maria: 'Chiquinhas', rabo: 'Rabo', coque: 'Coque', coques: 'Dois coques',
  };
  const FORMAS_OLHO = { redondo: 'Redondo', cilios: 'Cílios', puxado: 'Puxado', calmo: 'Calmo', feliz: 'Feliz' };
  const BOCAS = { sorriso: 'Sorriso', risada: 'Risada', serena: 'Serena', batom: 'Batom' };
  const ROSTOS = { liso: 'Nenhuma', sardas: 'Sardas', pinta: 'Pinta', corado: 'Corado', curativo: 'Curativo' };
  const BARBAS = { nenhuma: 'Sem barba', bigode: 'Bigode', cavanhaque: 'Cavanhaque', curta: 'Curta', barba: 'Cheia' };
  const LENTES = { nenhum: 'Sem óculos', redondo: 'Redondo', quadrado: 'Quadrado', escuro: 'Escuro' };
  const CHAPEUS = { nenhum: 'Sem chapéu', palha: 'Palha', sol: 'De sol', couro: 'Couro', bone: 'Boné', gorro: 'Gorro', boina: 'Boina', lenco: 'Lenço', laco: 'Laço', flor: 'Flor', coroa: 'Coroa' };
  const ROUPAS = { macacao: 'Macacão', xadrez: 'Xadrez', camiseta: 'Camiseta', listrada: 'Listrada', regata: 'Regata', moletom: 'Moletom', jaqueta: 'Jaqueta', colete: 'Colete', poncho: 'Poncho', vestido: 'Vestido', jardineira: 'Jardineira' };
  const BAIXOS = { calca: 'Calça', bermuda: 'Bermuda', saia: 'Saia' };
  const CALCADOS = { bota: 'Bota', galocha: 'Galocha', tenis: 'Tênis' };
  const EXTRAS = { nenhum: 'Nada', cachecol: 'Cachecol', lenco: 'Lenço', colar: 'Colar', suspensorio: 'Alças', mochila: 'Mochila' };
  const CORPOS = { fino: 'Fino', medio: 'Médio', largo: 'Largo' };

  const PADRAO = {
    pele: 2, corpo: 'medio', cabelo: 'curto', corCabelo: 1, olhos: 0, formaOlho: 'redondo', boca: 'sorriso', rosto: 'liso', barba: 'nenhuma', oculos: 'nenhum',
    chapeu: 'palha', corChapeu: 0, roupa: 'macacao', corRoupa: 0, baixo: 'calca', corCalca: 0, calcado: 'bota', corBota: 0, extra: 'nenhum', corExtra: 0,
  };

  // Os ajudantes de Regras.TEAM.
  const EQUIPE = {
    cida: { pele: 7, cabelo: 'black', corCabelo: 0, formaOlho: 'cilios', boca: 'risada', chapeu: 'lenco', corChapeu: 2, roupa: 'vestido', corRoupa: 1, corBota: 1, extra: 'colar', corExtra: 2, corpo: 'largo' },
    tiao: { pele: 4, cabelo: 'curto', olhos: 1, barba: 'bigode', chapeu: 'palha', corChapeu: 0, roupa: 'xadrez', corRoupa: 0, corCalca: 1 },
    jurema: { pele: 6, cabelo: 'trancas', corCabelo: 0, formaOlho: 'cilios', chapeu: 'flor', corChapeu: 6, roupa: 'jardineira', corRoupa: 6, corCalca: 0, calcado: 'galocha', corBota: 3 },
    bento: { pele: 0, cabelo: 'curto', corCabelo: 5, olhos: 3, barba: 'barba', chapeu: 'bone', corChapeu: 4, roupa: 'macacao', corRoupa: 7, corCalca: 1, corpo: 'largo' },
    zeca: { pele: 2, cabelo: 'cacheado', corCabelo: 1, olhos: 2, boca: 'risada', rosto: 'sardas', chapeu: 'nenhum', roupa: 'listrada', corRoupa: 2, baixo: 'bermuda', corCalca: 3, calcado: 'tenis', corBota: 3, corpo: 'fino' },
    nair: { pele: 1, cabelo: 'coque', corCabelo: 6, olhos: 2, boca: 'serena', oculos: 'redondo', chapeu: 'nenhum', roupa: 'vestido', corRoupa: 5, extra: 'cachecol', corExtra: 6 },
    raimundo: { pele: 8, cabelo: 'raspado', corCabelo: 6, formaOlho: 'calmo', barba: 'curta', chapeu: 'couro', corChapeu: 10, roupa: 'colete', corRoupa: 10, corCalca: 4, corBota: 1 },
    iara: { pele: 4, cabelo: 'longo', corCabelo: 0, formaOlho: 'puxado', chapeu: 'coroa', corChapeu: 6, roupa: 'regata', corRoupa: 3, baixo: 'saia', corCalca: 6, corBota: 2, extra: 'colar', corExtra: 9 },
  };

  // Quem faz os pedidos do dia.
  const VIZINHOS = {
    zefa: { pele: 6, cabelo: 'coque', corCabelo: 6, olhos: 1, rosto: 'liso', oculos: 'redondo', chapeu: 'nenhum', corChapeu: 5, roupa: 'vestido', corRoupa: 5, corBota: 1, extra: 'cachecol', corExtra: 2, corpo: 'medio' },
    osvaldo: { pele: 1, cabelo: 'calvo', corCabelo: 6, olhos: 3, barba: 'bigode', chapeu: 'boina', corChapeu: 7, roupa: 'camiseta', corRoupa: 7, extra: 'lenco', corExtra: 0, corpo: 'largo' },
    lucia: { pele: 5, cabelo: 'cacheado', corCabelo: 1, formaOlho: 'cilios', boca: 'risada', chapeu: 'lenco', corChapeu: 9, roupa: 'camiseta', corRoupa: 9 },
    damiao: { pele: 8, cabelo: 'raspado', corCabelo: 0, barba: 'curta', chapeu: 'nenhum', roupa: 'jaqueta', corRoupa: 3, extra: 'lenco', corExtra: 7 },
    marli: { pele: 3, cabelo: 'rabo', corCabelo: 5, olhos: 2, formaOlho: 'cilios', rosto: 'sardas', chapeu: 'sol', corChapeu: 6, roupa: 'regata', corRoupa: 12 },
    ivo: { pele: 6, cabelo: 'topete', corCabelo: 1, boca: 'risada', chapeu: 'couro', corChapeu: 10, roupa: 'xadrez', corRoupa: 4, extra: 'lenco', corExtra: 1 },
  };

  const CAMPOS = {
    pele: PELES.length, corpo: CORPOS, cabelo: CABELOS, corCabelo: CABELOS_COR.length, olhos: OLHOS.length, formaOlho: FORMAS_OLHO, boca: BOCAS, rosto: ROSTOS, barba: BARBAS, oculos: LENTES,
    chapeu: CHAPEUS, corChapeu: ROUPAS_COR.length, roupa: ROUPAS, corRoupa: ROUPAS_COR.length, baixo: BAIXOS, corCalca: CALCAS_COR.length, calcado: CALCADOS, corBota: BOTAS_COR.length, extra: EXTRAS, corExtra: ROUPAS_COR.length,
  };

  // Aceita só valores conhecidos; o resto volta ao padrão.
  function limpar(a) {
    let de = a || {};
    // Saves antigos guardavam óculos e barba dentro de "rosto" e tinham sete tons de pele.
    if (de.pele !== undefined && de.corpo === undefined && de.barba === undefined && de.oculos === undefined && !Object.values(EQUIPE).includes(de)) {
      de = { ...de, pele: [0, 1, 3, 4, 6, 7, 9][de.pele] ?? de.pele, corChapeu: de.corRoupa };
      if (de.rosto === 'oculos') Object.assign(de, { oculos: 'redondo', rosto: 'liso' });
      if (de.rosto === 'bigode' || de.rosto === 'barba') Object.assign(de, { barba: de.rosto, rosto: 'liso' });
    }
    const limpo = {};
    for (const [campo, aceita] of Object.entries(CAMPOS)) {
      const v = de[campo];
      const vale = typeof aceita === 'number' ? Number.isInteger(v) && v >= 0 && v < aceita : typeof v === 'string' && Object.hasOwn(aceita, v);
      limpo[campo] = vale ? v : PADRAO[campo];
    }
    return limpo;
  }

  function sortear(sorte = Math.random) {
    const um = (aceita) => (typeof aceita === 'number' ? Math.floor(sorte() * aceita) : Object.keys(aceita)[Math.floor(sorte() * Object.keys(aceita).length)]);
    const a = Object.fromEntries(Object.entries(CAMPOS).map(([campo, aceita]) => [campo, um(aceita)]));
    // detalhes que cansam quando aparecem em toda pessoa sorteada
    if (sorte() < 0.6) a.barba = 'nenhuma';
    if (sorte() < 0.6) a.oculos = 'nenhum';
    if (sorte() < 0.5) a.rosto = 'liso';
    if (sorte() < 0.4) a.extra = 'nenhum';
    return a;
  }

  // ---- cores ----
  const partes = (cor) => [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16));
  const mistura = (a, b, k) => { const B = partes(b); return `#${partes(a).map((x, i) => Math.round(x + (B[i] - x) * k).toString(16).padStart(2, '0')).join('')}`; };
  // Tons de uma cor: 0 é a dobra funda, 2 é a cor, 4 é o brilho, 5 é o contorno.
  // A sombra puxa para o roxo e a luz para o amarelo, como na pixel art pintada à mão.
  const rampas = new Map();
  function rampa(cor) {
    if (!rampas.has(cor)) {
      const [r, , b] = partes(cor); const luz = b > r + 24 ? '#a4e2ff' : '#ffe89a'; const macio = CABELOS_COR.includes(cor) ? 0.6 : 1; // cabelo brilha menos que pano
      rampas.set(cor, [mistura(cor, '#2a0f3c', 0.52), mistura(cor, '#4a1850', 0.27), cor, mistura(cor, luz, 0.32 * macio), mistura(cor, '#fffbe6', 0.6 * macio), mistura(cor, '#2b1433', 0.84)]);
    }
    return rampas.get(cor);
  }

  // ---- formas: cada uma responde se o ponto está dentro ----
  // caixa: [x0, y0, x1, y1] em volta da forma, para não testar a grade inteira.
  const com = (f, ...caixa) => { f.caixa = caixa; return f; };
  const eli = (cx, cy, rx, ry = rx) => com((x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, cx - rx, cy - ry, cx + rx, cy + ry);
  const ret = (x0, y0, x1, y1) => com((x, y) => x >= x0 && x < x1 && y >= y0 && y < y1, x0, y0, x1, y1);
  const une = (...f) => com((x, y) => f.some((g) => g(x, y)), ...[0, 1, 2, 3].map((i) => Math[i < 2 ? 'min' : 'max'](...f.map((g) => g.caixa[i]))));
  const menos = (a, b) => com((x, y) => a(x, y) && !b(x, y), ...a.caixa);
  const ambos = (a, b) => com((x, y) => a(x, y) && b(x, y), ...a.caixa);
  function pol(...pts) {
    const xs = pts.map((q) => q[0]); const ys = pts.map((q) => q[1]);
    return com((x, y) => {
      let dentro = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i]; const [xj, yj] = pts[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
      }
      return dentro;
    }, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
  }
  // Membro: segmento com grossura que muda da ponta a até a ponta b.
  function haste([ax, ay], [bx, by], ra, rb = ra) {
    const dx = bx - ax; const dy = by - ay; const q = dx * dx + dy * dy || 1; const r = Math.max(ra, rb);
    return com((x, y) => { const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / q)); return Math.hypot(x - ax - dx * t, y - ay - dy * t) <= ra + (rb - ra) * t; }, Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.max(ax, bx) + r, Math.max(ay, by) + r);
  }
  // Largura que muda com a altura: lista de [y, meia largura].
  const perfilDe = (lista, k = 1) => (y) => {
    if (y <= lista[0][0]) return lista[0][1] * k;
    for (let i = 1; i < lista.length; i++) if (y <= lista[i][0]) { const [y0, a] = lista[i - 1]; const [y1, b] = lista[i]; return (a + ((b - a) * (y - y0)) / (y1 - y0)) * k; }
    return lista[lista.length - 1][1] * k;
  };
  const coluna = (lista, k = 1, cx = 0) => { const meia = perfilDe(lista, k); const topo = lista[0][0]; const fim = lista[lista.length - 1][0]; const m = Math.max(...lista.map((q) => q[1])) * k; return com((x, y) => y >= topo && y < fim && Math.abs(x - cx) <= meia(y), cx - m, topo, cx + m, fim); };
  const zigue = (x, passo, alto) => (Math.abs((((x / passo) % 1) + 1) % 1 - 0.5) * 2) * alto;
  const resto = (x, n) => ((x % n) + n) % n;

  // ---- grade ----
  const LARGO = 96; const TOPO = -132; const ALTO = 144;
  function novaGrade(n) {
    const w = LARGO * n; const h = ALTO * n;
    const cores = new Array(w * h).fill(null); // rampa de cada pixel
    const tons = new Int8Array(w * h);
    let vista = null; // muda as coordenadas: serve para inclinar o corpo
    const lugar = (x, y) => Math.floor((y - TOPO) * n) * w + Math.floor((x + LARGO / 2) * n);

    // Pinta uma forma por cima do que já existe, com luz vinda do alto à esquerda.
    // luz(x, y, u, v) devolve o tom; pano(x, y) troca a cor em cada ponto (estampas).
    function camada(forma, cor, { luz, pano, linha = true, sombra = 0, borda = true } = {}) {
      const r = rampa(cor);
      const dentro = new Uint8Array(w * h);
      let x0 = w; let x1 = -1; let y0 = h; let y1 = -1;
      const pontos = [];
      const [cx0, cy0, cx1, cy1] = (!vista && forma.caixa) || [-LARGO / 2, TOPO, LARGO / 2, TOPO + ALTO];
      const deX = Math.max(0, Math.floor((cx0 + LARGO / 2) * n) - 1); const ateX = Math.min(w, Math.ceil((cx1 + LARGO / 2) * n) + 1);
      const deY = Math.max(0, Math.floor((cy0 - TOPO) * n) - 1); const ateY = Math.min(h, Math.ceil((cy1 - TOPO) * n) + 1);
      for (let py = deY; py < ateY; py++) for (let px = deX; px < ateX; px++) {
        let x = (px + 0.5) / n - LARGO / 2; let y = (py + 0.5) / n + TOPO;
        if (vista) [x, y] = vista(x, y);
        if (!forma(x, y)) continue;
        const i = py * w + px; dentro[i] = 1; pontos.push([i, px, py, x, y]);
        if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
      }
      // sombra que a peça faz no que está embaixo dela
      const cai = Math.round(sombra * n);
      if (cai) for (const [i] of pontos) for (let s = 1; s <= cai; s++) { const j = i + s * w; if (j < cores.length && !dentro[j] && cores[j] && !cores[j].firme) { if (tons[j] > 1) tons[j] = 1; } }
      for (const [i, px, py, x, y] of pontos) {
        const u = (px - x0) / Math.max(1, x1 - x0); const v = (py - y0) / Math.max(1, y1 - y0);
        const s = u * 0.62 + v * 0.38;
        let t = luz ? luz(x, y, u, v) : s < 0.2 ? 3 : s < 0.68 ? 2 : 1;
        if (borda && !luz?.puro) {
          if (!dentro[i + 1] || !dentro[i + w]) t = Math.min(t, 1);
          else if ((!dentro[i - 1] || !dentro[i - w]) && t === 2) t = 3;
        }
        cores[i] = pano ? rampa(pano(x, y) || cor) : r; tons[i] = Math.max(0, Math.min(4, t));
      }
      // linha fina entre esta peça e o que está atrás
      if (linha) for (const [i] of pontos) for (const j of [i - 1, i + 1, i - w, i + w]) if (!dentro[j] && cores[j]) tons[j] = 0;
    }
    // Um retângulo de pixels de uma cor só, para olhos, botões e costuras.
    function ponto(x, y, cor, lw = 1, lh = 1) {
      const um = 1 / n;
      for (let b = 0; b < lh; b += um) for (let a = 0; a < lw; a += um) {
        let X = x + a + um / 2; let Y = y + b + um / 2;
        if (vista) { const [vx, vy] = grade.volta(X, Y); X = vx; Y = vy; }
        const i = lugar(X, Y);
        if (cores[i]) { cores[i] = Object.assign([cor, cor, cor, cor, cor, rampa(cor)[5]], { firme: true }); tons[i] = 2; }
      }
    }
    // Muda só o tom do que já está pintado.
    function vinco(x, y, d, lw = 1, lh = 1) { const um = 1 / n; for (let b = 0; b < lh; b += um) for (let a = 0; a < lw; a += um) { const i = lugar(x + a + um / 2, y + b + um / 2); if (cores[i] && !cores[i].firme) tons[i] = Math.max(0, Math.min(4, tons[i] + d)); } }
    function inclinar(graus) {
      if (!graus) { vista = null; return; }
      const a = (graus * Math.PI) / 180; const s = Math.sin(a); const c = Math.cos(a); const py = -36;
      vista = (x, y) => [x * c + (y - py) * s, py - x * s + (y - py) * c];
      grade.volta = (x, y) => [x * c - (y - py) * s, py + x * s + (y - py) * c];
    }
    function pronta() {
      const tela = document.createElement('canvas'); tela.width = w; tela.height = h;
      const c = tela.getContext('2d'); const img = c.createImageData(w, h);
      for (let i = 0; i < cores.length; i++) {
        let cor = cores[i] && cores[i][tons[i]];
        if (!cor) { const col = i % w; const vizinho = [i + w, i - w, col < w - 1 ? i + 1 : -1, col ? i - 1 : -1].find((j) => cores[j]); if (vizinho === undefined) continue; cor = cores[vizinho][5]; }
        const [r, g, b] = partes(cor); img.data.set([r, g, b, 255], i * 4);
      }
      c.putImageData(img, 0, 0);
      return tela;
    }
    const grade = { n, fino: n >= 1, camada, ponto, vinco, inclinar, pronta };
    return grade;
  }

  // ---- cabeça ----
  const ROSTO = [[-89, 7], [-87.5, 9.6], [-84, 12], [-78, 12.8], [-72, 12.4], [-68, 11], [-65, 8.4], [-63, 5.6], [-61.6, 3]];
  const cabecaFrente = coluna(ROSTO);
  const cabecaLado = une(ambos(eli(-0.5, -76, 13, 13.4), (x, y) => y < -70), pol([-9, -72], [11.8, -78], [12.2, -73.6], [14.4, -71], [12, -69.4], [12, -66.8], [10.6, -64], [7, -61.8], [1, -62], [-6, -66]));

  function luzPele(x, y, u, v) { return u * 0.7 + v * 0.3 < 0.16 ? 3 : u * 0.75 + v * 0.45 > 0.86 ? 1 : 2; }

  function olhosFrente(g, a, pele) {
    const iris = OLHOS[a.olhos]; const escuro = mistura(iris, '#1a0a20', 0.62); const traco = '#24121c'; const branco = '#fff8f0'; const claro = mistura(iris, '#ffffff', 0.35);
    const sobr = rampa(CABELOS_COR[a.corCabelo]); const sobrancelha = a.corCabelo === 13 || a.corCabelo === 9 ? sobr[1] : sobr[0];
    if (!g.fino) {
      for (const x of [-8, 4]) {
        if (a.formaOlho === 'feliz') { g.ponto(x, -76, traco, 4, 2); continue; }
        g.ponto(x, -78, traco, 4, 2); g.ponto(x, -76, traco, 4, a.formaOlho === 'puxado' ? 2 : 4);
        if (a.formaOlho !== 'calmo') g.ponto(x < 0 ? x : x + 2, -76, branco, 2, 2);
        g.ponto(x < 0 ? x + 2 : x, -74, a.formaOlho === 'puxado' ? pele[2] : iris, 2, 2);
        if (a.formaOlho === 'cilios') g.ponto(x < 0 ? x - 2 : x + 4, -78, traco, 2, 2);
      }
      return;
    }
    for (const lado of [-1, 1]) {
      const px = (x, y, cor, w = 1, h = 1) => g.ponto(lado < 0 ? -x - w : x, y, cor, w, h); // x cresce para fora do rosto
      px(3, -82.0, sobrancelha, 5); px(6, -83, sobrancelha, 2); px(8, -82, sobrancelha, 1);
      if (a.formaOlho === 'feliz') { px(4, -77, traco, 3); px(3, -76, traco); px(7, -76, traco); px(2, -75, traco); px(8, -75, traco); continue; }
      const alto = a.formaOlho === 'puxado' ? 4 : 6;
      const y0 = -78 + (6 - alto);
      px(2, y0, mistura(branco, pele[1], 0.45), 1, alto); px(7, y0, branco, 1, alto);
      px(3, y0, escuro, 4, alto); px(3, y0 + alto - 3, iris, 4, 2); px(4, y0 + alto - 2, claro, 2, 1); px(4, y0 + 1, '#150a18', 2, alto - 2);
      px(lado < 0 ? 5 : 3, y0 + 1, '#ffffff', 1, a.formaOlho === 'puxado' ? 1 : 2); // brilho sempre do mesmo lado
      px(2, y0 - 1, traco, 6); px(8, y0, traco, 1, 2);
      px(3, y0 + alto, pele[1], 4);
      if (a.formaOlho === 'cilios') { px(8, y0 - 1, traco, 2); px(9, y0 - 2, traco); px(8, y0 + 2, traco); px(2, y0 - 2, traco, 0); px(3, y0 - 2, mistura(iris, pele[2], 0.45), 5); }
      if (a.formaOlho === 'puxado') { px(8, y0 - 1, traco, 2); px(9, y0 - 2, traco); }
      if (a.formaOlho === 'calmo') { px(2, y0, pele[1], 6, 2); px(2, y0 + 2, traco, 6); }
    }
  }

  function rostoFrente(g, a, pele) {
    const boca = mistura(pele[2], '#8a1f30', 0.68); const rubor = mistura(pele[2], '#ff5a5a', a.rosto === 'corado' ? 0.55 : 0.26);
    olhosFrente(g, a, pele);
    if (!g.fino) {
      g.ponto(-10, -72, rubor, 2, 2); g.ponto(8, -72, rubor, 2, 2);
      if (a.rosto === 'curativo') g.ponto(6, -70, '#f6e0b8', 4, 2);
      if (a.boca === 'risada') { g.ponto(-4, -68, boca, 8, 2); g.ponto(-2, -68, '#fff8f0', 4, 2); } else g.ponto(-2, -68, a.boca === 'batom' ? '#d8304a' : boca, 4, 2);
      return;
    }
    // nariz
    g.ponto(-1, -72, pele[3], 1, 2); g.ponto(1, -72, pele[1], 1, 2); g.ponto(-1, -70, pele[1], 3);
    g.ponto(-11, -71, rubor, 4, 2); g.ponto(7, -71, rubor, 4, 2);
    if (a.rosto === 'sardas') for (const [x, y] of [[-9, -72], [-7, -70], [-5, -72], [4, -72], [6, -70], [8, -72]]) g.ponto(x, y, pele[0]);
    if (a.rosto === 'pinta') g.ponto(5, -67, '#3a1a20');
    if (a.rosto === 'curativo') { g.ponto(5, -72, '#f6e0b8', 7, 3); g.ponto(7, -72, '#d8b080', 3, 3); g.ponto(8, -71, '#a8805a'); }
    if (a.boca === 'risada') { g.ponto(-4, -68, boca, 8); g.ponto(-4, -67, '#fffaf2', 8); g.ponto(-3, -66, mistura(boca, '#30081a', 0.5), 6); g.ponto(-2, -65, '#e8606a', 4); g.ponto(-5, -69, boca); g.ponto(4, -69, boca); } else if (a.boca === 'serena') g.ponto(-2, -67, boca, 4);
    else if (a.boca === 'batom') { g.ponto(-3, -67, '#c8243f', 6); g.ponto(-2, -68, '#e8485c', 2); g.ponto(1, -68, '#e8485c'); g.ponto(-2, -66, '#f0707c', 4); g.ponto(-4, -68, '#c8243f'); g.ponto(3, -68, '#c8243f'); } else { g.ponto(-3, -67, boca, 6); g.ponto(-4, -68, boca); g.ponto(3, -68, boca); g.ponto(-1, -65, pele[1], 3); }
  }

  function rostoLado(g, a, pele) {
    const iris = OLHOS[a.olhos]; const traco = '#24121c'; const boca = mistura(pele[2], '#8a1f30', 0.68); const rubor = mistura(pele[2], '#ff5a5a', a.rosto === 'corado' ? 0.55 : 0.26);
    const sobr = rampa(CABELOS_COR[a.corCabelo])[0];
    if (!g.fino) {
      if (a.formaOlho === 'feliz') g.ponto(4, -76, traco, 4, 2); else { g.ponto(6, -78, traco, 2, 6); g.ponto(4, -76, '#fff8f0', 2, 2); g.ponto(4, -78, traco, 2, 2); if (a.formaOlho !== 'puxado') g.ponto(6, -74, iris, 2, 2); }
      g.ponto(2, -72, rubor, 2, 2); g.ponto(8, -68, a.boca === 'batom' ? '#d8304a' : boca, 4, 2);
      return;
    }
    g.ponto(4, -83, sobr, 6); g.ponto(3, -82, sobr, 2);
    if (a.formaOlho === 'feliz') { g.ponto(5, -77, traco, 3); g.ponto(4, -76, traco); g.ponto(8, -76, traco); } else {
      const alto = a.formaOlho === 'puxado' ? 4 : 6; const y0 = -72 - alto;
      g.ponto(4, y0, '#fff8f0', 5, alto); g.ponto(6, y0, mistura(iris, '#1a0a20', 0.62), 3, alto); g.ponto(6, y0 + alto - 3, iris, 3, 2); g.ponto(7, y0 + 1, '#150a18', 2, alto - 2); g.ponto(6, y0 + 1, '#ffffff', 1, 2);
      g.ponto(3, y0 - 1, traco, 6); g.ponto(3, y0, traco); if (a.formaOlho === 'cilios') { g.ponto(2, y0 - 1, traco, 2); g.ponto(1, y0 - 2, traco); }
      if (a.formaOlho === 'calmo') { g.ponto(4, y0, pele[1], 5, 2); g.ponto(4, y0 + 2, traco, 5); }
    }
    g.ponto(1, -71, rubor, 4, 2); g.ponto(12, -70, pele[1], 2);
    if (a.rosto === 'sardas') for (const [x, y] of [[2, -72], [4, -70], [6, -71]]) g.ponto(x, y, pele[0]);
    if (a.rosto === 'pinta') g.ponto(5, -67, '#3a1a20');
    if (a.rosto === 'curativo') { g.ponto(1, -72, '#f6e0b8', 6, 3); g.ponto(3, -72, '#d8b080', 2, 3); }
    if (a.boca === 'risada') { g.ponto(7, -67, boca, 5, 2); g.ponto(8, -67, '#fffaf2', 4); } else { const cor = a.boca === 'batom' ? '#d8304a' : boca; g.ponto(8, -67, cor, 4); if (a.boca !== 'serena') g.ponto(7, -68, cor); if (a.boca === 'batom') g.ponto(9, -66, '#f0707c', 3); }
  }

  function barba(g, a, lado, pele) {
    if (a.barba === 'nenhuma' || lado === 'costas') return;
    const cor = CABELOS_COR[a.corCabelo]; const pelos = (x, y, u, v) => (resto(Math.floor(x) + Math.floor(y) * 2, 5) === 0 ? 1 : v < 0.3 ? 3 : 2);
    const perfil = lado === 'lado';
    const bigode = perfil ? une(eli(10, -69, 3.4, 1.8), eli(7.6, -68, 2, 1.6)) : une(eli(-3.4, -69, 4, 1.9), eli(3.4, -69, 4, 1.9));
    if (a.barba === 'barba' || a.barba === 'curta') {
      const cheia = a.barba === 'barba';
      const queixo = perfil ? (cheia ? pol([-5, -78], [-1, -76], [1, -70], [7, -70], [13, -70], [13.4, -62], [9, -56], [2, -56], [-4, -64]) : pol([-5, -78], [-2, -76], [0, -68], [6, -66], [12.6, -66], [11.6, -62.6], [7, -60.6], [0, -61], [-5, -66]))
        : menos(coluna(cheia ? [[-77, 13.4], [-70, 13.4], [-64, 11.6], [-58, 7.6], [-55, 3]] : [[-77, 13], [-70, 12.8], [-65, 9.6], [-61, 4]]), cheia ? une(ret(-10, -90, 10, -70), eli(0, -71, 9.6, 3.4)) : une(ret(-11, -90, 11, -70), eli(0, -70.6, 9, 5)));
      g.camada(queixo, cheia ? cor : mistura(cor, pele[1], 0.42), { luz: pelos, sombra: cheia ? 2 : 0, linha: cheia });
      if (cheia) g.camada(bigode, cor, { luz: (x, y, u, v) => (v < 0.5 ? 3 : 2) });
      if (!perfil) { g.ponto(-2, -67, '#a8404a', 4, g.fino ? 1 : 2); if (a.boca === 'risada' && g.fino) g.ponto(-2, -67, '#fffaf2', 4); } else g.ponto(8, -67, '#a8404a', 4, g.fino ? 1 : 2);
    } else {
      g.camada(bigode, cor, { luz: (x, y, u, v) => (v < 0.5 ? 3 : 2) });
      if (a.barba === 'cavanhaque') g.camada(perfil ? eli(9.4, -62.6, 3, 2.8) : eli(0, -62.4, 3.6, 3), cor, { luz: pelos });
    }
  }

  function oculos(g, a, lado) {
    if (a.oculos === 'nenhum' || lado === 'costas') return;
    const aro = a.oculos === 'redondo' ? '#5a3a1c' : '#241a2c'; const escuro = a.oculos === 'escuro';
    const f = g.fino ? 1 : 2;
    const lente = (x0, x1) => {
      const y0 = -79; const y1 = -70; const canto = a.oculos === 'redondo' ? f : 0;
      if (escuro) g.ponto(x0 + 1, y0 + 1, '#2a2438', x1 - x0 - 1, y1 - y0 - 2);
      if (escuro && g.fino) { g.ponto(x0 + 2, y0 + 1, '#7a6a9c', 2, 2); g.ponto(x0 + 4, y0 + 3, '#4a3f66', 2); }
      if (!escuro && g.fino) g.ponto(x0 + 2, y1 - 3, '#ffffff', 1, 1);
      g.ponto(x0 + canto, y0, aro, x1 - x0 - canto * 2 + (g.fino ? 1 : 0), f); if (g.fino || escuro) g.ponto(x0 + canto, y1 - f + (g.fino ? 1 : 0), aro, x1 - x0 - canto * 2 + (g.fino ? 1 : 0), f);
      g.ponto(x0, y0 + canto, aro, f, y1 - y0 - canto * 2 + (g.fino ? 1 : 0)); g.ponto(x1 - (g.fino ? 0 : f), y0 + canto, aro, f, y1 - y0 - canto * 2 + (g.fino ? 1 : 0));
    };
    if (lado === 'lado') { lente(g.fino ? 3 : 4, g.fino ? 11 : 10); g.ponto(-3, -76, aro, 7, f); return; }
    if (g.fino) { lente(-10, -2); lente(1, 9); g.ponto(-1, -76, aro, 2); g.ponto(-13, -76, aro, 3); g.ponto(10, -76, aro, 3); } else { lente(-10, -2); lente(2, 10); g.ponto(-2, -76, aro, 4, 2); }
  }

  // ---- cabelo ----
  // Mechas: um brilho em arco no alto e fios escuros que descem.
  const mechas = (topo, cx = 0) => (x, y, u) => {
    const X = x - cx; const d = y - (topo + 6 + X * X * 0.035 + (resto(Math.floor(x / 2), 2) ? 1.6 : 0));
    if (Math.abs(d) < 1.3 && X < 8) return 4;
    if (Math.abs(d) < 2.8 && X < 9) return 3;
    if (resto(Math.floor(x + X * y * 0.012), 6) === 0) return 1;
    return u > 0.8 ? 1 : 2;
  };
  const cachoLuz = (cx, cy) => (x, y) => (Math.hypot(x - cx + 1.2, y - cy + 1.4) < 1.5 ? 4 : x - cx + (y - cy) > 2.4 ? 1 : x - cx + (y - cy) < -1.4 ? 3 : 2);
  // hl: linha da testa. fim: até onde desce na frente da orelha. nuca: até onde desce atrás. larg: meia largura atrás.
  const CORTES = {
    curto: { hl: (x) => -84 + zigue(x + 2, 7, 4) + (x > 5 ? -1.5 : 0), fim: -75, nuca: -66 },
    espetado: { hl: (x) => -85 + zigue(x, 6, 4.5), fim: -76, nuca: -66 },
    topete: { hl: (x) => -84.5 - x * 0.06, fim: -74, nuca: -67 },
    repartido: { hl: (x) => (x < -5 ? -84 + (x + 5) * -0.9 : -86 + (x + 5) * 0.62), fim: -74, nuca: -66 },
    raspado: { hl: (x) => -84.5 + Math.abs(x) * 0.1, fim: -77, nuca: -68, rente: true },
    moicano: { hl: (x) => -84.5 + Math.abs(x) * 0.1, fim: -77, nuca: -68, rente: true },
    calvo: { hl: () => -200, fim: -72, nuca: -66, calvo: true },
    cacheado: { hl: (x) => -84 + Math.abs(Math.sin(x * 0.6)) * 2, fim: -74, nuca: -66 },
    black: { hl: (x) => -84 + x * x * 0.03, fim: -72, nuca: -64 },
    dreads: { hl: (x) => -85 + zigue(x, 5, 2), fim: -74, nuca: -64 },
    chanel: { hl: (x) => -80.5 + zigue(x, 4, 1.4), fim: -63, nuca: -60, larg: 15 },
    medio: { hl: (x) => (x < 3 ? -86 + (3 - x) * 0.55 : -86 + (x - 3) * 0.9), fim: -57, nuca: -53, larg: 15 },
    ondulado: { hl: (x) => (x < -3 ? -86 + (-3 - x) * 0.9 : -86 + (x + 3) * 0.6), fim: -48, nuca: -42, larg: 16, onda: 1.8 },
    longo: { hl: (x) => -86 + Math.abs(x) * 0.62, fim: -46, nuca: -36, larg: 14.6 },
    trancas: { hl: (x) => -86 + Math.abs(x) * 0.6, fim: -72, nuca: -66 },
    maria: { hl: (x) => -81.5 + zigue(x, 5, 2.4), fim: -73, nuca: -66 },
    rabo: { hl: (x) => -85.5 + (x + 6) * (x > -6 ? 0.42 : -0.7), fim: -73, nuca: -67 },
    coque: { hl: (x) => -85.5 + Math.abs(x + 3) * 0.34, fim: -74, nuca: -67 },
    coques: { hl: (x) => -82 + zigue(x + 2.5, 5, 2.4), fim: -72, nuca: -66 },
  };
  const COBRE = new Set(['palha', 'sol', 'couro', 'bone', 'gorro', 'boina', 'lenco']); // chapéus que tampam o alto da cabeça

  function trancaDe(g, x, y, cor, laco, n = 5, dir = 0) {
    for (let i = 0; i < n; i++) g.camada(une(eli(x + dir * i - 1, y + i * 5, 3.6 - i * 0.25, 3.2), eli(x + dir * i + 1, y + i * 5 + 1, 3.6 - i * 0.25, 3)), cor, { luz: (px, py) => (px - x - dir * i + (py - y - i * 5) * 0.7 < -1.4 ? 3 : px - x - dir * i > 1.6 ? 1 : 2) });
    g.camada(ret(x + dir * n - 2.6, y + n * 5 - 2, x + dir * n + 2.6, y + n * 5 + 1), laco, {});
    g.camada(pol([x + dir * n - 2, y + n * 5 + 1], [x + dir * n + 2, y + n * 5 + 1], [x + dir * n + 3, y + n * 5 + 6], [x + dir * n - 3, y + n * 5 + 6]), cor, {});
  }

  function cabeloAtras(g, a, lado) {
    const cor = CABELOS_COR[a.corCabelo]; const k = CORTES[a.cabelo]; const laco = ROUPAS_COR[a.corChapeu];
    if (a.cabelo === 'black') g.camada(lado === 'lado' ? eli(-4, -80, 18, 17.5) : eli(0, -80, 20, 18), cor, { luz: crespo(lado === 'lado' ? -4 : 0, -80) });
    if (lado === 'costas') return;
    if (k.larg) {
      const onda = (y) => (k.onda ? Math.sin(y * 0.42) * k.onda : 0);
      g.camada(lado === 'lado' ? (x, y) => y > -84 && y < k.nuca + zigue(x, 5, 3) && x > -14.5 - (y > -66 ? 1 : 0) + onda(y) && x < -1 + (y > -64 ? 1.5 : 0) + onda(y)
        : (x, y) => y > -84 && y < k.nuca - 1 + zigue(x, 5, 3) && Math.abs(x) < k.larg + onda(y), mistura(cor, '#2a0f3c', 0.24), { luz: (x, y, u) => (resto(Math.floor(x), 5) === 0 ? 0 : u < 0.2 ? 2 : 1) });
    }
    if (a.cabelo === 'rabo' && lado === 'frente') g.camada(une(haste([9, -88], [17, -80], 4.6, 5), haste([17, -80], [16, -64], 5, 1.4)), cor, { luz: mechas(-92, 14) });
    if (a.cabelo === 'rabo' && lado === 'lado') g.camada(une(haste([-12, -84], [-20, -78], 4, 5.4), haste([-20, -78], [-19, -58], 5.4, 1.4)), cor, { luz: mechas(-90, -18) });
    if (a.cabelo === 'maria') for (const x of lado === 'lado' ? [-12] : [-16, 16]) g.camada(une(eli(x * 1.05, -74, 5.4, 6), haste([x * 1.08, -72], [x * 1.12, -60], 5, 1.4)), cor, { luz: mechas(-82, x) });
    if (a.cabelo === 'dreads') { const xs = lado === 'lado' ? [-13, -9.5, -6] : [-14, -10.5, 10.5, 14]; xs.forEach((x, i) => g.camada(haste([x, -80], [x * 1.05, -52 - (i % 2) * 3], 2.5, 2), cor, { luz: (px, py) => (resto(Math.floor(py), 4) === 0 ? 0 : px < x ? 3 : 2) })); }
    if ((a.cabelo === 'coque' || a.cabelo === 'coques') && !COBRE.has(a.chapeu)) for (const x of a.cabelo === 'coque' ? [lado === 'lado' ? -7 : 0] : lado === 'lado' ? [-4] : [-10, 10]) {
      g.camada(eli(x, a.cabelo === 'coque' ? -93 : -91, a.cabelo === 'coque' ? 7 : 5.6, a.cabelo === 'coque' ? 6 : 5.4), cor, { luz: (px, py, u, v) => (resto(Math.floor(px - x + (py + 93) * 1.2), 5) === 0 ? 1 : u + v < 0.6 ? 4 : u + v < 0.95 ? 3 : 2) });
      g.camada(ret(x - 4, -88, x + 4, -86), laco, {});
    }
  }
  const crespo = (cx, cy) => (x, y) => {
    const r = resto(Math.floor(x / 2) * 7 + Math.floor(y / 2) * 13 + Math.floor((x * y) / 23), 9); const d = (x - cx) * 0.6 + (y - cy) * 0.8;
    return r === 0 ? (d < 0 ? 4 : 2) : r < 3 ? 1 : d < -8 ? 3 : d > 9 ? 1 : 2;
  };

  function cabeloFrente(g, a, lado, pele) {
    const cor = CABELOS_COR[a.corCabelo]; const k = CORTES[a.cabelo]; const laco = ROUPAS_COR[a.corChapeu];
    const cobre = COBRE.has(a.chapeu); const perfil = lado === 'lado'; const costas = lado === 'costas';
    if (a.cabelo === 'moicano' && !cobre) {
      const crista = perfil ? pol([-13, -78], [-17, -86], [-13, -88], [-12, -97], [-7, -94], [-4, -102], [1, -95], [6, -100], [8, -92], [11, -90], [9, -84], [-4, -88]) : pol([-4, -84], [-5, -95], [-2, -97], [0, -103], [2, -97], [5, -95], [4, costas ? -68 : -84]);
      g.camada(crista, cor, { luz: (x, y) => (resto(Math.floor(x + y * 0.3), 4) === 0 ? 1 : y < -95 ? 4 : 2) });
    }
    const volume = k.rente ? eli(perfil ? -0.8 : 0, -76.4, 13.6, 13.6) : eli(perfil ? -1.2 : 0, -77, perfil ? 14.6 : 14.4, a.cabelo === 'topete' ? 14 : 14.8);
    const onda = (y) => (k.onda && y > -70 ? Math.sin(y * 0.42) * k.onda : 0);
    let forma;
    if (costas) {
      const larg = k.larg || 12.6;
      forma = (x, y) => (k.calvo ? y > -80 && y < k.nuca + zigue(x, 5, 2) && Math.abs(x) < 13.6 : volume(x, y) && y < -70) || (y >= -78 && y < k.nuca + zigue(x, 5, 3) && Math.abs(x) < (y > -70 ? larg : 13.8) + onda(y));
    } else if (perfil) {
      forma = (x, y) => {
        if (k.calvo) return y > -80 && y < -67 && x > -13.6 && x < -4 && volume(x, y);
        const frente = x > -1 && volume(x, y) && y < k.hl(-x * 0.8);
        const atras = x <= -1 && ((volume(x, y) && y < -70) || (y >= -72 && y < Math.min(k.nuca, -66) + zigue(x, 5, 2) && x > -13.4 && x < -5));
        const mecha = k.fim > -64 && x > -5 + onda(y) && x < 2 + onda(y) && y > -84 && y < k.fim + zigue(x, 4, 3); // cai na frente da orelha
        return frente || atras || mecha || (x > -4 && x < 0.5 && y > -84 && y < Math.min(k.fim, -73));
      };
    } else {
      forma = (x, y) => {
        const X = Math.abs(x);
        if (k.calvo) return X > 11.4 && X < 14.2 && y > -80 && y < -71;
        return (volume(x, y) && y < k.hl(x)) || (X > 11 + (y > -66 ? -1 : 0) + onda(y) && X < (k.larg || 14) + onda(y) && y > -84 && y < k.fim + zigue(x, 4, 2));
      };
    }
    if (k.rente) { g.camada(forma, mistura(cor, pele[2], 0.32), { luz: (x, y, u, v) => (resto(Math.floor(x) + Math.floor(y) * 3, 5) === 0 ? 1 : u + v < 0.5 ? 3 : 2), linha: false }); return; }
    g.camada(forma, cor, { luz: a.cabelo === 'black' ? crespo(0, -80) : mechas(-92, perfil ? -2 : 0), sombra: costas ? 0 : 2 });

    if (a.cabelo === 'cacheado') {
      const cachos = costas ? [[-12, -84], [-7, -89], [0, -91], [7, -89], [12, -84], [-13, -76], [-6, -82], [1, -84], [8, -81], [13, -75], [-10, -69], [-3, -75], [4, -74], [10, -68], [-5, -66], [3, -66]]
        : perfil ? [[9, -86], [4, -90], [-3, -91], [-9, -88], [-13, -82], [-14, -75], [-6, -84], [1, -85], [-9, -78], [-11, -69], [-4, -77], [-6, -70]] : [[-14, -76], [-13, -83], [-9, -88], [-3, -91], [4, -91], [10, -88], [13, -83], [14, -76], [-6, -85], [1, -86], [7, -85]];
      for (const [x, y] of cachos) if (!cobre || y > -83) g.camada(eli(x, y, 4, 3.8), cor, { luz: cachoLuz(x, y) });
    }
    if (a.cabelo === 'espetado' && !cobre) for (const [x, dx] of perfil ? [[-11, -7], [-5, -4], [1, -1], [7, 4]] : [[-10, -6], [-4, -2], [3, 2], [9, 6]]) g.camada(pol([x - 4.4, -86], [x + dx, -99 + Math.abs(dx)], [x + 4.4, -86]), cor, { luz: (px, py) => (px < x + dx * 0.4 ? 3 : 1), linha: false });
    if (a.cabelo === 'topete' && !cobre) { g.camada(perfil ? une(eli(5, -91, 9, 5.6), eli(-3, -90, 8, 4)) : une(eli(-1, -91.4, 11, 6), eli(5, -90, 8, 4.4)), cor, { luz: (x, y) => { const d = y + 93 - x * 0.12; return Math.abs(d) < 1.2 ? 4 : resto(Math.floor(y * 1.0 + x * 0.35), 4) === 0 ? 1 : d < 0 ? 3 : 2; } }); }
    if (a.cabelo === 'dreads') for (const x of costas ? [-12, -8, -4, 0, 4, 8, 12] : perfil ? [-8, -4] : [-13, 13]) g.camada(haste([x, -82], [x * 1.04, costas ? -50 - Math.abs(x % 3) : -56], 2.4, 1.9), cor, { luz: (px, py) => (resto(Math.floor(py), 4) === 0 ? 0 : px < x ? 3 : 2) });
    if (a.cabelo === 'trancas') for (const x of perfil ? [-6] : [-12, 12]) trancaDe(g, x, costas || perfil ? -66 : -64, cor, laco);
    if (a.cabelo === 'maria') for (const x of perfil ? [-11] : [-13.4, 13.4]) g.camada(eli(x, -79, 2.4, 2.8), laco, {});
    if (a.cabelo === 'rabo' && costas) { g.camada(une(haste([0, -86], [0, -76], 4.4, 5.6), haste([0, -76], [1, -54], 5.6, 1.6)), cor, { luz: mechas(-90) }); g.camada(eli(0, -86, 5, 2.4), laco, {}); }
    if (a.cabelo === 'rabo' && perfil) g.camada(eli(-12, -84, 2.4, 3.2), laco, {});
    if (a.cabelo === 'coque' && costas && !cobre) g.camada(eli(0, -90, 7, 6), cor, { luz: mechas(-96) });
  }

  // ---- chapéus ----
  function florEm(g, x, y, cor, r = 2.6) {
    const pet = []; for (let i = 0; i < 5; i++) pet.push(eli(x + Math.cos(i * 1.2566 - 1.57) * r, y + Math.sin(i * 1.2566 - 1.57) * r, r * 0.78));
    g.camada(une(...pet), cor, { luz: (px, py) => (px - x + py - y < -1 ? 3 : 2) }); g.camada(eli(x, y, r * 0.55), '#ffd23a', { linha: false, borda: false, luz: () => 3 });
  }
  function chapeu(g, a, lado) {
    const cor = ROUPAS_COR[a.corChapeu]; const perfil = lado === 'lado'; const costas = lado === 'costas'; const cx = perfil ? -1 : 0;
    const trama = (x, y, u, v) => { const t = resto(Math.floor(x / 2) + Math.floor(y / 2), 2) ? 2 : 3; return u > 0.76 || v > 0.86 ? t - 1 : u < 0.3 && v < 0.6 ? Math.min(4, t + 1) : t; };
    switch (a.chapeu) {
      case 'palha': case 'sol': {
        const sol = a.chapeu === 'sol'; const base = sol ? '#f4dfa8' : '#eebc50'; const aba = sol ? 25 : 21;
        g.camada(menos(eli(cx, -84, aba, sol ? 7.4 : 6), costas ? () => false : eli(cx, -79, aba * 0.56, 3.6)), base, { luz: trama, sombra: 3 });
        g.camada(ambos(une(eli(cx, -90, 12.4, 10), ret(cx - 12.4, -90, cx + 12.4, -85)), (x, y) => y < -84.6), base, { luz: trama });
        g.camada((x, y) => y > -89.6 + (x - cx) ** 2 * -0.012 && y < -85 + (x - cx) ** 2 * -0.012 && Math.abs(x - cx) < 12.6, cor, {});
        if (sol) { const x = perfil ? -8 : costas ? 0 : 9; g.camada(une(pol([x, -87], [x - 6, -91], [x - 6, -83]), pol([x, -87], [x + 6, -91], [x + 6, -83])), cor, {}); } else if (g.fino) for (const [x, y] of [[-17, -82], [15, -83], [-8, -97], [6, -98]]) g.vinco(x, y, -1, 3);
        break;
      }
      case 'couro': {
        const base = a.corChapeu === 7 ? '#efe4d0' : mistura(cor, '#6a3a1c', 0.62);
        g.camada(costas || !perfil ? pol([-25, -91], [-21, -86], [-12, -85], [12, -85], [21, -86], [25, -91], [23, -83], [14, -79.6], [0, -79], [-14, -79.6], [-23, -83]) : pol([-23, -88], [-14, -85], [12, -85], [21, -86], [24, -83], [14, -80], [-10, -80], [-22, -83]), base, { sombra: 3 });
        g.camada(pol([cx - 12, -84], [cx - 11, -96], [cx - 7, -100], [cx - 1, -97.6], [cx + 1, -97.6], [cx + 7, -100], [cx + 11, -96], [cx + 12, -84]), base, { luz: (x, y, u, v) => (Math.abs(x - cx) < 1.6 && v < 0.5 ? 1 : u < 0.24 ? 3 : u > 0.72 ? 1 : 2) });
        g.camada(ret(cx - 12, -88, cx + 12, -84.6), mistura(base, '#1a0a18', 0.5), {});
        if (!costas) { const x = perfil ? 4 : 0; g.ponto(x - 1, -88, '#ffd84a', 2, 4); g.ponto(x - 2, -87, '#ffd84a', 4, 2); }
        break;
      }
      case 'bone': {
        g.camada(ambos(eli(cx, -83, 14.8, 13.4), (x, y) => y < (costas ? -76 : -82)), cor, { luz: (x, y, u, v) => (Math.abs(Math.abs(x - cx) - 5) < 0.7 ? 1 : u < 0.3 && v < 0.6 ? 3 : u > 0.76 ? 1 : 2), sombra: 2 });
        if (costas) { g.camada(eli(0, -78, 5, 3), CABELOS_COR[a.corCabelo], {}); g.camada(ret(-5, -78, 5, -76), mistura(cor, '#1a0a18', 0.4), {}); } else if (perfil) g.camada(pol([6, -85], [16, -84], [24, -80], [22, -78.4], [10, -80], [5, -81]), mistura(cor, '#1a0a18', 0.22), { sombra: 2 });
        else { g.camada(menos(eli(0, -81, 15, 5), eli(0, -77.6, 12, 3.6)), mistura(cor, '#1a0a18', 0.22), { luz: (x, y, u, v) => (v < 0.3 ? 3 : 2), sombra: 2 }); g.camada(eli(0, -89, 4.4, 3.8), '#fff4dc', {}); g.ponto(-1, -91, '#3f9e4b', 2, 4); if (g.fino) { g.ponto(-3, -89, '#3f9e4b', 2); g.ponto(1, -90, '#3f9e4b', 2); } }
        g.camada(eli(cx, -96, 1.8, 1.4), cor, {});
        break;
      }
      case 'gorro':
        g.camada(eli(cx, -99, 4.4, 4), '#fff4dc', { luz: (x, y) => (resto(Math.floor(x) + Math.floor(y), 3) === 0 ? 1 : 3) });
        g.camada(ambos(eli(cx, -83, 15, 14.4), (x, y) => y < -82), cor, { luz: (x, y, u) => (resto(Math.floor((x - cx) * (1 + (y + 83) * 0.02)), 4) === 0 ? 1 : u < 0.3 ? 3 : 2) });
        g.camada((x, y) => y > -86 && y < -80 && Math.abs(x - cx) < 15.4, mistura(cor, '#fff4dc', 0.62), { luz: (x) => (resto(Math.floor(x), 3) === 0 ? 1 : 3), sombra: 2 });
        break;
      case 'boina':
        g.camada(ambos(eli(cx + (perfil ? -4 : 3), -88, 17.4, 7.4), () => true), cor, { luz: (x, y, u, v) => (u < 0.35 && v < 0.5 ? 3 : v > 0.7 || u > 0.8 ? 1 : 2), sombra: 2 });
        g.camada(ret(cx - 13, -85, cx + 13, -82), mistura(cor, '#1a0a18', 0.35), { sombra: 1 }); g.camada(ret(cx + 1, -98, cx + 3, -94), cor, {});
        break;
      case 'lenco': {
        const claro = mistura(cor, '#fff8e8', 0.8);
        const bolas = (x, y) => (resto(Math.floor(x / 2) + (resto(Math.floor(y / 4), 2) ? 2 : 0), 4) === 0 && resto(Math.floor(y / 2), 2) === 0 ? claro : cor);
        g.camada(costas ? une(ambos(eli(0, -78, 15, 14.6), (x, y) => y < -76), pol([-14.4, -78], [14.4, -78], [0, -62])) : perfil ? une(ambos(eli(-1, -78, 15, 14.6), (x, y) => y < -84 + (6 - x) * 0.55), pol([-13, -78], [-7, -74], [-17, -66], [-20, -72])) : ambos(eli(0, -78, 15, 14.8), (x, y) => y < -85 + x * x * 0.045), cor, { pano: bolas, sombra: 2 });
        break;
      }
      case 'laco': { const x = perfil ? -4 : costas ? -9 : 9; g.camada(une(pol([x, -89], [x - 9, -95], [x - 8, -84]), pol([x, -89], [x + 9, -95], [x + 8, -84])), cor, { luz: (px, py, u, v) => (Math.abs(px - x) < 4 ? 1 : v < 0.4 ? 3 : 2) }); g.camada(eli(x, -89.4, 2.4, 2.8), cor, {}); break; }
      case 'flor': florEm(g, perfil ? -3 : costas ? -10 : 10, -84, cor, 3.6); break;
      case 'coroa': {
        const cores = [cor, '#fff4dc', '#ffd23a', cor, '#fff4dc'];
        g.camada((x, y) => Math.abs(y + 85.4 + (x - cx) ** 2 * 0.016 * (costas ? -1 : 1)) < 1.8 && Math.abs(x - cx) < 14.4, '#4a9a3c', { luz: (x) => (resto(Math.floor(x / 2), 2) ? 3 : 1) });
        [-12, -6, 0, 6, 12].forEach((x, i) => florEm(g, cx + x, -86 - x * x * 0.012, cores[i], i % 2 ? 2 : 2.6));
        break;
      }
      default:
    }
  }

  // ---- roupa ----
  const TECIDO = {
    xadrez: (cor) => { const e = mistura(cor, '#1e0c24', 0.42); const m = mistura(cor, '#1e0c24', 0.2); const l = mistura(cor, '#fff4dc', 0.6); return (x, y) => { const a = resto(Math.floor(x), 8); const b = resto(Math.floor(y), 8); return a < 2 && b < 2 ? e : a < 2 || b < 2 ? m : a === 5 || b === 5 ? (a === b ? l : mistura(cor, l, 0.5)) : cor; }; },
    listrada: (cor) => (x, y) => (resto(Math.floor(y / 2), 4) < 2 ? cor : '#fff4e2'),
  };
  // Dobras do pano: perto da cintura e debaixo dos braços.
  const dobras = (x, y, u, v) => {
    if (Math.abs(x * 0.6 + (y + 44)) < 0.6 && Math.abs(x) > 2) return 1;
    if (Math.abs(-x * 0.7 + (y + 40)) < 0.6 && x > 1) return 1;
    return u < 0.2 ? 3 : u > 0.8 ? 1 : u < 0.42 && v < 0.4 ? 3 : 2;
  };
  const brim = (x, y, u, v) => (u < 0.24 ? 3 : u > 0.78 ? 1 : v > 0.44 && v < 0.52 && u > 0.3 ? 1 : 2);

  function rotacao([x, y], r, graus) { const a = (graus * Math.PI) / 180; return [x + Math.sin(a) * r, y + Math.cos(a) * r]; }

  function perna(g, a, r, { quadril, coxa, canela, perfil, atras }) {
    const joelho = rotacao(quadril, 16, coxa); const pe = rotacao(joelho, 15, canela); const f = r.forte;
    const pele = PELES[a.pele]; const escuro = (c) => (atras ? mistura(c, '#2a0f3c', 0.25) : c);
    const nua = r.saia || r.bermuda;
    g.camada(une(haste(quadril, joelho, 4.6 * f, 4 * f), haste(joelho, pe, 4 * f, 3.4)), escuro(nua ? pele : r.calca), { luz: nua ? luzPele : brim });
    if (r.bermuda) g.camada(haste(quadril, rotacao(quadril, 14, coxa), 5 * f, 5 * f), escuro(r.calca), { luz: brim });
    // calçado
    const bota = escuro(BOTAS_COR[a.corBota]); const [px, py] = pe; const cano = { bota: 6, galocha: 11, tenis: 2 }[a.calcado]; const alto = rotacao(pe, -cano, canela);
    const giro = perfil ? -canela * 0.5 : 0; const ponta = rotacao([px, py + 2], 6.4, 90 + giro);
    if (a.calcado === 'tenis') g.camada(haste(rotacao(pe, -5, canela), pe, 3.6, 3.6), '#fff4e2', {});
    g.camada(perfil ? une(haste(alto, [px, py + 1], 4.2, 4), haste([px - 1, py + 2], ponta, 3.4, 2.8)) : une(haste(alto, [px, py + 1], 4.4, 4.2), eli(px, py + 2, 5, 3.6)), bota, { luz: (x, y, u, v) => (u < 0.3 && v < 0.75 ? 3 : u > 0.75 ? 1 : 2) });
    if (g.fino) {
      if (a.calcado !== 'tenis') { const [cx, cy] = alto; g.vinco(cx - 4, cy - 1, 1, 8); g.vinco(cx - 4, cy, -1, 8); }
      if (a.calcado === 'tenis') g.ponto(px - 1, py, '#ffffff', 3);
    }
    const sola = a.calcado === 'tenis' ? '#fff4e2' : mistura(bota, '#1a0a18', 0.6);
    if (!giro) g.ponto(px - 5, py + 4, sola, perfil ? 13 : 10, g.fino ? 2 : 2);
  }

  const MAO = {
    regador(g, [x, y]) {
      g.camada(haste([x + 9, y + 5], [x + 19, y - 4], 1.6, 1.2), '#3a9ad8', {}); g.camada(pol([x + 16, y - 7], [x + 22, y - 5], [x + 19, y], [x + 16, y - 3]), '#8fd0f0', {});
      g.camada(menos(eli(x + 2, y, 6.4, 6.6), eli(x + 2, y, 4.4, 4.6)), '#2a78b8', {});
      g.camada(pol([x - 5, y], [x + 9, y], [x + 11, y + 13], [x - 6, y + 13]), '#3a9ad8', { luz: (px, py, u, v) => (v > 0.3 && v < 0.42 ? 1 : u < 0.22 ? 4 : u < 0.4 ? 3 : u > 0.75 ? 1 : 2) });
    },
    enxada(g, m, giro) { const a = rotacao(m, 34, giro + 180); const b = rotacao(m, 16, giro); g.camada(haste(a, b, 1.3), '#b87a3c', { luz: (x, y) => (resto(Math.floor(y), 5) === 0 ? 1 : 3) }); const p = rotacao(a, 11, giro + 78); const q = rotacao(a, 5, giro + 10); g.camada(pol(a, p, rotacao(p, 5, giro + 10), q), '#a8b2c4', { luz: (x, y, u) => (u > 0.6 ? 4 : 2) }); },
    cesta(g, [x, y]) {
      for (const [dx, cor] of [[-5, '#e0342b'], [0, '#ffc428'], [5, '#6dbb45']]) g.camada(eli(x + dx + 1, y + 2, 3.6, 3.6), cor, { luz: (px, py) => (Math.hypot(px - x - dx, py - y - 1) < 1.2 ? 4 : 2) });
      g.camada(menos(eli(x + 1, y + 2, 9, 8), eli(x + 1, y + 2, 7.4, 6.6)), '#a8713c', { linha: false });
      g.camada(pol([x - 9, y + 3], [x + 11, y + 3], [x + 8, y + 14], [x - 6, y + 14]), '#cf9448', { luz: (px, py) => (resto(Math.floor(px / 2) + Math.floor(py / 2), 2) ? 3 : 1) });
      g.camada(ret(x - 9, y + 2, x + 12, y + 5), '#a8713c', {});
    },
  };

  function braco(g, a, r, { ombro, cima, baixo, atras, objeto, giroObjeto }) {
    const cotovelo = rotacao(ombro, 11.5, cima); const mao = rotacao(cotovelo, 11.5, baixo); const f = r.forte;
    const pele = PELES[a.pele]; const escuro = (c) => (atras ? mistura(c, '#2a0f3c', 0.25) : c);
    if (objeto === 'enxada') MAO.enxada(g, mao, giroObjeto);
    g.camada(une(haste(ombro, cotovelo, 3.7 * f, 3.3 * f), haste(cotovelo, mao, 3.3 * f, 2.6)), escuro(pele), { luz: luzPele });
    if (r.manga !== 'nua') {
      const curta = r.manga === 'curta'; const fim = curta ? rotacao(ombro, 7.6, cima) : rotacao(cotovelo, r.manga === 'dobrada' ? 3 : 8, baixo); const g1 = (r.larga || 0) + 4.3 * f;
      g.camada(curta ? haste(ombro, fim, g1, g1 + 0.3) : une(haste(ombro, cotovelo, g1, g1 - 0.5), haste(cotovelo, fim, g1 - 0.5, g1 - 1 + (r.larga || 0))), escuro(r.cor), { pano: r.pano && !atras ? r.pano : null, luz: (x, y, u, v) => (u < 0.3 ? 3 : u > 0.72 ? 1 : 2) });
      if (!curta) g.camada(haste(rotacao(fim, 0.6, baixo + 90), rotacao(fim, 0.6, baixo - 90), 3.3 + (r.larga || 0), 3.3), escuro(mistura(r.cor, r.manga === 'dobrada' ? '#fff4dc' : '#1a0a18', 0.25)), {});
    }
    g.camada(eli(mao[0], mao[1], 3.2, 3.3), escuro(pele), { luz: luzPele });
    if (objeto && objeto !== 'enxada') { MAO[objeto](g, mao); g.camada(eli(mao[0], mao[1], 2.8, 2.6), pele, {}); }
    return mao;
  }

  function tronco(g, a, r, lado) {
    const cor = ROUPAS_COR[a.corRoupa]; const perfil = lado === 'lado'; const costas = lado === 'costas'; const f = r.forte;
    const L = perfil ? [[-59, 5], [-57, 7.2], [-50, 8.2], [-42, 7.4], [-34, 8]] : [[-59.5, 7], [-58, 10.6], [-55, 12], [-49, 11.2], [-42, 9.8], [-34, 10.6]];
    const corpo = coluna(L, f); const calca = r.calca;
    const cinto = (cor2) => { g.camada(ambos(corpo, ret(-30, -38, 30, -35)), cor2, {}); if (!costas) g.ponto(perfil ? 5 : -2, -38, '#ffd84a', g.fino ? 4 : 4, g.fino ? 3 : 2); };
    const quadril = () => { if (r.saia) saia(g, calca, perfil, f, -26, a.roupa === 'regata'); else g.camada(ambos(coluna([[-40, perfil ? 7.4 : 10], [-32, perfil ? 8.2 : 11]], f), () => true), calca, { luz: brim }); };
    const gola = (c2) => { if (!costas && !perfil) { g.camada(pol([-6, -60], [0, -52.6], [6, -60]), PELES[a.pele], { luz: (x) => (x > 1 ? 1 : 2) }); if (c2) { g.camada(pol([-7.6, -60.6], [-0.4, -53], [-4.6, -50.6], [-9, -57]), c2, {}); g.camada(pol([7.6, -60.6], [0.4, -53], [4.6, -50.6], [9, -57]), c2, {}); } } else if (c2) g.camada(ret(-6, -61, 6, -58), c2, {}); };

    switch (a.roupa) {
      case 'xadrez': case 'camiseta': case 'listrada': case 'regata':
        quadril();
        g.camada(ambos(corpo, (x, y) => y < -36.5 && !(a.roupa === 'regata' && Math.abs(x) > 8.4 * f && y < -54)), cor, { luz: dobras, pano: r.pano });
        if (a.roupa === 'xadrez') { gola(mistura(cor, '#fff4dc', 0.18)); if (!costas && !perfil) { for (let y = -50; y < -38; y += 4) g.ponto(0, y, '#fff4dc', g.fino ? 1 : 2, g.fino ? 1 : 2); if (g.fino) { g.vinco(-1, -52, -1, 1, 15); g.vinco(4, -50, -1, 5); g.vinco(4, -50, -1, 1, 5); g.vinco(8, -50, -1, 1, 5); } } } else if (!costas && !perfil) { g.camada(ambos(eli(0, -60, 5.6, 4.6), (x, y) => y < -55), PELES[a.pele], { luz: () => 2 }); if (a.roupa === 'camiseta') estampa(g, cor); }
        if (!r.saia) cinto('#5a3320');
        break;
      case 'moletom':
        quadril();
        g.camada(ambos(coluna(L, f * 1.1), (x, y) => y < -36), cor, { luz: dobras });
        g.camada(ambos(coluna(L, f * 1.08), ret(-30, -39, 30, -35.6)), mistura(cor, '#1a0a18', 0.2), { luz: (x) => (resto(Math.floor(x), 3) === 0 ? 1 : 2) });
        if (costas) g.camada(eli(0, -56, 9, 5.4), mistura(cor, '#1a0a18', 0.12), {}); else if (!perfil) { g.camada(pol([-8, -45], [8, -45], [10, -39], [-10, -39]), mistura(cor, '#1a0a18', 0.1), {}); g.camada(menos(eli(0, -59, 10, 4.6), eli(0, -61, 6, 3.4)), mistura(cor, '#fff4dc', 0.12), {}); g.ponto(-4, -55, '#fff4dc', g.fino ? 1 : 2, 6); g.ponto(g.fino ? 3 : 2, -55, '#fff4dc', g.fino ? 1 : 2, 5); }
        break;
      case 'jaqueta': case 'colete': {
        quadril(); const baixo = a.roupa === 'colete' ? '#f6ead2' : '#fff4e2';
        g.camada(ambos(corpo, (x, y) => y < -36.5), baixo, { luz: dobras });
        if (!perfil && !costas) { gola(a.roupa === 'colete' ? baixo : null); if (g.fino) for (const y of [-49, -45, -41]) g.ponto(0, y, '#b8905a'); }
        g.camada(ambos(coluna(L, f * 1.06), costas ? (x, y) => y < -35.6 : perfil ? (x, y) => x < 4.4 && y < -35.6 : (x, y) => Math.abs(x) > 3 + (y + 58) * 0.12 && y < -35.6), cor, { luz: dobras });
        if (a.roupa === 'jaqueta' && !costas && !perfil) for (const s of [-1, 1]) g.camada(pol([s * 4, -60], [s * 10, -58], [s * 8, -50], [s * 3.6, -52]), mistura(cor, '#fff4dc', 0.25), {});
        if (g.fino && !costas && !perfil) { for (const s of [-9, 5]) { g.vinco(s, -43, -1, 4); g.vinco(s, -42, 1, 4); } if (a.roupa === 'jaqueta') { g.vinco(-4, -50, 1, 1, 13); } }
        cinto('#5a3320');
        break;
      }
      case 'poncho': {
        quadril(); const faixa = mistura(cor, '#fff4dc', 0.7); const e2 = mistura(cor, '#1e0c24', 0.4);
        g.ponchoDepois = () => g.camada(perfil ? pol([-6, -61], [6, -61], [13, -44], [10, -36], [-10, -36], [-13, -44]) : pol([-8, -61], [8, -61], [17, -50], [19, -41], [0, -33], [-19, -41], [-17, -50]), cor, { luz: (x, y, u) => (resto(Math.floor(x * (1 - (y + 60) * 0.012)), 7) === 0 ? 1 : u < 0.25 ? 3 : u > 0.78 ? 1 : 2), pano: (x, y) => { const d = y - Math.abs(x) * -0.42 + 34; const Y = perfil ? y + 38 : d - 0; return Y > -3 && Y < -1 ? faixa : Y > -9 && Y < -5 ? (resto(Math.floor(x / 2), 2) ? faixa : e2) : Y > -13 && Y < -11 ? faixa : cor; }, sombra: 2 });
        break;
      }
      case 'vestido':
        saia(g, cor, perfil, f, -17, true, mistura(cor, '#fff4dc', 0.75));
        g.camada(ambos(corpo, (x, y) => y < -40), cor, { luz: dobras });
        g.camada(ambos(coluna(L, f * 1.03), ret(-30, -42, 30, -38.6)), mistura(cor, '#1e0c24', 0.42), {});
        if (!costas && !perfil) { g.camada(ambos(eli(0, -60, 6, 4.8), (x, y) => y < -55), PELES[a.pele], { luz: () => 2 }); g.camada(menos(eli(0, -59.6, 9, 7), eli(0, -60.4, 6, 4.8)), '#fff4e2', { luz: (x, y) => (resto(Math.floor(x), 3) === 0 ? 1 : 3) }); }
        if (costas) g.camada(une(pol([0, -40], [-8, -45], [-8, -35]), pol([0, -40], [8, -45], [8, -35])), mistura(cor, '#1e0c24', 0.3), {});
        break;
      default: { // macacão e jardineira
        const jeans = calca;
        g.camada(ambos(corpo, (x, y) => y < -38), cor, { luz: dobras });
        if (a.roupa === 'jardineira') saia(g, jeans, perfil, f, -20, false, null); else quadril();
        g.camada(perfil ? ambos(corpo, (x, y) => y > -47 && x > -5 * f || y > -42) : costas ? une(ambos(corpo, (x, y) => y > -44), pol([-10 * f, -44], [10 * f, -44], [0, -52])) : une(ambos(corpo, (x, y) => y > -42), ret(-7.4, -53, 7.4, -40)), jeans, { luz: brim });
        if (perfil) g.camada(pol([-3, -59], [1, -59], [4, -46], [0, -46]), jeans, {});
        else if (costas) for (const s of [-1, 1]) g.camada(haste([s * 7.6, -58.6], [s * 1.4, -48], 1.7), jeans, {});
        else {
          for (const s of [-1, 1]) g.camada(haste([s * 7.4, -59], [s * 6, -51], 1.8), jeans, {});
          g.ponto(-7, -52, '#ffd84a', 2, 2); g.ponto(5, -52, '#ffd84a', 2, 2);
          g.camada(pol([-4, -48], [4, -48], [4, -43], [0, -41.4], [-4, -43]), mistura(jeans, '#fff4dc', 0.14), {});
          if (g.fino) { const linha = mistura(jeans, '#ffd88a', 0.55); for (let x = -3; x < 4; x += 2) g.ponto(x, -47, linha); for (let y = -37; y < -34; y += 2) { g.ponto(-10, y, linha); g.ponto(9, y, linha); } g.ponto(-8, -39, linha, 3); g.ponto(5, -39, linha, 3); }
        }
      }
    }
    if (a.extra === 'suspensorio' && !['macacao', 'jardineira', 'poncho'].includes(a.roupa)) { const c2 = ROUPAS_COR[a.corExtra]; if (perfil) g.camada(haste([-1, -59], [2, -37], 1.5), c2, {}); else for (const s of [-1, 1]) g.camada(haste([s * 6.6, -59], [s * (costas ? 2.4 : 6.4), -37], 1.6), c2, {}); }
  }
  function estampa(g, cor) { const c = mistura(cor, '#fff8e8', 0.86); if (g.fino) { g.ponto(-1, -52, '#58a848', 2, 2); g.ponto(1, -53, '#58a848', 2); g.ponto(-4, -50, c, 8, 5); g.ponto(-3, -45, c, 6); g.ponto(-2, -44, c, 4); g.ponto(-3, -49, '#ffffff', 2, 2); } else g.ponto(-4, -50, c, 8, 6); }
  function saia(g, cor, perfil, f, fim, rodada, barra) {
    const larg = rodada ? 17 : 14.6;
    const forma = coluna([[-42, perfil ? 7.4 : 9.6], [-34, perfil ? 9.6 : 12], [fim, perfil ? larg * 0.82 : larg]], f);
    const pregas = (x, y, u) => { const t = resto(Math.floor((x / (1 + (y + 42) * 0.022)) * 0.9), 6); return t === 0 ? 1 : t === 1 ? 0 : t === 3 && u < 0.7 ? 3 : u > 0.84 ? 1 : 2; };
    g.camada((x, y) => forma(x, y - (rodada ? Math.abs(Math.sin(x * 0.5)) * 1.4 : 0)), cor, { luz: pregas, sombra: 3 });
    if (barra) g.camada(ambos(forma, ret(-40, fim - 5, 40, fim - 2.6)), barra, { linha: false, borda: false, luz: pregas });
  }

  function extraFrente(g, a, lado) {
    const cor = ROUPAS_COR[a.corExtra]; const perfil = lado === 'lado'; const costas = lado === 'costas';
    if (a.extra === 'cachecol') { g.camada(perfil ? pol([-2, -54], [-7, -42], [-1, -41], [3, -54]) : pol([3, -57], [3, -41], [9, -41], [9, -57]), cor, { pano: (x, y) => (resto(Math.floor(y / 2), 4) === 0 ? '#fff4dc' : cor) }); g.camada(eli(perfil ? 1 : 0, -59, perfil ? 9 : 10.6, 4), cor, { luz: (x, y, u, v) => (resto(Math.floor(x + y), 5) === 0 ? 1 : v < 0.4 ? 3 : 2), sombra: 2 }); }
    if (a.extra === 'lenco') g.camada(costas ? pol([-9, -60], [9, -60], [0, -51]) : perfil ? pol([-7, -60], [9, -61], [7, -51]) : une(pol([-9, -61], [9, -61], [0, -49]), eli(0, -59, 9, 2.4)), cor, { pano: (x, y) => (resto(Math.floor(x / 2) + Math.floor(y / 2), 4) === 0 && resto(Math.floor(y / 2), 2) ? '#fff4dc' : cor), sombra: 1 });
    if (a.extra === 'colar' && !costas) for (const [x, y] of perfil ? [[2, -58], [5, -56], [7, -54]] : [[-7, -58], [-5, -55], [-2, -53], [1, -53], [4, -55], [6, -58]]) g.ponto(x, y, (x + y) % 2 ? cor : mistura(cor, '#ffffff', 0.45), 2, 2);
    if (a.extra === 'mochila') {
      const c2 = mistura(cor, '#7a4a28', 0.25);
      if (costas) { g.camada(une(eli(0, -54, 10.4, 5), ret(-10.4, -54, 10.4, -37)), c2, {}); g.camada(une(eli(0, -54, 9.4, 4.4), ret(-9.4, -54, 9.4, -48)), mistura(c2, '#fff4dc', 0.16), {}); g.camada(ret(-6.4, -46, 6.4, -39), mistura(c2, '#1a0a18', 0.14), {}); g.ponto(-1, -49, '#ffd84a', 2, 3); } else if (!perfil) for (const s of [-1, 1]) g.camada(haste([s * 8.4, -58], [s * 9, -42], 1.7), c2, {});
    }
  }

  // ---- pessoa inteira ----
  // lado: 'frente', 'costas' ou 'lado' (olhando para a direita).
  // pose: { fase: 0 a 1 no passo da caminhada, gesto: 'cavar' | 'regar' | 'colher', quadro: 0 ou 1 }.
  function desenhar(aparencia, { lado = 'frente', mao = '', caixa = false, pose = {}, n = 1 } = {}) {
    const a = limpar(aparencia); const g = novaGrade(n); const pele = rampa(PELES[a.pele]);
    const perfil = lado === 'lado'; const costas = lado === 'costas'; const { fase = null, gesto = '', quadro = 0 } = pose;
    const vestido = a.roupa === 'vestido' || a.roupa === 'jardineira';
    const r = {
      forte: { fino: 0.9, medio: 1, largo: 1.17 }[a.corpo], cor: ROUPAS_COR[a.corRoupa], calca: CALCAS_COR[a.corCalca],
      saia: vestido || a.baixo === 'saia' && a.roupa !== 'macacao', bermuda: a.baixo === 'bermuda' && !vestido, pano: TECIDO[a.roupa]?.(ROUPAS_COR[a.corRoupa]),
      manga: { xadrez: 'dobrada', macacao: 'dobrada', camiseta: 'curta', listrada: 'curta', regata: 'nua', vestido: 'curta', jardineira: 'curta', colete: 'dobrada' }[a.roupa] || 'longa', larga: a.roupa === 'moletom' ? 0.6 : 0,
    };
    if (a.roupa === 'colete') r.cor = '#f6ead2';
    const w = fase === null ? 0 : Math.sin(fase * Math.PI * 2); const w2 = fase === null ? 0 : Math.cos(fase * Math.PI * 2);
    const sobe = fase === null ? 0 : Math.abs(w) * 2 - 2;
    const quadrilY = -36 - sobe * 0.5;

    const pernaDe = (s, atras) => {
      if (perfil) { const v = s * w; const flex = fase === null ? 0 : Math.max(0, s * w2) * 38; perna(g, a, r, { quadril: [s * 0.8, quadrilY], coxa: v * 27 + flex * 0.4, canela: v * 27 - flex * 0.75, perfil, atras }); } else { const ergue = fase === null ? 0 : Math.max(0, s * w) * 5; perna(g, a, r, { quadril: [s * 5.4 * r.forte, quadrilY - ergue], coxa: s * 2, canela: s * -1, perfil }); }
    };
    if (a.extra === 'mochila' && perfil) { const c2 = mistura(ROUPAS_COR[a.corExtra], '#7a4a28', 0.25); g.camada(une(eli(-10, -54, 6, 5), ret(-16, -54, -4, -38)), c2, {}); g.camada(ret(-16, -46, -10, -40), mistura(c2, '#1a0a18', 0.14), {}); }
    if (perfil) pernaDe(-1, true); else pernaDe(-1);
    pernaDe(1);

    const dobra = { cavar: 12, colher: 26, regar: 4 }[gesto] || 0;
    if (dobra && perfil) g.inclinar(dobra + (quadro ? 5 : 0));
    const balanco = w * 24;
    // ângulos do braço da frente e do de trás: 0 é solto para baixo, 90 é para a frente
    let A = { cima: 4 - balanco, baixo: 14 - balanco }; let B = { cima: 2 + balanco, baixo: 12 + balanco };
    if (gesto === 'cavar') { A = quadro ? { cima: 28, baixo: 58 } : { cima: 86, baixo: 128 }; B = quadro ? { cima: 40, baixo: 66 } : { cima: 96, baixo: 134 }; } else if (gesto === 'regar') { A = { cima: 34, baixo: 78 + quadro * 8 }; B = { cima: 24, baixo: 70 }; } else if (gesto === 'colher') { A = quadro ? { cima: 36, baixo: 34 } : { cima: 52, baixo: 74 }; B = quadro ? { cima: 50, baixo: 70 } : { cima: 34, baixo: 36 }; } else if (mao && perfil) A = { cima: 6, baixo: 58 };
    if (caixa) { A = { cima: 158, baixo: 176 }; B = { cima: 164, baixo: 180 }; }
    const objeto = MAO[mao] ? mao : '';
    const giroObjeto = gesto === 'cavar' ? (quadro ? 118 : 40) - 90 : 0;

    if (!costas) cabeloAtras(g, a, lado);
    if (perfil) braco(g, a, r, { ombro: [2, -55], ...B, atras: true });
    if (!costas) g.camada(perfil ? ret(-4, -65, 4, -57) : ret(-4, -65, 4, -57), PELES[a.pele], { luz: () => 1 }); else g.camada(ret(-4, -66, 4, -57), PELES[a.pele], { luz: () => 1 });
    tronco(g, a, r, lado);
    let maos = [];
    if (!perfil) {
      const o = 12.6 * r.forte;
      if (caixa) maos = [-1, 1].map((s) => braco(g, a, r, { ombro: [s * o, -55], cima: s * 158, baixo: s * 176 }));
      else {
        const v = fase === null ? 0 : w * 5; const s = costas ? -1 : 1; // o objeto fica sempre na mão direita da pessoa
        maos = [braco(g, a, r, { ombro: [-s * o, -55], cima: -s * (8 + v), baixo: -s * (2 + v) }), braco(g, a, r, { ombro: [s * o, -55], cima: s * (8 - v), baixo: objeto ? s * 14 : s * (2 - v), objeto, giroObjeto: 0 })];
      }
    }
    g.ponchoDepois?.();
    if (!perfil || a.extra !== 'mochila') extraFrente(g, a, lado);

    if (costas) cabeloAtras(g, a, lado);
    // cabeça
    if (perfil) {
      g.camada(cabecaLado, PELES[a.pele], { luz: luzPele, sombra: 3 });
      rostoLado(g, a, pele); barba(g, a, lado, pele);
    } else {
      for (const s of [-1, 1]) g.camada(eli(s * 13, -74, 2.6, 3.6), PELES[a.pele], { luz: (x) => (s * x > 13.4 ? 2 : 1) });
      g.camada(cabecaFrente, PELES[a.pele], { luz: luzPele, sombra: 3 });
      if (!costas) { rostoFrente(g, a, pele); barba(g, a, lado, pele); }
    }
    cabeloFrente(g, a, lado, pele);
    if (perfil && !['medio', 'longo', 'ondulado', 'chanel', 'black'].includes(a.cabelo)) { g.camada(eli(-2.4, -73, 2.8, 3.8), PELES[a.pele], { luz: (x, y) => (Math.hypot(x + 2, y + 73) < 1.4 ? 1 : 2) }); }
    oculos(g, a, lado);
    chapeu(g, a, lado);

    if (perfil) braco(g, a, r, { ombro: [-0.6, -55], ...A, objeto, giroObjeto });
    if (caixa) {
      const y = COBRE.has(a.chapeu) ? -100 : -94; // apoiada na cabeça
      for (const [x, cor] of [[-10, '#e0342b'], [-3, '#ffc428'], [4, '#e0342b'], [11, '#6dbb45']]) g.camada(eli(x, y - 15, 4.6, 4.4), cor, { luz: (px, py) => (Math.hypot(px - x + 1.4, py - y + 16.6) < 1.3 ? 4 : px + py > x + y - 13 ? 1 : 2) });
      g.camada(ret(-17, y - 14, 17, y), '#cf9448', { luz: (px, py) => (resto(Math.floor(py - y), 5) === 0 ? 0 : resto(Math.floor(px * 0.4 + py * 3), 7) === 0 ? 1 : 2) });
      for (const x of [-17, 13]) g.camada(ret(x, y - 15, x + 4, y), '#a8713c', {});
      if (!perfil) for (const [mx] of maos) g.camada(eli(Math.max(-15, Math.min(15, mx)), y - 1, 3, 3), PELES[a.pele], {});
    }
    return g.pronta();
  }

  // Só a cabeça e os ombros, para retratos e botões: 48 x 48.
  function retrato(aparencia) {
    const inteira = desenhar(aparencia); const tela = document.createElement('canvas'); tela.width = 48; tela.height = 48;
    tela.getContext('2d').drawImage(inteira, -24, 104 + TOPO);
    return tela;
  }

  root.Personagem = {
    PELES, CABELOS_COR, OLHOS, ROUPAS_COR, CALCAS_COR, BOTAS_COR, CABELOS, FORMAS_OLHO, BOCAS, ROSTOS, BARBAS, LENTES, CHAPEUS, ROUPAS, BAIXOS, CALCADOS, EXTRAS, CORPOS,
    PADRAO, EQUIPE, VIZINHOS, LARGO, ALTO, TOPO, limpar, sortear, desenhar, retrato,
  };
})(globalThis);
