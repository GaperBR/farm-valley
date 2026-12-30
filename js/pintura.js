// Pinta em canvas tudo o que aparece na fazenda: chão, plantas, casas, árvores e bichos.
// A vista é isométrica: um ponto (u, v, z) do mundo cai em x = u - v, y = (u + v) / 2 - z.
// Cada peça é pintada uma vez, guardada, e depois só copiada para a tela.
(function (root) {
  'use strict';

  const TINTA = '#2b1433';
  const NITIDEZ = 2.6; // pixels por unidade nas peças guardadas

  function sorteio(semente) {
    let s = semente >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
    };
  }

  // ---- cores ----
  const rgb = (cor) => [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16));
  const hex = (c) => `#${c.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('')}`;
  const mistura = (a, b, k) => { const A = rgb(a); const B = rgb(b); return hex(A.map((x, i) => x + (B[i] - x) * k)); };
  const clara = (cor, k) => mistura(cor, '#fff6cf', k);
  const escura = (cor, k) => mistura(cor, '#2a0f45', k);

  // Cor de cada variedade de semente: mistura a cor da planta com a do tempo que ela aprendeu.
  const TRACO = { sol: ['#ffd21f', 0.4], chuva: ['#1fa8c9', 0.42], seca: ['#c9622a', 0.45], geada: ['#a9d8ff', 0.55] };
  function tingir(variedade) {
    const tracos = variedade ? variedade.split('+') : [];
    return (cor) => tracos.reduce((c, t) => mistura(c, TRACO[t][0], TRACO[t][1] / tracos.length ** 0.4), cor);
  }

  // copa e ipe vão da sombra para a luz, com a cor mudando junto.
  const PINHO = ['#0c3352', '#0f4f63', '#15756a', '#2a9c6c', '#63c877', '#a9ec94'];
  const ESTACAO = {
    primavera: { grama: ['#46a045', '#63b648', '#2d8449', '#92d455'], copa: ['#123f5a', '#176552', '#24893f', '#55ad36', '#9bd23f', '#e0f268'], ipe: ['#8c2f3a', '#c9531f', '#ee8420', '#ffb12a', '#ffd84c', '#fff5a6'], flores: 1 },
    verao: { grama: ['#6da93a', '#8abd42', '#45893f', '#bcdc55'], copa: ['#143f52', '#1a6247', '#2a8636', '#62a92f', '#a9cd3a', '#eaf06a'], ipe: ['#1b4a4c', '#22703f', '#3f9535', '#7ebb36', '#bfdd45', '#f1f57c'], flores: 0.6 },
    outono: { grama: ['#b08c3c', '#c9a448', '#8a6a3a', '#e6c662'], copa: ['#5c1c44', '#962c30', '#cf4c20', '#f0801f', '#ffb236', '#ffe27a'], ipe: ['#7a3034', '#ad5524', '#d98522', '#f2ae2e', '#ffd553', '#fff2a0'], flores: 0.25 },
    inverno: { grama: ['#9cc7cf', '#bbdee0', '#79a7ba', '#e6f7f6'], copa: ['#2c4a74', '#3f7090', '#64a0af', '#9accd0', '#d3efec', '#ffffff'], ipe: ['#5c2f74', '#944a96', '#cc6fae', '#f09cc4', '#ffcadb', '#fff0f4'], flores: 0 },
  };

  // ---- traços básicos ----
  function poli(c, pontos, cor) {
    c.beginPath();
    pontos.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    if (cor) { c.fillStyle = cor; c.fill(); }
  }
  function bola(c, x, y, rx, cor, ry = rx, giro = 0) {
    c.beginPath(); c.ellipse(x, y, rx, ry, giro, 0, 7); c.fillStyle = cor; c.fill();
  }
  function risco(c, pontos, cor, w) {
    c.beginPath(); pontos.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.strokeStyle = cor; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
  }
  function curva(c, d, cor, w) { c.strokeStyle = cor; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(new Path2D(d)); }
  function forma(c, d, cor) { c.fillStyle = cor; c.fill(new Path2D(d)); }
  function ret(c, x, y, w, h, cor) { c.fillStyle = cor; c.fillRect(x, y, w, h); }
  function degrade(c, x0, y0, x1, y1, ...cores) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    cores.forEach((cor, i) => g.addColorStop(i / (cores.length - 1), cor));
    return g;
  }
  function volume(c, x, y, r, claro, medio, fundo) {
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.1, x, y, r * 1.05);
    g.addColorStop(0, claro); g.addColorStop(0.5, medio); g.addColorStop(1, fundo);
    return g;
  }
  // Uma folha que nasce em (x, y), com nervura.
  function folha(c, x, y, comprimento, largura, giro, cor, nervura = true) {
    c.save(); c.translate(x, y); c.rotate(giro);
    c.beginPath(); c.moveTo(0, 0);
    c.quadraticCurveTo(-largura, -comprimento * 0.5, 0, -comprimento);
    c.quadraticCurveTo(largura, -comprimento * 0.5, 0, 0);
    c.fillStyle = cor; c.fill();
    if (nervura) { c.globalAlpha = 0.35; risco(c, [[0, 0], [0, -comprimento * 0.85]], '#f4ffd0', Math.max(0.35, largura * 0.12)); }
    c.restore();
  }

  // ---- peças guardadas ----
  // caixa: [esquerda, topo, direita, base] em volta da origem. sombra e pintar recebem o contexto já na origem.
  const guardadas = new Map();
  function novaTela(w, h) {
    const tela = document.createElement('canvas');
    tela.width = Math.max(1, Math.ceil(w)); tela.height = Math.max(1, Math.ceil(h));
    return tela;
  }
  function contornar(origem, grossura) {
    const { width: w, height: h } = origem;
    const vulto = novaTela(w, h);
    const v = vulto.getContext('2d');
    v.drawImage(origem, 0, 0);
    v.globalCompositeOperation = 'source-in';
    v.fillStyle = TINTA; v.fillRect(0, 0, w, h);
    const fim = novaTela(w, h);
    const f = fim.getContext('2d');
    for (let i = 0; i < 12; i++) f.drawImage(vulto, Math.cos(i * 0.5236) * grossura, Math.sin(i * 0.5236) * grossura);
    f.drawImage(origem, 0, 0);
    return fim;
  }
  // Reduz uma pintura a pixel art: poucos pixels, borda seca e tons em degraus.
  function pixelar(origem, w, h) {
    let atual = origem;
    // reduz pela metade várias vezes, para cada pixel ser a média do que havia ali
    while (atual.width > w * 2 && atual.height > h * 2) { const meia = novaTela(atual.width / 2, atual.height / 2); meia.getContext('2d').drawImage(atual, 0, 0, meia.width, meia.height); atual = meia; }
    const fim = novaTela(w, h);
    const f = fim.getContext('2d', { willReadFrequently: true });
    f.drawImage(atual, 0, 0, fim.width, fim.height);
    const dados = f.getImageData(0, 0, fim.width, fim.height); const d = dados.data;
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      d[i + 3] = a > 125 ? 255 : a > 34 ? 77 : 0; // cheio, sombra ou nada
      // um pouco mais de contraste e cor, que a média apaga
      const m = (d[i] + d[i + 1] + d[i + 2]) / 3;
      for (let k = 0; k < 3; k++) { const v = d[i + k] + (d[i + k] - m) * 0.03 + (d[i + k] - 128) * 0.06; d[i + k] = Math.round(v / 12) * 12; }
    }
    f.putImageData(dados, 0, 0);
    return fim;
  }
  function peca(chave, [x0, y0, x1, y1], pintar, { sombra, contorno = 1.25, k = NITIDEZ } = {}) {
    if (guardadas.has(chave)) return guardadas.get(chave);
    const w = (x1 - x0) * k; const h = (y1 - y0) * k;
    const tela = novaTela(w, h);
    const c = tela.getContext('2d');
    c.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
    pintar(c);
    const pronta = contorno ? contornar(tela, contorno * k) : tela;
    let final = pronta;
    if (sombra) {
      final = novaTela(w, h);
      const f = final.getContext('2d');
      f.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
      f.fillStyle = 'rgba(16, 30, 66, .36)';
      sombra(f);
      f.setTransform(1, 0, 0, 1, 0, 0);
      f.drawImage(pronta, 0, 0);
    }
    const feita = { tela: final, x: x0, y: y0, w: w / k, h: h / k };
    guardadas.set(chave, feita);
    return feita;
  }
  // inclina: quanto o topo balança com o vento, mantendo a base no lugar.
  function por(c, feita, x, y, { k = 1, vira = 1, inclina = 0 } = {}) {
    if (inclina || vira !== 1) {
      c.save(); c.transform(vira * k, 0, -inclina * k, k, x, y);
      c.drawImage(feita.tela, feita.x, feita.y, feita.w, feita.h);
      c.restore();
    } else c.drawImage(feita.tela, x + feita.x * k, y + feita.y * k, feita.w * k, feita.h * k);
  }
  const sombraOval = (rx, ry, x = 5, y = 1) => (c) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };

  // ---- canteiro: um losango de 120 x 60 com terra fofa ----
  const TERRAS = {
    '': ['#a15838', '#6b2f33', '#cf8450'], lago: ['#3f93cf', '#2562a0', '#8fdcf5'], forte: ['#c24c2c', '#87243a', '#f07f42'],
    escura: ['#523544', '#2d1a33', '#7d5257'], nova: ['#c0964c', '#8c6038', '#ecc873'],
  };
  const MEIA = 60; // metade da largura do losango
  function losango(c, folga, r = 9) {
    const w = MEIA - folga * 2; const h = w / 2; const n = Math.hypot(w, h); const q = r / n;
    const p = [[0, -h], [w, 0], [0, h], [-w, 0]];
    c.beginPath();
    p.forEach(([x, y], i) => {
      const [ax, ay] = p[(i + 3) % 4]; const [bx, by] = p[(i + 1) % 4];
      const e = [x + (ax - x) * q, y + (ay - y) * q]; const s = [x + (bx - x) * q, y + (by - y) * q];
      if (i) c.lineTo(...e); else c.moveTo(...e);
      c.quadraticCurveTo(x, y, ...s);
    });
    c.closePath();
  }
  function terra(tipo, molhada) {
    return peca(`terra|${tipo}|${molhada}`, [-64, -36, 64, 40], (c) => {
      const rnd = sorteio(tipo.length * 7 + 3);
      let [meio, fundo, luz] = TERRAS[tipo] || TERRAS[''];
      if (molhada && tipo !== 'lago') { meio = escura(meio, 0.34); fundo = escura(fundo, 0.34); luz = escura(luz, 0.3); }
      c.save(); c.translate(0, 4); losango(c, 1.6); c.fillStyle = escura(fundo, 0.45); c.fill(); c.restore();
      losango(c, 1.6); c.fillStyle = degrade(c, 0, -28, 0, 28, meio, clara(meio, 0.08)); c.fill();
      c.save(); c.clip();
      if (tipo === 'lago') {
        for (let i = 0; i < 26; i++) { const x = (rnd() - 0.5) * 100; const y = (rnd() - 0.5) * 48; curva(c, `M${x} ${y}q4 -1.6 9 0`, i % 3 ? clara(meio, 0.35) : '#e4f6ff', 0.9); }
      } else {
        // leiras ao longo do eixo u
        for (let i = 0; i < 6; i++) {
          const v = -50 + i * 20; const a = [-60 - v, (-60 + v) / 2]; const b = [60 - v, (60 + v) / 2];
          risco(c, [[a[0], a[1] + 3.4], [b[0], b[1] + 3.4]], fundo, 4.4);
          risco(c, [[a[0], a[1] - 0.6], [b[0], b[1] - 0.6]], meio, 5);
          // torrões de terra em cima da leira, com luz de um lado
          for (let k = 0; k < 17; k++) { const f = (k + rnd() * 0.6) / 17; const x = a[0] + (b[0] - a[0]) * f; const y = a[1] + (b[1] - a[1]) * f - 1.4; bola(c, x + 0.8, y + 1.2, 2.4, fundo, 1.5); bola(c, x, y, 2.2, k % 3 ? meio : luz, 1.4); bola(c, x - 0.7, y - 0.7, 1.1, luz, 0.7); }
        }
      }
      c.restore();
      losango(c, 1.6); c.strokeStyle = escura(fundo, 0.45); c.lineWidth = 2.2; c.stroke();
      losango(c, 2.6); c.strokeStyle = 'rgba(255,214,150,.38)'; c.lineWidth = 1.3; c.stroke();
    }, { contorno: 0 });
  }

  // ---- plantas: cada função pinta um pé com a base em (0, 0); s vai de 0 (broto) a 1 (adulta) ----
  const PE = {
    alface(c, s, pronta, t, rnd) {
      const r = 3.5 + s * 7;
      const cores = ['#17684f', '#2f9a45', '#74c840', '#bdec5c', '#f2ffa8'].map(t);
      for (let anel = 0; anel < 4; anel++) {
        const n = 9 - anel * 2; const raio = r * (1 - anel * 0.22);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 6.283 + anel * 0.5 + rnd() * 0.3;
          bola(c, Math.cos(a) * raio * 0.55, -r * 0.36 + Math.sin(a) * raio * 0.32 - anel * r * 0.09, raio * 0.46, cores[anel + (i % 2 && anel < 3 ? 1 : 0)], raio * 0.33, a);
        }
      }
      if (pronta) for (let i = 0; i < 7; i++) { const a = i * 0.9; curva(c, `M0 ${-r * 0.55}Q${Math.cos(a) * r * 0.4} ${-r * 0.5 + Math.sin(a) * r * 0.1} ${Math.cos(a) * r * 0.72} ${-r * 0.36 + Math.sin(a) * r * 0.38}`, 'rgba(250,255,215,.6)', 0.6); }
    },
    milho(c, s, pronta, t, rnd) {
      const h = 9 + s * 33; const v = ['#125a52', '#2b8a42', '#6cbf3e', '#c0e85a'].map(t); const k = 0.5 + s * 0.5;
      risco(c, [[0, 1], [0, -h]], v[0], 3.4 * k); risco(c, [[-0.6, 0], [-0.6, -h]], v[2], 1.6 * k);
      const n = 2 + Math.round(s * 4);
      for (let i = 0; i < n; i++) {
        const y = -h * (0.1 + (i / n) * 0.8); const l = i % 2 ? 1 : -1; const w = (15 - i * 1.4) * k;
        const lamina = (d, cor) => { c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(l * w * 0.5, y - 13 * k + d, l * w, y + 1 + d); c.quadraticCurveTo(l * w * 0.5, y - 6 * k + d, 0, y + 4 * k); c.fillStyle = cor; c.fill(); };
        lamina(1.6, v[0]); lamina(0, l < 0 ? v[2] : v[1]); curva(c, `M${l * 2} ${y - 2}Q${l * w * 0.5} ${y - 11.5 * k} ${l * w * 0.86} ${y - 2 * k}`, l < 0 ? v[3] : v[2], 1.1);
      }
      if (s > 0.8) for (const [x, y] of [[-4, -4], [0, -8], [4, -4]]) risco(c, [[0, -h + 1], [x, -h + y]], t(pronta ? '#ffd257' : '#b9c257'), 2);
      if (pronta) for (const [x, y, g] of [[-4.4, -h * 0.42, -0.2], [4.6, -h * 0.62, 0.24]]) {
        c.save(); c.translate(x, y); c.rotate(g);
        bola(c, 0.6, 0.6, 4.6, '#b8571c', 8); bola(c, 0, 0, 3.9, t('#ffbf1f'), 7.4); bola(c, -1.1, -1.4, 1.5, t('#fff09a'), 4.6);
        folha(c, -2, 8, 10, 4, -0.35, v[2], false); folha(c, 2, 8, 10, 4, 0.35, v[1], false);
        c.restore();
      }
    },
    tomate(c, s, pronta, t, rnd) {
      const h = 8 + s * 21; const v = ['#0f3f4a', '#17664c', '#2f8f43', '#5cb440', '#a4dc4c', '#dcf77c'].map(t);
      if (s > 0.4) { risco(c, [[0, 1], [0, -h - 9]], '#6d2f3c', 3); risco(c, [[-0.6, 1], [-0.6, -h - 9]], '#f2a45e', 1.4); }
      copa(c, 0, -h * 0.46, 4 + s * 10, v, rnd, 8 + Math.round(s * 9)); if (s > 0.5) copa(c, 0, -h * 0.86, 8, v, rnd, 9);
      if (s > 0.8) for (const [x, y] of [[-7, -7], [6, -9], [-1, -14], [-6, -21], [6, -22]]) {
        const cor = t(pronta ? '#f5282c' : '#a8d04a'); const r = pronta ? 4.6 : 3;
        bola(c, x + 0.6, y + 1, r + 0.7, pronta ? '#7a1238' : v[0]); bola(c, x, y, r, cor); bola(c, x - r * 0.35, y - r * 0.35, r * 0.4, pronta ? '#ffb09a' : v[5]); bola(c, x, y - r * 0.9, r * 0.5, v[4], r * 0.24);
      }
    },
    cafe(c, s, pronta, t, rnd) {
      const h = 8 + s * 24; const v = ['#0b2f4c', '#0f5552', '#17804f', '#36a858', '#7fd673', '#c8f7a4'].map(t);
      risco(c, [[0, 1], [0, -h * 0.6]], '#6d2f3c', 3);
      for (const [y, r, n] of [[0.32, 14, 15], [0.62, 11, 11], [0.92, 7, 7]]) if (s > 0.5 || y < 0.5) copa(c, 0, -h * y, r * (0.28 + s * 0.72), v, rnd, n);
      if (s > 0.8) for (const [x, y] of [[-9, -7], [-1, -5], [8, -8], [-7, -16], [4, -16], [-1, -25], [6, -25]]) for (const [dx, dy] of [[-1.8, 0.6], [1.8, 0], [0, 2.4]]) {
        const cor = t(pronta ? '#ec2438' : '#a9cf55'); bola(c, x + dx + 0.4, y + dy + 0.7, 2.7, pronta ? '#6d1038' : v[1]); bola(c, x + dx, y + dy, 2.2, cor); bola(c, x + dx - 0.7, y + dy - 0.8, 0.9, '#ffd9c0');
      }
    },
    abobora(c, s, pronta, t, rnd) {
      const v = ['#125a52', '#2b8a42', '#6cbf3e', '#c0e85a'].map(t);
      const folhona = (x, y, w) => { for (const [d, i] of [[1.6, 0], [0, 1]]) for (let k = 0; k < 5; k++) bola(c, x + Math.cos(k * 1.256) * w * 0.5, y + d + Math.sin(k * 1.256) * w * 0.32, w * 0.56, v[i + (i && k > 2 ? 1 : 0)], w * 0.42); risco(c, [[x - w * 0.6, y], [x + w * 0.5, y - 0.6]], v[3], 1); risco(c, [[x, y - w * 0.4], [x, y + w * 0.4]], v[3], 0.9); };
      const n = 3 + Math.round(s * 5); for (let i = 0; i < n; i++) { const a = i * 2.4; const r = (3 + s * 13) * Math.sqrt((i + 0.5) / n); folhona(Math.cos(a) * r, Math.sin(a) * r * 0.5 - 2 - s * 2, 3.4 + s * 4.4); }
      if (s > 0.8) {
        const cor = t(pronta ? '#ff8a1c' : '#9cba46'); const r = pronta ? 11 : 5.5; const fundo = escura(cor, 0.45);
        bola(c, 0.8, -r * 0.62, r + 0.6, fundo, r * 0.82);
        for (const x of [-0.62, 0.62, -0.32, 0.32, 0]) { bola(c, x * r, -r * 0.74, r * 0.4, escura(cor, 0.16 + (x > 0 ? 0.16 : 0)), r * 0.78); bola(c, x * r - r * 0.06, -r * 0.8, r * 0.28, x > 0.4 ? cor : clara(cor, 0.12), r * 0.62); }
        bola(c, -r * 0.42, -r * 1.06, r * 0.16, '#fff0a8', r * 0.26); risco(c, [[0, -r * 1.35], [2.4, -r * 1.35 - 4]], v[0], 3.6); risco(c, [[0, -r * 1.35], [2, -r * 1.35 - 4]], v[2], 1.8);
        if (pronta) folhona(-r * 0.9, -1, 5); else florzinha(c, 9, -4, 4, '#ffd42e');
      }
    },
    cacau(c, s, pronta, t, rnd) {
      const h = 11 + s * 30; const v = ['#0c3352', '#125a5a', '#1f7f4e', '#4fae47', '#a5df5c', '#e4fa94'].map(t);
      risco(c, [[0, 1], [0, -h * 0.8]], '#5c2a3c', 3 + s * 3); risco(c, [[-1, 0], [-1, -h * 0.8]], '#c07a4a', 1 + s * 1.4);
      copa(c, 0, -h * 0.86, 5 + s * 13, v, rnd, 10 + Math.round(s * 16));
      if (s > 0.8) for (const [x, y, g] of [[-6, -h * 0.36, 0.3], [6, -h * 0.42, -0.3], [0, -h * 0.2, 0], [-10, -h * 0.7, 0.4], [9, -h * 0.76, -0.3]]) {
        const cor = t(pronta ? '#f2701c' : '#a8bc4a'); const k = pronta ? 1 : 0.66;
        c.save(); c.translate(x, y); c.rotate(g); c.scale(k, k);
        bola(c, 0.6, 0.8, 4.4, '#6d1a34', 7.2); bola(c, 0, 0, 3.7, cor, 6.4); bola(c, -1.2, -1, 1.2, '#ffd27a', 4); risco(c, [[1.4, -4], [1.4, 4]], escura(cor, 0.35), 0.9);
        c.restore();
      }
    },
  };
  const PLANTIO = { alface: 5, milho: 5, tomate: 4, cafe: 4, abobora: 3, cacau: 3 }; // pés por lado
  const ALTAS = { milho: 0.05, tomate: 0.018, cafe: 0.014, cacau: 0.022, alface: 0, abobora: 0 };

  // fase: 0 broto, 1 nova, 2 crescida, 3 pronta
  function plantacao(planta, fase, variedade) {
    return peca(`p|${planta}|${fase}|${variedade}`, [-68, -82, 68, 36], (c) => {
      const rnd = sorteio(planta.length * 31 + 5); const t = tingir(variedade);
      const n = PLANTIO[planta]; const s = [0.08, 0.45, 0.88, 1][fase];
      const pes = [];
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
        const passo = 96 / n;
        pes.push([-48 + (a + 0.5) * passo + (rnd() - 0.5) * passo * 0.3, -48 + (b + 0.5) * passo + (rnd() - 0.5) * passo * 0.3]);
      }
      pes.map(([u, v]) => [(u - v) * 0.56, (u + v) * 0.28]).sort((a, b) => a[1] - b[1]).forEach(([x, y]) => {
        bola(c, x + 2, y + 0.6, 3 + s * 7, 'rgba(40,12,50,.42)', 1.6 + s * 3);
        c.save(); c.translate(x, y); c.scale(0.94 + rnd() * 0.16, 0.92 + rnd() * 0.18);
        if (fase === 0) { const v1 = t('#7ccb3f'); folha(c, 0, 0, 6.5, 2.2, -0.75, v1); folha(c, 0, 0, 6.5, 2.2, 0.75, clara(v1, 0.2)); folha(c, 0, 0, 5, 1.4, 0, clara(v1, 0.35)); } else PE[planta](c, s, fase === 3, t, rnd);
        c.restore();
      });
    }, { contorno: 1 });
  }

  // ---- natureza ----
  // Tufos de folhas arrumados numa esfera: a cor de cada tufo depende de quanto ele olha para a luz.
  function copa(c, x, y, r, cores, rnd, n = 34) {
    const tufos = Array.from({ length: n }, (_, i) => { const d = Math.sqrt((i + 0.5) / n); const a = i * 2.4 + rnd() * 0.5; return [Math.cos(a) * d, Math.sin(a) * d]; });
    const w = Math.max(3.6, r * 0.27);
    tufos.sort((a, b) => (a[1] + a[0] * 0.3) - (b[1] + b[0] * 0.3)).reverse();
    for (const [tx, ty] of tufos) {
      const luz = 0.47 - ty * 0.42 - tx * 0.24 + (rnd() - 0.5) * 0.16; const i = Math.max(1, Math.min(4, Math.floor(luz * 5.4)));
      const px = x + tx * (r - w * 0.4); const py = y + ty * (r - w * 0.4) * 0.88;
      bola(c, px + w * 0.16, py + w * 0.3, w, cores[i - 1], w * 0.86);
      bola(c, px, py, w * 0.92, cores[i], w * 0.74);
      for (let k = 0; k < 4; k++) { const a = 3.3 + k * 0.62; bola(c, px + Math.cos(a) * w * 0.52, py + Math.sin(a) * w * 0.4, w * 0.27, cores[i + 1], w * 0.2, a); }
    }
  }
  function arvore(tipo, n, estacao) {
    return peca(`arv|${tipo}|${n}|${estacao}`, [-58, -136, 64, 18], (c) => {
      const rnd = sorteio(n * 97 + tipo.length); const E = ESTACAO[estacao];
      if (tipo === 'pinheiro') {
        const cores = estacao === 'inverno' ? E.copa : PINHO;
        ret(c, -5, -18, 10, 20, degrade(c, -5, 0, 5, 0, '#a05a3c', '#4c2444'));
        for (let k = 0; k < 6; k++) {
          const y = -12 - k * 17; const w = 35 - k * 5.2;
          // saia de galhos: pontas caídas, escuras embaixo e claras em cima
          for (let i = -4; i <= 4; i++) { const x = (i / 4.4) * w; folha(c, x * 0.35, y - 20, 25 - Math.abs(i) * 1.4, 6, 3.14 - (i / 4.4) * 1.05, cores[0], false); }
          for (let i = -4; i <= 4; i++) { const x = (i / 4.4) * w; folha(c, x * 0.3, y - 22, 22 - Math.abs(i) * 1.4, 4.6, 3.14 - (i / 4.4) * 1.08, cores[i < -1 ? 3 : i < 2 ? 2 : 1], false); }
          for (let i = -3; i <= 1; i++) { const x = (i / 4.4) * w; folha(c, x * 0.3 - 1, y - 24, 14, 2.6, 3.14 - (i / 4.4) * 1.1, cores[i < 0 ? 4 : 3], false); }
        }
        folha(c, 0, -112, 15, 4, 0, cores[3], false); folha(c, -1, -112, 12, 2, 0, cores[5], false);
        return;
      }
      c.fillStyle = degrade(c, -10, 0, 10, 0, '#c07a4a', '#87473a', '#4c2444');
      c.fill(new Path2D('M-16 5Q-8 1 -7 -12L-7 -34L-22 -56L-14 -60L-2 -42L5 -62L12 -60L7 -36Q7 -10 16 5Q7 2 3 6Q-5 1 -16 5Z'));
      for (let i = 0; i < 5; i++) curva(c, `M${-5 + i * 2.6} ${-3 - i * 2}q1.4 -10 0 -21`, i % 2 ? '#552a40' : '#d99a63', 1.3);
      const cores = tipo === 'ipe' ? E.ipe : E.copa;
      const bases = [[0, -76, 38], [-26, -64, 22], [27, -63, 22], [-15, -92, 25], [17, -91, 24], [1, -58, 24]];
      for (const [x, y, r] of bases) bola(c, x, y + 2, r, cores[0], r * 0.88);
      // três massas de folhas, a de cima por último, para a copa ter relevo
      copa(c, 0, -60, 31, cores.map((_, i) => cores[Math.max(0, i - 1)]), rnd, 30);
      copa(c, -24, -66, 23, cores, rnd, 24); copa(c, 25, -65, 22, cores.map((_, i) => cores[Math.max(0, i - 1)]), rnd, 24); copa(c, 1, -89, 31, cores, rnd, 40);
      if (tipo === 'fruta' && estacao !== 'inverno') for (let i = 0; i < 15; i++) { const a = i * 2.4; const d = Math.sqrt((i + 0.6) / 15) * 37; const x = Math.cos(a) * d; const y = -75 + Math.sin(a) * d * 0.8; bola(c, x + 0.6, y + 1, 4.8, '#8c1f3a'); bola(c, x, y, 4.2, '#ff6a24'); bola(c, x - 1.3, y - 1.5, 1.6, '#ffe08a'); }
    }, { sombra: sombraOval(42, 14, 10, 3) });
  }
  function moita(n, estacao, florida) {
    return peca(`moita|${n}|${estacao}|${florida}`, [-32, -40, 34, 12], (c) => {
      const rnd = sorteio(n * 13 + 1); const E = ESTACAO[estacao];
      for (const [x, y, r] of [[-13, -9, 13], [13, -9, 13], [0, -16, 17]]) { bola(c, x, y + 1, r, E.copa[0], r * 0.86); copa(c, x, y, r, E.copa, rnd, 15); }
      if (florida && E.flores) for (let i = 0; i < 11; i++) { const a = i * 2.4; const d = Math.sqrt((i + 0.5) / 11); florzinha(c, Math.cos(a) * d * 22, -13 + Math.sin(a) * d * 13, 3.6, ['#ff6fa8', '#ffffff', '#ffd42e', '#c58bff'][n % 4]); }
    }, { sombra: sombraOval(27, 9, 4, 1) });
  }
  function florzinha(c, x, y, r, cor) {
    bola(c, x + 0.5, y + 0.9, r * 1.15, escura(cor, 0.45), r);
    for (let k = 0; k < 5; k++) bola(c, x + Math.cos(k * 1.256 - 1.57) * r * 0.72, y + Math.sin(k * 1.256 - 1.57) * r * 0.62, r * 0.56, k > 2 || !k ? clara(cor, 0.4) : cor);
    bola(c, x, y, r * 0.42, cor === '#ffd42e' ? '#e0671c' : '#ffd42e');
  }
  function flores(n) {
    return peca(`flores|${n}`, [-26, -26, 26, 10], (c) => {
      const rnd = sorteio(n * 7 + 9); const cores = [['#ff5d9b', '#ffa6d0'], ['#ffd42e', '#ffffff'], ['#a56bff', '#e5a5ff'], ['#ff5a3d', '#ffa53d']][n % 4];
      const pes = Array.from({ length: 9 }, (_, i) => [(i - 4) * 4.6 + (rnd() - 0.5) * 4, (rnd() - 0.5) * 12]).sort((a, b) => a[1] - b[1]);
      for (const [x, y] of pes) { folha(c, x, y + 1, 8, 3, -1, '#1c7350', false); folha(c, x, y + 1, 8, 3, 1, '#3f9f3e', false); folha(c, x, y + 1, 7, 2.4, 0.1, '#8fd046', false); }
      for (const [x, y] of pes) { const h = 7 + rnd() * 7; risco(c, [[x, y], [x, y - h]], '#1c7350', 1.4); florzinha(c, x, y - h, 4.1, cores[Math.floor(rnd() * 2)]); }
    }, { contorno: 0.8, sombra: sombraOval(22, 6, 2, 1) });
  }
  function pedra(n, k = 1) {
    return peca(`pedra|${n}|${k}`, [-26 * k, -28 * k, 28 * k, 11 * k], (c) => {
      c.scale(k, k); const rnd = sorteio(n * 41 + 2);
      const topo = -14 - rnd() * 7; const w = 14 + rnd() * 5;
      const p = [[-w, 2], [-w - 2, -6], [-w * 0.55, topo + 3], [rnd() * 6 - 3, topo], [w * 0.62, topo + 5], [w + 1, -5], [w * 0.8, 3], [0, 6]]; const meio = [w * 0.12, -7];
      poli(c, p, '#8d9bc4'); poli(c, [p[1], p[2], [-w * 0.3, -6], [-w * 0.45, 4], p[0]], '#b4c3dd');
      poli(c, [p[2], p[3], p[4], meio, [-w * 0.3, -6]], '#e4eef6'); poli(c, [p[2], p[3], [p[3][0], topo + 4], [-w * 0.35, -9]], '#ffffff'); poli(c, [p[4], p[5], p[6], [w * 0.3, 5], meio], '#5f6698');
      for (let i = 0; i < 5; i++) bola(c, -w * 0.8 + i * w * 0.35, 3 + (i % 2), 3, i % 2 ? '#63b648' : '#2d8449', 1.8);
    }, { sombra: sombraOval(20 * k, 7 * k, 3, 1) });
  }
  function toco() {
    return peca('toco', [-22, -22, 24, 9], (c) => {
      c.fillStyle = degrade(c, -13, 0, 13, 0, '#a87343', '#5f3a20'); c.fill(new Path2D('M-12 -12L-13 -1Q-20 3 -17 5Q-8 3 0 6Q10 3 17 5Q18 1 13 -1L12 -12Z'));
      for (let i = -8; i < 10; i += 4) risco(c, [[i, -8], [i, 2]], 'rgba(50,25,10,.4)', 1);
      bola(c, 0, -12, 12.5, '#e2b67c', 6); for (const r of [9, 6, 3]) { c.beginPath(); c.ellipse(0, -12, r, r * 0.48, 0, 0, 7); c.strokeStyle = '#a8713c'; c.lineWidth = 0.9; c.stroke(); }
      bola(c, 13, -2, 4, '#e04a35', 2.8); bola(c, 12, -3, 1, '#fff');
    }, { sombra: sombraOval(17, 5, 3, 1) });
  }

  // ---- construções isométricas ----
  // Paredes: esq vai da quina esquerda à da frente; dir vai da frente à direita. a = distância na parede, b = altura (negativa).
  const P3 = (u, v, z) => [u - v, (u + v) / 2 - z];
  function parede(c, lado, L, W, desenho) {
    c.save();
    if (lado === 'esq') c.transform(1, 0.5, 0, 1, -L / 2 - W / 2, (-L / 2 + W / 2) / 2);
    else c.transform(1, -0.5, 0, 1, L / 2 - W / 2, (L / 2 + W / 2) / 2);
    desenho(c); c.restore();
  }
  function tabuas(c, w, h, cor, passo = 8) {
    ret(c, 0, -h, w, h, cor); ret(c, 0, -h, w, 5, escura(cor, 0.34)); // sombra do beiral
    for (let x = 0, i = 0; x < w; x += passo, i++) { if (i % 3 === 1) ret(c, x, -h + 5, passo, h - 5, escura(cor, 0.08)); ret(c, x, -h, 1.5, h, escura(cor, 0.42)); ret(c, x + 1.5, -h + 5, 1.5, h - 5, clara(cor, 0.24)); if (i % 2) ret(c, x + 4, -h * (0.3 + (i % 5) * 0.12), 2, 1.6, escura(cor, 0.4)); }
    ret(c, 0, -2.4, w, 2.4, escura(cor, 0.4));
  }
  // Telhado de duas águas com a cumeeira ao longo de u. telha pinta a água da frente em coordenadas retas.
  function telhado(c, L, W, H, R, aba, cor, corEmpena) {
    const l = L / 2 + aba; const w = W / 2 + aba; const baixa = (aba * R) / (W / 2);
    // empena da direita
    poli(c, [P3(L / 2, W / 2, H), P3(L / 2, -W / 2, H), P3(L / 2, 0, H + R)], corEmpena);
    // água de trás, só a beirada
    poli(c, [P3(-l, 0, H + R), P3(l, 0, H + R), P3(l, -w, H - baixa), P3(-l, -w, H - baixa)], escura(cor, 0.4));
    // beiral da empena
    risco(c, [P3(l, w, H - baixa), P3(l, 0, H + R), P3(l, -w, H - baixa)], escura(cor, 0.35), 4.6);
    const [ox, oy] = P3(-l, 0, H + R); const fundo = Math.hypot(w, w / 2 + R + baixa);
    c.save(); c.transform(1, 0.5, -w / fundo, (w / 2 + R + baixa) / fundo, ox, oy);
    ret(c, 0, 0, l * 2, fundo, degrade(c, 0, 0, 0, fundo, clara(cor, 0.16), cor, escura(cor, 0.16)));
    // telhas em fileiras: borda escura embaixo, luz em cima e algumas de outro tom
    const linhas = Math.round(fundo / 8); const h = fundo / linhas; const rnd = sorteio(Math.round(L * 3 + W)); const q = 9;
    for (let j = 0; j < linhas; j++) {
      const base = mistura(clara(cor, 0.16), escura(cor, 0.2), j / linhas);
      for (let i = -1; i < (l * 2) / q; i++) {
        const x0 = Math.max(0, i * q + (j % 2) * q * 0.5); const x1 = Math.min(l * 2, (i + 1) * q + (j % 2) * q * 0.5); if (x1 <= x0) continue;
        const s = rnd(); ret(c, x0, j * h, x1 - x0, h, s < 0.16 ? clara(base, 0.22) : s < 0.34 ? escura(base, 0.14) : base);
        ret(c, x0, j * h + 1, x1 - x0, 1.6, clara(base, 0.32)); ret(c, x1 - 1.3, j * h, 1.3, h, escura(base, 0.4));
      }
      ret(c, 0, (j + 1) * h - 1.9, l * 2, 1.9, escura(base, 0.5));
    }
    c.restore();
    risco(c, [P3(-l, 0, H + R), P3(l, 0, H + R)], clara(cor, 0.22), 5.4); risco(c, [P3(-l, 0, H + R + 1.8), P3(l, 0, H + R + 1.8)], clara(cor, 0.62), 1.6);
    risco(c, [P3(-l, w, H - baixa), P3(l, w, H - baixa)], escura(cor, 0.55), 3);
  }
  function janela(c, x, y, w, h, noite, moldura = '#fff3d8') {
    ret(c, x - 3, y - 3, w + 6, h + 6, escura(moldura, 0.55)); ret(c, x - 2, y - 2, w + 4, h + 4, moldura);
    ret(c, x, y, w, h, noite ? '#ffc545' : '#3f9fe0'); ret(c, x, y, w, h * 0.45, noite ? '#ffeb96' : '#8fe0ff');
    if (!noite) { poli(c, [[x + 1, y + h - 1], [x + w * 0.6, y], [x + w * 0.85, y], [x + w * 0.3, y + h - 1]], 'rgba(255,255,255,.55)'); }
    ret(c, x + w / 2 - 0.9, y, 1.8, h, moldura); ret(c, x, y + h / 2 - 0.9, w, 1.8, moldura);
    ret(c, x - 4, y + h + 2, w + 8, 5, '#8a4430'); ret(c, x - 4, y + h + 2, w + 8, 1.5, '#d98a52');
    for (let i = 0; i < 4; i++) { const fx = x - 1 + (i * (w + 2)) / 3; bola(c, fx, y + h + 1, 3, '#24893f', 2.4); florzinha(c, fx, y + h - 1, 2.6, i % 2 ? '#ff5d9b' : '#ffd42e'); }
  }
  const paralelo = (L, W, dx = 16) => (c) => poli(c, [[-L / 2 - W / 2 - 3, (-L + W) / 4], [L / 2 - W / 2, (L + W) / 4 + 4], [L / 2 + W / 2 + dx, (L - W) / 4 + 3], [dx, -(L + W) / 4]], c.fillStyle);

  function casa(noite) {
    const L = 100; const W = 78; const H = 46;
    return peca(`casa|${noite}`, [-116, -150, 126, 72], (c) => {
      // tijolos aparentes sobre base de pedra
      const tijolo = (w, cor) => {
        ret(c, 0, -H, w, H, cor);
        for (let j = 0; j < 8; j++) { ret(c, 0, -H + j * 5.6, w, 1.1, escura(cor, 0.3)); for (let i = 0; i < w / 11 + 1; i++) { const x = i * 11 + (j % 2) * 5.5; if (x < w) ret(c, x, -H + j * 5.6, 1.1, 5.6, escura(cor, 0.3)); if ((i * 7 + j * 3) % 5 === 0 && x + 10 < w) ret(c, x + 1.1, -H + j * 5.6 + 1.1, 9.9, 4.5, clara(cor, 0.2)); if ((i * 5 + j * 4) % 7 === 0 && x + 10 < w) ret(c, x + 1.1, -H + j * 5.6 + 1.1, 9.9, 4.5, escura(cor, 0.13)); } }
        ret(c, 0, -H, w, 6, escura(cor, 0.42));
        ret(c, 0, -10, w, 10, '#6e7099'); for (let i = 0; i < w; i += 11) { ret(c, i + 1, -9, 9, 4, '#b9c1dc'); ret(c, i - 4.5, -4.4, 9, 3.6, '#9499bf'); }
      };
      parede(c, 'esq', L, W, () => {
        tijolo(L, '#f0a45c');
        ret(c, 38, -39, 24, 39, '#5c2a4a'); ret(c, 40, -37, 20, 37, '#fff3d8'); ret(c, 42, -35, 16, 35, '#a53ac0'); for (const x of [47, 52]) ret(c, x, -35, 1.4, 35, '#6d2290'); ret(c, 43.6, -32, 13, 10, noite ? '#ffcf5a' : '#8fe0ff'); ret(c, 49.4, -32, 1.6, 10, '#fff3d8'); bola(c, 55, -16, 1.8, '#ffd42e');
        janela(c, 11, -34, 17, 17, noite); janela(c, 73, -34, 17, 17, noite);
      });
      parede(c, 'dir', L, W, () => { tijolo(W, '#c9684f'); janela(c, 14, -34, 17, 17, noite); janela(c, 47, -34, 17, 17, noite); });
      telhado(c, L, W, H, 40, 10, '#1f9c8c', '#c9684f');
      parede(c, 'dir', L, W, () => { bola(c, W / 2, -H - 13, 9, '#5c2a4a'); bola(c, W / 2, -H - 13, 7.6, '#fff3d8'); bola(c, W / 2, -H - 13, 5.4, noite ? '#ffcf5a' : '#62c0f0'); ret(c, W / 2 - 0.9, -H - 18, 1.8, 10, '#fff3d8'); ret(c, W / 2 - 5, -H - 14, 10, 1.8, '#fff3d8'); });
      // alpendre sobre a porta
      const alp = (u, v, z) => P3(u, v, z); poli(c, [alp(-16, W / 2, 47), alp(18, W / 2, 47), alp(20, W / 2 + 16, 38), alp(-18, W / 2 + 16, 38)], '#27b39d'); poli(c, [alp(-18, W / 2 + 16, 38), alp(20, W / 2 + 16, 38), alp(20, W / 2 + 16, 35), alp(-18, W / 2 + 16, 35)], '#125a6a'); for (const v of [5, 10]) risco(c, [alp(-17, W / 2 + v, 47 - v * 0.56), alp(19, W / 2 + v, 47 - v * 0.56)], '#17777a', 1.4);
      for (const u of [-15, 17]) { const [x, y] = alp(u, W / 2 + 14, 0); ret(c, x - 1.8, y - 36, 3.6, 36, '#fff3d8'); ret(c, x + 0.6, y - 36, 1.2, 36, '#c9a88c'); }
      // chaminé
      const [x, y] = P3(26, -8, H + 32); ret(c, x - 8, y - 24, 9, 32, '#ee7f4a'); ret(c, x + 1, y - 24, 8, 27, '#a83c44'); for (let i = 0; i < 6; i++) { ret(c, x - 8, y - 20 + i * 5.2, 9, 1.2, '#a83c44'); ret(c, x + 1, y - 20 + i * 5.2, 8, 1.2, '#6d2340'); } poli(c, [[x - 11, y - 25], [x + 1, y - 20], [x + 12, y - 25], [x + 1, y - 31]], '#ffe0b0'); poli(c, [[x - 11, y - 25], [x + 1, y - 20], [x + 1, y - 17], [x - 11, y - 22]], '#c98a6a'); poli(c, [[x - 5, y - 25.4], [x + 1, y - 23], [x + 6, y - 25.4], [x + 1, y - 28]], '#2b1433');
      // degraus
      for (const [z, o, cor] of [[0, 11, '#8a90b8'], [3, 5, '#c5cce3']]) { const [a, b, d, e] = [P3(-13, W / 2 + 8 + o, z), P3(15, W / 2 + 8 + o, z), P3(15, W / 2, z), P3(-13, W / 2, z)]; poli(c, [a, b, d, e], cor); poli(c, [a, b, [b[0], b[1] + 3], [a[0], a[1] + 3]], '#5f6698'); }
      // vasos ao lado da porta
      for (const u of [-24, 27]) { const [vx, vy] = P3(u, W / 2 + 7, 0); ret(c, vx - 4, vy - 7, 8, 8, '#d9593a'); ret(c, vx - 5, vy - 8, 10, 2.6, '#f28a55'); bola(c, vx, vy - 12, 6.4, '#176552', 5); bola(c, vx - 1, vy - 13, 5, '#55ad36', 4); florzinha(c, vx - 3, vy - 15, 3, '#ff6fa8'); florzinha(c, vx + 3, vy - 13, 3, '#c58bff'); }
    }, { sombra: paralelo(L, W, 26) });
  }
  function celeiro() {
    const L = 86; const W = 84; const H = 48;
    return peca('celeiro', [-106, -156, 118, 64], (c) => {
      parede(c, 'esq', L, W, () => { tabuas(c, L, H, '#e03a3c'); ret(c, 0, -7, L, 7, '#6e7099'); for (let i = 0; i < L; i += 12) ret(c, i + 1, -6, 10, 4, '#b9c1dc'); for (const x of [14, 56]) { ret(c, x, -34, 16, 14, '#fff'); ret(c, x + 2, -32, 12, 10, '#3a1a48'); risco(c, [[x + 2, -32], [x + 14, -22]], '#fff', 1.6); risco(c, [[x + 14, -32], [x + 2, -22]], '#fff', 1.6); } });
      parede(c, 'dir', L, W, () => {
        tabuas(c, W, H, '#ac2146');
        c.beginPath(); c.moveTo(0, -H); c.lineTo(W / 2, -H - 46); c.lineTo(W, -H); c.fillStyle = '#ac2146'; c.fill();
        c.save(); c.clip(); for (let x = 7; x < W; x += 7) ret(c, x, -H - 46, 1.5, 46, '#741640'); c.restore();
      });
      telhado(c, L, W, H, 46, 9, '#40479c', 'rgba(0,0,0,0)');
      parede(c, 'dir', L, W, () => {
        ret(c, 20, -42, 44, 42, '#fff'); ret(c, 23, -39, 18, 39, '#c92c3c'); ret(c, 43, -39, 18, 39, '#c92c3c');
        for (const x of [23, 43]) { risco(c, [[x + 1, -38], [x + 17, -1]], '#fff', 2.6); risco(c, [[x + 17, -38], [x + 1, -1]], '#fff', 2.6); }
        ret(c, 33, -H - 23, 18, 18, '#fff'); ret(c, 35, -H - 21, 14, 14, '#3a1a48'); for (let i = 0; i < 11; i++) risco(c, [[36 + i * 1.2, -H - 8], [35 + i * 1.4, -H - 13 - (i % 3)]], i % 2 ? '#f2c040' : '#d99a22', 1.6);
      });
    }, { sombra: paralelo(L, W, 28) });
  }
  function galinheiro() {
    const L = 40; const W = 36; const H = 20;
    return peca('galinheiro', [-52, -66, 60, 32], (c) => {
      parede(c, 'esq', L, W, () => { tabuas(c, L, H, '#a56be0', 5); ret(c, 13, -15, 14, 15, '#fff'); c.beginPath(); c.arc(20, -8, 5, 3.14, 0); c.lineTo(25, 0); c.lineTo(15, 0); c.fillStyle = '#4a2418'; c.fill(); });
      parede(c, 'dir', L, W, () => { tabuas(c, W, H, '#7440b8', 5); bola(c, W / 2, -10, 5, '#fff'); bola(c, W / 2, -10, 3.4, '#4a2418'); });
      telhado(c, L, W, H, 18, 5, '#ec4488', '#7440b8');
    }, { sombra: paralelo(L, W, 12) });
  }
  function barraca() {
    const L = 64; const W = 34;
    return peca('barraca', [-66, -112, 74, 36], (c) => {
      const poste = (u, v) => { const [x, y] = P3(u, v, 0); ret(c, x - 1.7, y - 58, 3.4, 58, '#94602f'); ret(c, x - 1.7, y - 58, 1.2, 58, '#c98f55'); };
      poste(-L / 2, -W / 2); poste(L / 2, -W / 2);
      parede(c, 'esq', L, W, () => tabuas(c, L, 20, '#c98a4b', 6)); parede(c, 'dir', L, W, () => tabuas(c, W, 20, '#a46a33', 6));
      poli(c, [P3(-L / 2, W / 2, 20), P3(L / 2, W / 2, 20), P3(L / 2, -W / 2, 20), P3(-L / 2, -W / 2, 20)], '#dba765');
      const rnd = sorteio(8);
      [['#e8301f', '#ff8a6a'], ['#ffc81f', '#fff0a0'], ['#f07d16', '#ffc078'], ['#6cba45', '#c4ee8c']].forEach(([cor, luz], i) => {
        const u = -L / 2 + 9 + i * 15.4;
        poli(c, [P3(u - 6, 12, 21), P3(u + 6, 12, 21), P3(u + 6, -8, 23), P3(u - 6, -8, 23)], '#8c5a2c');
        for (let k = 0; k < 13; k++) { const [x, y] = P3(u - 5 + rnd() * 10, -7 + k * 1.5, 25); bola(c, x, y, 2.8, volume(c, x, y, 3, luz, cor, escura(cor, 0.3))); }
      });
      poste(-L / 2, W / 2); poste(L / 2, W / 2);
      // toldo listrado, inclinado para a frente
      const n = 8;
      for (let i = 0; i < n; i++) {
        const u0 = -L / 2 - 6 + (i * (L + 12)) / n; const u1 = u0 + (L + 12) / n; const cor = i % 2 ? '#fff8ea' : '#db3527';
        poli(c, [P3(u0, -W / 2 - 2, 74), P3(u1, -W / 2 - 2, 74), P3(u1, W / 2 + 8, 52), P3(u0, W / 2 + 8, 52)], cor);
        const [ax, ay] = P3(u0, W / 2 + 8, 52); const [bx, by] = P3(u1, W / 2 + 8, 52);
        c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.lineTo(bx, by + 6); c.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + 13, ax, ay + 6); c.fillStyle = escura(cor, 0.12); c.fill();
      }
      poli(c, [P3(L / 2 + 6, -W / 2 - 2, 74), P3(L / 2 + 6, W / 2 + 8, 52), P3(L / 2 + 6, W / 2 + 8, 46), P3(L / 2 + 6, -W / 2 - 2, 68)], '#a3241a');
    }, { sombra: paralelo(L, W, 14) });
  }
  function poco() {
    return peca('poco', [-32, -66, 34, 18], (c) => {
      c.fillStyle = degrade(c, -20, 0, 20, 0, '#b9c1dc', '#8a90b8', '#54588c'); c.fill(new Path2D('M-20 -16V2A20 10 0 0 0 20 2V-16Z'));
      for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const a = 0.25 + (i + (j % 2) * 0.5) * 0.5; if (a < 3) curva(c, `M${Math.cos(a) * 20} ${-12 + j * 6 + Math.sin(a) * 10}v5`, 'rgba(50,50,60,.5)', 1); }
      for (const y of [-10, -4]) { c.beginPath(); c.ellipse(0, y, 20, 10, 0, 0, 3.14); c.strokeStyle = 'rgba(50,50,60,.45)'; c.lineWidth = 1; c.stroke(); }
      bola(c, 0, -16, 21, '#dbe4f4', 10.5); bola(c, 0, -16, 15.5, '#17486c', 7.4); bola(c, -3, -14.6, 9, '#3a87b8', 3.4);
      for (const x of [-17, 17]) { ret(c, x - 2, -50, 4, 34, '#8f5c30'); ret(c, x - 2, -50, 1.3, 34, '#c98f55'); }
      risco(c, [[-17, -40], [17, -40]], '#6d4322', 3); risco(c, [[2, -40], [2, -24]], '#ead2a0', 1.2); ret(c, -2, -26, 8, 8, '#a8713c'); ret(c, -2, -24, 8, 1.4, '#5c5f66');
      poli(c, [[-29, -46], [0, -64], [29, -46], [0, -34]], '#2c55b8'); poli(c, [[-29, -46], [0, -64], [0, -34]], '#4b8df0'); for (const k of [0.3, 0.6]) { risco(c, [[-29 + 29 * k, -46 - 18 * k], [-29 + 29 * k + 26 * (1 - k) + 0, -46 - 18 * k + 11 * (1 - k)]], '#2342a0', 1.4); } risco(c, [[-26, -46], [-1, -61]], '#a8d8ff', 1.8);
    }, { sombra: sombraOval(24, 11, 6, 4) });
  }
  function espantalho() {
    return peca('espantalho', [-34, -74, 36, 8], (c) => {
      risco(c, [[0, 2], [0, -50]], '#8f5c30', 4); risco(c, [[-24, -41], [24, -41]], '#8f5c30', 3.4);
      for (let i = 0; i < 9; i++) { risco(c, [[-23, -42 + (i % 3)], [-31, -45 + i]], i % 2 ? '#f2cd5c' : '#d9a22e', 1.3); risco(c, [[23, -42 + (i % 3)], [31, -45 + i]], i % 2 ? '#f2cd5c' : '#d9a22e', 1.3); }
      forma(c, 'M-24 -47H24L24 -36L11 -34L13 -12H-13L-11 -34L-24 -36Z', '#d8432f'); for (let x = -22; x < 24; x += 5) risco(c, [[x, -46], [x, -36]], 'rgba(90,15,10,.5)', 1.1); risco(c, [[-23, -41], [23, -41]], 'rgba(255,220,180,.5)', 1);
      forma(c, 'M-11 -34H11L14 -6H3L0 -18L-3 -6H-14Z', '#3f6ea8'); ret(c, -7, -44, 3, 12, '#3f6ea8'); ret(c, 4, -44, 3, 12, '#3f6ea8'); ret(c, -6, -30, 6, 6, '#e5b84c');
      bola(c, 0, -54, 10.5, volume(c, 0, -54, 11, '#ffe9b8', '#eccb88', '#c69a50')); bola(c, -4, -55, 1.6, TINTA); bola(c, 4, -55, 1.6, TINTA); curva(c, 'M-5 -50Q0 -46 5 -50M-3 -50v2M0 -49v2M3 -50v2', TINTA, 1);
      bola(c, 0, -60, 17, '#d49c33', 5); forma(c, 'M-10 -61Q-8 -73 2 -72Q9 -71 10 -61Q0 -57 -10 -61Z', '#f0c456'); ret(c, -9.6, -64, 19.4, 3, '#a82a55');
    }, { sombra: sombraOval(13, 4, 3, 2) });
  }
  function feno() {
    return peca('feno', [-34, -42, 36, 16], (c) => {
      const rnd = sorteio(6);
      forma(c, 'M-28 4Q-24 -36 0 -38Q24 -36 28 4Q0 16 -28 4Z', '#d99f2b');
      for (let i = 0; i < 190; i++) { const a = rnd() * 3.14; const r = rnd(); const x = Math.cos(a) * 27 * r; const y = 4 - Math.sin(a) * 40 * r; risco(c, [[x, y], [x + (rnd() - 0.5) * 6, y + 6 + rnd() * 3]], ['#ffe07a', '#f2c040', '#c98a1c', '#e8b236'][i % 4], 1.1); }
      risco(c, [[17, 8], [27, -34]], '#9a6535', 2.4); for (const d of [-4, 0, 4]) risco(c, [[27 + d, -34], [28 + d, -41]], '#8f979f', 1.2);
    }, { sombra: sombraOval(30, 9, 5, 4) });
  }
  // Um lance de cerca ao longo de u (dir = 1) ou de v (dir = -1), com 30 unidades de chão.
  function cerca(dir) {
    return peca(`cerca|${dir}`, [-22, -34, 22, 16], (c) => {
      const a = [-15, -7.5 * dir]; const b = [15, 7.5 * dir];
      for (const h of [7, 16]) {
        c.beginPath(); c.moveTo(a[0], a[1] - h); c.lineTo(b[0], b[1] - h); c.strokeStyle = '#8a4430'; c.lineWidth = 5; c.lineCap = 'butt'; c.stroke();
        c.beginPath(); c.moveTo(a[0], a[1] - h - 1); c.lineTo(b[0], b[1] - h - 1); c.strokeStyle = '#f2a45e'; c.lineWidth = 2.2; c.stroke();
      }
      const [x, y] = a; ret(c, x - 3.2, y - 22, 6.4, 24, degrade(c, x - 3, 0, x + 3, 0, '#f2a45e', '#b8623a', '#6d2f3c')); bola(c, x, y - 22, 3.4, '#ffd9a0', 2); bola(c, x, y + 2, 3.2, '#7c4d26', 1.6);
    }, { contorno: 1.1 });
  }
  function caixote() {
    return peca('caixote', [-20, -32, 22, 14], (c) => {
      const L = 22; const W = 16; parede(c, 'esq', L, W, () => { for (let i = 0; i < 3; i++) ret(c, 0, -14 + i * 5, L, 4.2, '#d39a5b'); ret(c, 0, -14, 3, 14, '#a8713c'); ret(c, L - 3, -14, 3, 14, '#a8713c'); });
      parede(c, 'dir', L, W, () => { for (let i = 0; i < 3; i++) ret(c, 0, -14 + i * 5, W, 4.2, '#a8713c'); });
      poli(c, [P3(-11, 8, 14), P3(11, 8, 14), P3(11, -8, 14), P3(-11, -8, 14)], '#5b3419');
      const rnd = sorteio(4); for (let i = 0; i < 16; i++) { const [x, y] = P3(-8 + rnd() * 16, -6 + i * 0.8, 15); const cor = ['#e8301f', '#ffc81f', '#6cba45'][i % 3]; bola(c, x, y, 3, volume(c, x, y, 3, clara(cor, 0.5), cor, escura(cor, 0.3))); }
    }, { sombra: sombraOval(19, 7, 4, 3) });
  }
  // Com a letra 0, a placa sai em branco: a cena escreve por cima, nítido.
  function placa(texto, letra = 1) {
    return peca(`placa|${texto}|${letra}`, [-46, -44, 46, 6], (c) => {
      c.font = "400 15px 'Jersey 15', sans-serif";
      const w = Math.max(26, Math.min(42, c.measureText(texto).width / 2 + 13));
      for (const x of [-w * 0.6, w * 0.6]) { ret(c, x - 2, -20, 4, 21, '#7c4d26'); ret(c, x - 2, -20, 1.4, 21, '#b98349'); }
      c.fillStyle = degrade(c, 0, -40, 0, -16, '#dba765', '#b97b42'); c.beginPath(); c.roundRect(-w, -40, w * 2, 25, 4); c.fill();
      for (const y of [-32, -24]) risco(c, [[-w + 4, y], [w - 4, y + 0.6]], 'rgba(90,50,20,.32)', 0.9); bola(c, -w + 4, -36, 1.2, '#6d4322'); bola(c, w - 4, -36, 1.2, '#6d4322');
      if (letra) { c.textAlign = 'center'; c.fillStyle = '#fff4d6'; c.strokeStyle = TINTA; c.lineWidth = 3; c.lineJoin = 'round'; c.strokeText(texto, 0, -23, w * 2 - 8); c.fillText(texto, 0, -23, w * 2 - 8); }
    }, { sombra: sombraOval(22, 5, 4, 1) });
  }

  // ---- enfeites grandes e miudezas ----
  function silo() {
    return peca('silo', [-30, -132, 36, 18], (c) => {
      c.fillStyle = degrade(c, -22, 0, 22, 0, '#e8f0fa', '#aebbdc', '#6b72a8'); c.fill(new Path2D('M-22 0V-88H22V0A22 11 0 0 1 -22 0Z'));
      for (let i = 0; i < 9; i++) { curva(c, `M-22 ${-6 - i * 10}A22 11 0 0 0 22 ${-6 - i * 10}`, '#565c96', 1.5); curva(c, `M-20 ${-4.4 - i * 10}A22 11 0 0 0 4 ${4.6 - i * 10}`, '#ffffff', 1.1); }
      c.fillStyle = degrade(c, -23, 0, 23, 0, '#ff9a4a', '#e8453c', '#9a1f50'); c.fill(new Path2D('M-24 -86C-22 -118 22 -118 24 -86A24 12 0 0 1 -24 -86Z')); for (const x of [-15, -5, 6, 15]) curva(c, `M0 -110Q${x * 1.1} -102 ${x} -76`, '#ffd06a', 1.8); bola(c, 0, -111, 4, '#ffd42e', 3);
      ret(c, 8, -70, 1.6, 74, '#3f447c'); ret(c, 14, -70, 1.6, 71, '#3f447c'); for (let i = 0; i < 12; i++) ret(c, 8, -66 + i * 6, 7, 1.4, '#3f447c');
    }, { sombra: sombraOval(30, 14, 8, 3) });
  }
  function moinho() {
    return peca('moinho', [-74, -172, 74, 22], (c) => {
      c.fillStyle = degrade(c, -30, 0, 30, 0, '#fff6e2', '#f2cfae', '#a87694'); c.fill(new Path2D('M-30 0L-22 -92H22L30 0A30 15 0 0 1 -30 0Z'));
      for (const [x, y, w] of [[-20, -20, 9], [6, -14, 9], [-12, -48, 8], [10, -56, 8], [-18, -72, 7], [12, -30, 8]]) { ret(c, x, y, w, 4, '#d9a58c'); ret(c, x, y, w, 1.4, '#ffffff'); }
      ret(c, -9, -27, 18, 38, '#6d2f3c'); ret(c, -7, -25, 14, 36, '#c8623a'); for (const x of [-3, 2]) ret(c, x, -25, 1.4, 36, '#7a3040'); bola(c, 4.5, -6, 1.6, '#ffd42e');
      for (const [x, y] of [[-11, -68], [8, -50]]) { ret(c, x - 1.6, y - 1.6, 11, 13, '#6d2f3c'); ret(c, x, y, 8, 10, '#5cb8f0'); ret(c, x, y, 8, 4, '#b8f0ff'); }
      c.fillStyle = degrade(c, -26, 0, 26, 0, '#ff6a5a', '#e0304a', '#8a1a52'); c.fill(new Path2D('M-27 -90Q0 -146 0 -136Q0 -146 27 -90A27 13 0 0 1 -27 -90Z')); for (let i = 1; i < 4; i++) curva(c, `M${-27 + i * 5.5} ${-90 - i * 11}A${27 - i * 5} 12 0 0 0 ${27 - i * 5.5} ${-90 - i * 11}`, '#8a1a52', 1.6);
      c.save(); c.translate(-4, -96); for (let k = 0; k < 4; k++) { c.save(); c.rotate(0.5 + k * 1.571); risco(c, [[0, 0], [0, -66]], '#7a3a34', 3.4); for (let i = 0; i < 6; i++) ret(c, 1.6, -64 + i * 9, 14, 1.8, '#c8743f'); ret(c, 14, -64, 2, 48, '#c8743f'); ret(c, 7.4, -64, 1.6, 48, '#f0a45c'); c.restore(); } bola(c, 0, 0, 5, '#5c2a3c'); bola(c, -1, -1, 2.6, '#ffd06a'); c.restore();
    }, { sombra: sombraOval(40, 18, 10, 4) });
  }
  function estufa() {
    const L = 78; const W = 40;
    return peca('estufa', [-66, -76, 74, 40], (c) => {
      const rnd = sorteio(12); poli(c, [P3(-L / 2, -W / 2, 0), P3(L / 2, -W / 2, 0), P3(L / 2, W / 2, 0), P3(-L / 2, W / 2, 0)], '#7a3a3a');
      for (let i = 0; i < 26; i++) { const [x, y] = P3(-34 + (i % 9) * 8.4, -12 + Math.floor(i / 9) * 12, 0); folha(c, x, y, 13 + rnd() * 9, 5, -0.5, '#1c7350', false); folha(c, x, y, 13 + rnd() * 9, 5, 0.5, '#55ad36', false); if (i % 3 === 0) florzinha(c, x, y - 17, 4.4, ['#ffd42e', '#ff5d9b'][i % 2]); }
      const arco = (u) => { const p = []; for (let i = 0; i <= 14; i++) { const a = (i / 14) * 3.1416; p.push(P3(u, Math.cos(a) * W / 2, Math.sin(a) * 40 + 8)); } return [P3(u, W / 2, 0), ...p, P3(u, -W / 2, 0)]; };
      const a0 = arco(-L / 2); const a1 = arco(L / 2);
      for (let i = 0; i < a0.length - 1; i++) poli(c, [a0[i], a1[i], a1[i + 1], a0[i + 1]], i < 5 ? 'rgba(120,215,255,.38)' : i < 9 ? 'rgba(220,250,255,.6)' : 'rgba(60,130,220,.25)');
      poli(c, a1, 'rgba(110,190,250,.42)');
      for (const i of [3, 8]) risco(c, [a0[i], a1[i]], '#ffffff', 1.6); risco(c, [a0[1], a1[1]], '#b8623a', 2.4);
      for (let k = 0; k < 5; k++) { const p = arco(-L / 2 + (k * L) / 4); risco(c, p, '#9a4a3c', 3.2); risco(c, p.map(([x, y]) => [x - 0.7, y - 0.8]), '#f2a06a', 1.3); }
      risco(c, [P3(L / 2, 8, 0), P3(L / 2, 8, 34), P3(L / 2, -8, 34), P3(L / 2, -8, 0)], '#9a4a3c', 2.4);
    }, { sombra: paralelo(L, W, 14) });
  }
  function trator() {
    return peca('trator', [-48, -70, 52, 22], (c) => {
      const roda = (x, y, r, w) => { bola(c, x + w, y, r * 0.86, '#1c1a3a', r); bola(c, x, y, r * 0.86, '#3a3a66', r); for (let i = 0; i < 12; i++) { const a = i * 0.524; bola(c, x + Math.cos(a) * r * 0.76, y + Math.sin(a) * r * 0.9, r * 0.13, '#6a6d9c'); } bola(c, x, y, r * 0.5, '#ffb52b', r * 0.58); bola(c, x - 1, y - 1, r * 0.3, '#fff0a0', r * 0.34); bola(c, x, y, r * 0.14, '#5c2a3c'); };
      roda(-22, -13, 15, 5); roda(25, -4, 10, 4);
      // capô, com quatro faces simples
      poli(c, [[2, -36], [22, -26], [40, -34], [20, -44]], '#6cc4ff'); poli(c, [[2, -36], [22, -26], [22, -8], [2, -18]], '#2f86e8'); poli(c, [[22, -26], [40, -34], [40, -17], [22, -8]], '#1c4fb0');
      for (let i = 0; i < 4; i++) risco(c, [[25 + i * 4, -25 - i * 1.8], [25 + i * 4, -12 - i * 1.8]], '#0f2f78', 1.6); risco(c, [[5, -32], [20, -24.6]], '#b8ecff', 1.8); bola(c, 25, -23, 2.4, '#fff0a0'); bola(c, 38, -29, 2.4, '#fff0a0');
      // cabine
      poli(c, [[-28, -30], [-4, -18], [10, -25], [-14, -37]], '#d8432f'); poli(c, [[-28, -30], [-4, -18], [-4, -10], [-28, -22]], '#ff7a3c');
      poli(c, [[-24, -56], [-5, -47], [-5, -20], [-26, -31]], '#8fe0ff'); poli(c, [[-5, -47], [8, -53], [9, -26], [-5, -20]], '#3f9fe0'); poli(c, [[-22, -36], [-12, -50], [-8, -48], [-18, -32]], 'rgba(255,255,255,.7)');
      for (const p of [[[-24, -56], [-26, -31]], [[-5, -47], [-5, -20]], [[8, -53], [9, -26]], [[-15, -52], [-16, -26]]]) risco(c, p, '#233c94', 2.4);
      poli(c, [[-28, -57], [-5, -46], [12, -54], [-11, -65]], '#ff9a4a'); poli(c, [[-28, -57], [-5, -46], [-5, -42], [-28, -53]], '#d8432f'); poli(c, [[-5, -46], [12, -54], [12, -50], [-5, -42]], '#9a1f40');
      c.beginPath(); c.arc(-21, -14, 19, 3.5, 5.6); c.strokeStyle = '#ff7a3c'; c.lineWidth = 5; c.stroke(); risco(c, [[14, -39], [14, -56]], '#54588c', 3); bola(c, 14, -56, 2.4, '#b9c1dc', 1.6);
      roda(-15, -9, 18, -3); roda(17, 2, 11, -2);
    }, { sombra: sombraOval(44, 15, 3, 3) });
  }
  function casinha() {
    const L = 26; const W = 26; const H = 15;
    return peca('casinha', [-38, -46, 42, 24], (c) => {
      parede(c, 'esq', L, W, () => tabuas(c, L, H, '#4b8df0', 6)); parede(c, 'dir', L, W, () => { tabuas(c, W, H, '#2c55b8', 6); c.beginPath(); c.arc(W / 2, -8, 6, 3.14, 0); c.lineTo(W / 2 + 6, 0); c.lineTo(W / 2 - 6, 0); c.fillStyle = '#2b1433'; c.fill(); c.strokeStyle = '#fff3d8'; c.lineWidth = 1.8; c.stroke(); });
      telhado(c, L, W, H, 13, 5, '#ec4488', '#2c55b8');
    }, { sombra: paralelo(L, W, 8) });
  }
  function barris() {
    return peca('barris', [-26, -34, 28, 16], (c) => {
      for (const [x, y] of [[-10, -4], [11, -2], [0, 6]]) { c.fillStyle = degrade(c, x - 9, 0, x + 9, 0, '#f2a45e', '#b8623a', '#6d2f3c'); c.fill(new Path2D(`M${x - 8} ${y - 20}Q${x - 12} ${y - 9} ${x - 8} ${y}Q${x} ${y + 5} ${x + 8} ${y}Q${x + 12} ${y - 9} ${x + 8} ${y - 20}Z`)); for (const d of [-15, -5]) curva(c, `M${x - 10} ${y + d}Q${x} ${y + d + 5} ${x + 10} ${y + d}`, '#54588c', 2.2); bola(c, x, y - 20, 8, '#5c2a3c', 3.6); bola(c, x, y - 19.6, 6, '#3f9fe0', 2.5); bola(c, x - 1.6, y - 20.2, 2.4, '#d3f4ff', 0.9); }
    }, { sombra: sombraOval(24, 9, 3, 3) });
  }
  function lenha() {
    return peca('lenha', [-32, -30, 34, 16], (c) => {
      const tora = (x, y) => { poli(c, [[x, y - 5], [x + 26, y - 18], [x + 28, y - 9], [x + 2, y + 5]], '#8a4430'); risco(c, [[x + 4, y - 5], [x + 24, y - 15]], '#d98a52', 1.8); risco(c, [[x + 6, y], [x + 26, y - 10]], '#5c2a3c', 1.4); bola(c, x, y, 5.4, '#7a3a34', 5.8); bola(c, x, y, 4.4, '#ffcf94', 4.8); bola(c, x, y, 2.4, '#d98a52', 2.6); bola(c, x, y, 1, '#ffcf94'); };
      for (const [x, y] of [[-22, -2], [-11, 4], [0, 10], [-16, -11], [-5, -5], [-10, -19]]) tora(x, y);
    }, { sombra: sombraOval(28, 10, 4, 3) });
  }
  function girassois(n) {
    return peca(`girassois|${n}`, [-30, -54, 30, 12], (c) => {
      const rnd = sorteio(n * 17 + 3); const pes = Array.from({ length: 6 }, (_, i) => [(i - 2.5) * 9, (i - 2.5) * -4.5 + (i % 2) * 4 + 2]).sort((a, b) => a[1] - b[1]);
      for (const [x, y] of pes) {
        const h = 27 + rnd() * 9; risco(c, [[x, y], [x + 1, y - h]], '#176552', 2.6); for (let k = 0; k < 4; k++) folha(c, x, y - 4 - k * 6, 12, 5, k % 2 ? 1.2 : -1.2, k % 2 ? '#55ad36' : '#24893f', false);
        for (let k = 0; k < 12; k++) folha(c, x + 1, y - h, 9, 3.2, k * 0.524, k % 2 ? '#ffb12a' : '#ffe14a', false); bola(c, x + 1, y - h, 4.4, '#6d2f3c'); bola(c, x, y - h - 1, 2, '#b8623a');
      }
    }, { contorno: 0.9, sombra: sombraOval(26, 9, 3, 1) });
  }
  function jardim(n) {
    return peca(`jardim|${n}`, [-38, -30, 38, 22], (c) => {
      const rnd = sorteio(n * 23 + 5); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; const x = Math.cos(a) * 31; const y = 2 + Math.sin(a) * 13; bola(c, x, y + 1, 5, '#54588c', 3.8); bola(c, x, y - 0.6, 4.6, '#a4aed0', 3.2); bola(c, x - 1, y - 1.8, 2.2, '#eaf1fb', 1.2); }
      bola(c, 0, 2, 27, '#5c2f3c', 10.5); const cores = [['#ff6fa8', '#ffb6d6'], ['#c58bff', '#ff6fa8'], ['#ffd42e', '#ff7a3c']][n % 3];
      const pes = Array.from({ length: 16 }, (_, i) => { const d = Math.sqrt((i + 0.5) / 16); return [Math.cos(i * 2.4) * d * 24, 2 + Math.sin(i * 2.4) * d * 8]; }).sort((a, b) => a[1] - b[1]);
      for (const [x, y] of pes) { folha(c, x, y, 9, 3.4, -0.8, '#1c7350', false); folha(c, x, y, 9, 3.4, 0.8, '#55ad36', false); florzinha(c, x, y - 8 - rnd() * 6, 4.6, cores[Math.floor(rnd() * 2)]); }
    }, { sombra: sombraOval(36, 15, 2, 4) });
  }
  function varal() {
    return peca('varal', [-52, -62, 52, 28], (c) => {
      for (const x of [-42, 42]) { const y = x * 0.5; ret(c, x - 2, y - 50, 4, 52, '#b8623a'); ret(c, x - 2, y - 50, 1.5, 52, '#ffcf94'); risco(c, [[x - 7, y - 47], [x + 7, y - 51]], '#b8623a', 3); }
      curva(c, 'M-42 -68Q0 -40 42 -26', '#fff3d8', 1.2); [['#ff5d7a', 16], ['#5cc8ff', 13], ['#ffd42e', 18], ['#8fe06a', 12], ['#c58bff', 16]].forEach(([cor, h], i) => { const x = -34 + i * 14; const y = -62 + i * 8.4 + (i === 2 ? 1 : 0); poli(c, [[x, y], [x + 11, y + 5.5], [x + 11, y + 5.5 + h], [x, y + h]], cor); poli(c, [[x + 7, y + 3.5], [x + 11, y + 5.5], [x + 11, y + 5.5 + h], [x + 7, y + 3.5 + h]], escura(cor, 0.24)); risco(c, [[x + 1, y + 4], [x + 7, y + 7]], clara(cor, 0.6), 1.6); });
    }, { sombra: (c) => { poli(c, [[-44, -22], [44, 22], [52, 20], [-36, -24]], c.fillStyle); } });
  }
  function banco() {
    return peca('banco', [-24, -28, 26, 14], (c) => { const q = (u, v, z) => P3(u, v, z); for (const [u, v] of [[-14, -5], [14, -5], [-14, 6], [14, 6]]) { const [x, y] = q(u, v, 0); ret(c, x - 1.6, y - 10, 3.2, 10, '#6d2f3c'); } poli(c, [q(-17, -7, 10), q(17, -7, 10), q(17, 8, 10), q(-17, 8, 10)], '#d98a52'); risco(c, [q(-17, 1, 10), q(17, 1, 10)], '#8a4430', 1.6); poli(c, [q(-17, 8, 10), q(17, 8, 10), q(17, 8, 7), q(-17, 8, 7)], '#8a4430'); poli(c, [q(-17, -7, 22), q(17, -7, 22), q(17, -7, 15), q(-17, -7, 15)], '#f2a45e'); }, { sombra: sombraOval(20, 8, 3, 3) });
  }
  function cogumelos(n) {
    return peca(`cogumelos|${n}`, [-16, -20, 18, 7], (c) => { for (const [x, y, r] of [[-7, 0, 5], [6, 1, 6.6], [0, 3, 4]]) { ret(c, x - 1.8, y - r * 1.5, 3.6, r * 1.5, '#ffe9cf'); c.beginPath(); c.ellipse(x, y - r * 1.3, r, r * 0.95, 0, 3.14, 0); c.fillStyle = n % 2 ? '#ff5a3d' : '#ff9a3c'; c.fill(); bola(c, x, y - r * 1.3, r, n % 2 ? '#b81f4a' : '#c4532c', r * 0.28); bola(c, x - r * 0.3, y - r * 1.75, r * 0.24, '#fff'); bola(c, x + r * 0.4, y - r * 1.6, r * 0.18, '#fff'); } }, { sombra: sombraOval(12, 4, 2, 1) });
  }
  function engradado(tipo) {
    return peca(`engradado|${tipo}`, [-26, -38, 28, 16], (c) => {
      const L = 28; const W = 20; const tab = (w, cor) => { for (let i = 0; i < 3; i++) { ret(c, 0, -14 + i * 5, w, 4.4, cor); ret(c, 0, -14 + i * 5, w, 1.4, clara(cor, 0.4)); } ret(c, 0, -14, 3, 15, escura(cor, 0.3)); ret(c, w - 3, -14, 3, 15, escura(cor, 0.3)); };
      parede(c, 'esq', L, W, () => { ret(c, 0, -14, L, 15, '#5c2a3c'); tab(L, '#e0904e'); }); parede(c, 'dir', L, W, () => { ret(c, 0, -14, W, 15, '#4c2444'); tab(W, '#a8543c'); });
      poli(c, [P3(-14, 10, 14), P3(14, 10, 14), P3(14, -10, 14), P3(-14, -10, 14)], '#4c2444');
      for (let v = 0; v < 2; v++) for (let u = 0; u < 3; u++) { const [x, y] = P3(-9 + u * 9, -5 + v * 9, 15); if (tipo === 'repolho') { bola(c, x, y - 1, 7, '#176552', 5.6); bola(c, x - 0.6, y - 2, 5.8, '#55ad36', 4.6); bola(c, x - 1, y - 3, 3.6, '#c8ee6a', 2.6); } else if (tipo === 'abobora') { bola(c, x, y - 1, 6.6, '#b8431c', 5.4); bola(c, x - 0.6, y - 1.6, 5.4, '#ff8416', 4.8); bola(c, x - 1.6, y - 2.6, 2, '#ffd06a', 2.6); ret(c, x - 1, y - 8, 2, 3, '#24893f'); } else { for (const g of [-0.7, 0, 0.7]) folha(c, x, y, 13, 4, g, g ? '#24893f' : '#8fd046', false); bola(c, x, y, 3.6, '#ff6a24', 3); } }
    }, { sombra: sombraOval(24, 9, 4, 3) });
  }
  function ovelha() {
    return peca('ovelha', [-28, -34, 28, 8], (c) => {
      for (const x of [-11, -5, 8, 13]) risco(c, [[x, -10], [x, -1]], '#4a3a5c', 3.6);
      for (const [x, y, r] of [[-14, -16, 8], [-6, -22, 9], [4, -22, 9], [11, -16, 8], [-8, -12, 9], [4, -11, 9]]) bola(c, x, y + 1.6, r, '#a99cc4', r * 0.9); for (const [x, y, r] of [[-14, -17, 7], [-6, -23, 8], [4, -23, 8], [10, -17, 7], [-2, -15, 9]]) bola(c, x, y, r, '#f4ecf4', r * 0.86); for (const [x, y] of [[-13, -20], [-5, -26], [5, -26], [-3, -18], [8, -19]]) curva(c, `M${x - 3} ${y}q3 -4 6 0`, '#ffffff', 2);
      bola(c, 18, -18, 5.6, '#5a4870', 7); bola(c, 12, -22, 4, '#5a4870', 2, 0.4); bola(c, 16, -25, 5, '#f4ecf4', 3.4); bola(c, 20, -19, 1.4, '#fff'); bola(c, 20.4, -19, 0.8, TINTA);
    }, { sombra: sombraOval(21, 7, 2, 0) });
  }
  function porco(passo) {
    const d = [0, 2, -2][passo];
    return peca(`porco|${passo}`, [-28, -30, 30, 8], (c) => {
      for (const x of [-12, -6, 7, 13]) risco(c, [[x, -8], [x + (x % 2 ? -d : d), -1]], x < 0 ? '#c4597a' : '#e8809a', 4.4); curva(c, 'M-20 -17q-6 -1 -4 -5q3 -2 3 2', '#e8809a', 2);
      bola(c, -2, -14, 19, '#d0607f', 11); bola(c, -3, -16, 17, '#ff9db0', 9); bola(c, -7, -19, 9, '#ffc9d0', 3.6); bola(c, -8, -10, 4, '#b84a70', 2.4);
      bola(c, 16, -16, 8.6, '#e8809a', 8); bola(c, 15, -18, 7, '#ffb0be', 6); forma(c, 'M9 -23L10 -30L16 -24ZM18 -25L24 -29L23 -21Z', '#d0607f'); bola(c, 23, -14, 4, '#ffc9d0', 4.4); bola(c, 22, -14, 0.9, '#a03a5c'); bola(c, 24.6, -14, 0.9, '#a03a5c'); bola(c, 17, -19, 1.4, TINTA, 1.8);
    }, { sombra: sombraOval(22, 7, 2, 0) });
  }
  function cocho(comida) {
    return peca(`cocho|${comida}`, [-26, -26, 28, 16], (c) => {
      const L = 34; const W = 14;
      parede(c, 'esq', L, W, () => { ret(c, 0, -10, L, 11, '#c98a4b'); ret(c, 0, -10, L, 2, '#f0bd7c'); ret(c, 0, -5, L, 1.4, '#94602f'); ret(c, 3, -10, 3, 12, '#94602f'); ret(c, L - 6, -10, 3, 12, '#94602f'); });
      parede(c, 'dir', L, W, () => { ret(c, 0, -10, W, 11, '#94602f'); ret(c, 0, -10, W, 2, '#c98a4b'); });
      poli(c, [P3(-L / 2, W / 2, 10), P3(L / 2, W / 2, 10), P3(L / 2, -W / 2, 10), P3(-L / 2, -W / 2, 10)], '#e0a862');
      poli(c, [P3(-L / 2 + 2.4, W / 2 - 2.4, 10), P3(L / 2 - 2.4, W / 2 - 2.4, 10), P3(L / 2 - 2.4, -W / 2 + 2.4, 10), P3(-L / 2 + 2.4, -W / 2 + 2.4, 10)], '#4c2444');
      const cores = { alface: ['#24893f', '#8fd046', '#d4f27a'], milho: ['#c9811c', '#ffc928', '#fff0a0'], tomate: ['#9c1f34', '#ee3b2e', '#ffa08a'] }[comida];
      if (cores) for (let i = 0; i < 6; i++) { const [x, y] = P3(-L / 2 + 5 + i * 4.8, i % 2 ? 1.6 : -1.6, 11); bola(c, x, y, 4.4, cores[0], 3.6); bola(c, x - 0.4, y - 0.8, 3.6, cores[1], 2.9); bola(c, x - 1.2, y - 1.8, 1.3, cores[2], 1); }
    }, { sombra: sombraOval(22, 8, 3, 3), contorno: 1 });
  }
  // O que fica no chão quando a criação termina a rodada.
  function produto(animal) {
    return peca(`produto|${animal}`, [-22, -34, 26, 12], (c) => {
      if (animal === 'galinha') {
        bola(c, 0, 0, 17, '#94602f', 7.4); bola(c, 0, -2, 15, '#5c2a3c', 5.6);
        for (const [x, y, cor] of [[-6, -5, '#fff8ee'], [1, -7, '#f0c9a0'], [7, -5, '#fff8ee'], [0, -3, '#fff8ee']]) { bola(c, x, y, 4.2, escura(cor, 0.22), 5.4); bola(c, x - 0.5, y - 0.6, 3.5, cor, 4.6); bola(c, x - 1.4, y - 2.4, 1, '#ffffff', 1.3); }
        for (let i = 0; i < 13; i++) { const x = -15 + i * 2.5; risco(c, [[x, 1 + (i % 3)], [x + (i % 2 ? 5 : -4), 5 - Math.abs(x) * 0.14]], i % 3 ? '#f2c040' : '#d99a22', 1.7); }
      } else if (animal === 'vaca') {
        for (const [x, y] of [[-7, -2], [8, 2]]) {
          ret(c, x - 7, y - 17, 14, 17, '#a4aed0'); bola(c, x, y, 7, '#7d86b0', 3); ret(c, x - 7, y - 17, 4, 17, '#eaf1fb'); ret(c, x + 3.6, y - 17, 3.4, 17, '#6e7099');
          ret(c, x - 7, y - 11, 14, 1.6, '#6e7099'); poli(c, [[x - 7, y - 17], [x + 7, y - 17], [x + 4, y - 22], [x - 4, y - 22]], '#c5cce3'); bola(c, x, y - 23, 5.6, '#6e7099', 2.8); bola(c, x, y - 24, 5, '#eaf1fb', 2.2); ret(c, x - 1.6, y - 28, 3.2, 3, '#a4aed0');
        }
      } else {
        for (const [x, y, r] of [[-9, 0, 6.4], [2, -4, 7.4], [10, 1, 6]]) { bola(c, x, y, r, '#2e1a26', r * 0.84); bola(c, x - 0.6, y - 0.8, r * 0.84, '#5a3a38', r * 0.68); for (const [dx, dy] of [[-0.45, -0.3], [0.05, -0.5], [0.4, -0.05], [-0.1, 0.1]]) bola(c, x + dx * r, y + dy * r, r * 0.17, '#a37a60', r * 0.14); }
        folha(c, 3, -10, 9, 3, 0.7, '#55ad36', false);
      }
    }, { sombra: sombraOval(19, 7, 2, 1), contorno: 1 });
  }
  function gato(cor) {
    return peca(`gato|${cor}`, [-16, -28, 16, 6], (c) => {
      curva(c, 'M-7 -2q-9 -1 -6 -10', cor, 3.2); forma(c, 'M-8 1Q-10 -12 0 -16L6 -14Q8 -4 7 1Z', cor); risco(c, [[-5, -9], [-1, -8]], escura(cor, 0.4), 1.6); risco(c, [[-6, -5], [-2, -4]], escura(cor, 0.4), 1.6); bola(c, 4, 0, 3, clara(cor, 0.6), 1.8);
      bola(c, 3, -18, 6.4, cor, 5.4); forma(c, 'M-3 -20L-3 -27L2 -22ZM4 -22L8 -27L9 -19Z', cor); bola(c, 1, -18.4, 1.4, '#8fe06a', 1.8); bola(c, 6, -18.4, 1.4, '#8fe06a', 1.8); bola(c, 1, -18.4, 0.6, TINTA, 1.6); bola(c, 6, -18.4, 0.6, TINTA, 1.6); bola(c, 3.6, -15.6, 2, clara(cor, 0.7), 1.3);
    }, { contorno: 1, sombra: sombraOval(11, 4, 1, 0) });
  }

  // ---- bichos: quadro 0 ou 1 alterna o passo ----
  function vaca(quadro, pasta) {
    return peca(`vaca|${quadro}|${pasta}`, [-34, -44, 40, 8], (c) => {
      const d = quadro ? 2.4 : -2.4;
      for (const [x, k, cor] of [[-14, d, '#d9d2c8'], [12, -d, '#d9d2c8'], [-9, -d, '#fff'], [17, d, '#fff']]) { risco(c, [[x, -14], [x + k, -1]], cor, 5); risco(c, [[x + k, -1.6], [x + k, 0]], TINTA, 5); }
      curva(c, `M-21 -28q-8 4 -6 ${14 + d}`, '#fff', 2.2); bola(c, -27, -13 + d, 2.4, TINTA, 3.4);
      bola(c, -1, -23, 22, volume(c, -1, -23, 25, '#ffffff', '#f7f3ec', '#c9c0b4'), 13);
      forma(c, 'M-16 -33Q-6 -39 -1 -32Q0 -24 -9 -22Q-19 -23 -16 -33ZM8 -35Q18 -33 17 -24Q10 -19 5 -26Q4 -33 8 -35Z', '#33231c'); bola(c, 1, -11, 5.4, '#f2a3ad', 3);
      c.save(); c.translate(22, -29); if (pasta) c.rotate(0.9);
      bola(c, -5, -8, 5, '#f2c4c4', 2.4, -0.5); bola(c, 9, -9, 5, '#f2c4c4', 2.4, 0.5); curva(c, 'M-3 -10q-3 -4 -1 -6M7 -11q3 -4 1 -6', '#e8d6a8', 2.2);
      bola(c, 2, -2, 8.6, '#fff', 9.6); forma(c, 'M3 -11Q11 -10 10 -1Q6 1 3 -4Z', '#33231c'); bola(c, 3.4, 5, 7, '#f7b3b8', 4.6); bola(c, 1.4, 5, 1, '#8f4a50'); bola(c, 6, 5, 1, '#8f4a50'); bola(c, -1.6, -3, 1.6, TINTA, 2.1); bola(c, 6.4, -3, 1.6, '#fff', 2.1); bola(c, 6.4, -2.6, 1.2, TINTA, 1.7);
      c.restore(); bola(c, 15, -19, 2.6, '#ffd42e', 3);
    }, { sombra: sombraOval(26, 7, 2, 0) });
  }
  function galinha(quadro, cor, bicando) {
    return peca(`gal|${quadro}|${cor}|${bicando}`, [-15, -27, 19, 5], (c) => {
      const d = quadro ? 2 : -2; risco(c, [[-1, -6], [-1 + d, 0]], '#e8951a', 1.6); risco(c, [[3, -6], [3 - d, 0]], '#e8951a', 1.6);
      forma(c, 'M-12 -19Q-15 -8 -5 -4Q7 -2 11 -11Q12 -17 8 -20Q3 -12 -5 -13Q-9 -14 -12 -19Z', degrade(c, 0, -20, 0, -3, clara(cor, 0.3), escura(cor, 0.12)));
      forma(c, 'M-8 -12Q-4 -6 4 -9Q3 -14 -2 -14Z', escura(cor, 0.2)); curva(c, 'M-6 -10q3 2 6 1M-4 -8q3 1 5 0', clara(cor, 0.5), 0.8);
      c.save(); c.translate(8, -13); if (bicando) { c.translate(3, 5); c.rotate(1.3); }
      bola(c, 0, -5, 4.6, cor, 6); forma(c, 'M-3 -10Q-4 -14 -1 -12Q0 -15 2 -12Q5 -13 3 -9Z', '#e02a26'); forma(c, 'M4 -7L9 -5L4 -3.4Z', '#f5a81c'); bola(c, 1.6, -6.4, 1, TINTA); bola(c, 4, -2, 1.4, '#e02a26', 2);
      c.restore();
    }, { sombra: sombraOval(10, 3, 1, 0), contorno: 0.7 });
  }
  function cachorro(quadro, sentado) {
    return peca(`cao|${quadro}|${sentado}`, [-24, -32, 28, 6], (c) => {
      const cor = '#dd9240'; const d = quadro ? 3 : -3;
      curva(c, `M-13 -14q-8 -3 -6 ${quadro ? -12 : -9}`, cor, 4);
      if (sentado) { forma(c, 'M-13 0Q-16 -12 -4 -16L8 -20L10 0Z', degrade(c, 0, -20, 0, 0, '#eba95a', '#c77c2e')); risco(c, [[6, -10], [8, -1]], cor, 4); bola(c, -7, -4, 6, '#d18536', 4); } else {
        for (const [x, k, t] of [[-9, d, '#b87430'], [8, -d, '#b87430'], [-6, -d, cor], [11, d, cor]]) risco(c, [[x, -9], [x + k * 0.7, -0.8]], t, 3.8);
        forma(c, 'M-14 -14Q-14 -20 -5 -19L10 -20Q15 -15 11 -8Q-4 -5 -12 -8Q-15 -10 -14 -14Z', degrade(c, 0, -20, 0, -6, '#eba95a', '#c77c2e')); forma(c, 'M4 -9Q10 -13 12 -11Q11 -6 5 -7Z', '#ffe9c8');
      }
      risco(c, [[6, -20], [13, -15]], '#d8322a', 2.6);
      bola(c, 12, -23, 7.4, volume(c, 12, -23, 9, '#f4bb72', cor, '#c27a2e'), 6.8); bola(c, 18, -20.6, 4.8, '#ffe9c8', 3.4); bola(c, 22, -22, 1.7, TINTA, 1.3); bola(c, 14, -24.4, 1.3, TINTA, 1.7); forma(c, 'M7 -29Q2 -28 4 -19Q8 -17 10 -23Z', '#9b5a22'); if (quadro) bola(c, 18.6, -17, 1.8, '#f2788a', 2.4);
    }, { sombra: sombraOval(17, 4.4, 1, 0), contorno: 0.8 });
  }
  function pato(quadro) {
    return peca(`pato|${quadro}`, [-14, -18, 16, 6], (c) => {
      bola(c, 0, 1.6, 12, 'rgba(255,255,255,.4)', 3); forma(c, 'M-11 -7Q-10 2 0 2Q9 2 9 -5Q3 -8 -3 -6Q-8 -5 -11 -7Z', '#fffdf5'); forma(c, 'M-6 -5Q-1 0 5 -3Q2 -7 -2 -6Z', '#e2ddcf');
      bola(c, 7, -10 + quadro * 0.5, 4.4, '#fffdf5'); forma(c, `M10 ${-11 + quadro * 0.5}l6 1.6l-6 2Z`, '#f5a01c'); bola(c, 8, -11.2 + quadro * 0.5, 0.9, TINTA);
    }, { contorno: 0.7 });
  }

  // ---- chão pintado de uma vez ----
  // Chapado de cor viva com manchas de borda seca, tufos de capim em grupo e florzinhas soltas.
  function grama(c, x0, y0, w, h, estacao, rnd) {
    const [base, luz, sombra, brilho] = ESTACAO[estacao].grama;
    c.fillStyle = base; c.fillRect(x0, y0, w, h);
    const mancha = (cor, n, t) => { c.fillStyle = cor; c.beginPath(); for (let i = 0; i < (w * h * n) / 1e5; i++) { const x = x0 + rnd() * w; const y = y0 + rnd() * h; for (let k = 0; k < 5; k++) { const px = x + (rnd() - 0.5) * t * 2; const py = y + (rnd() - 0.5) * t * 0.7; const r = t * (0.45 + rnd() * 0.5); c.moveTo(px + r, py); c.ellipse(px, py, r, r * 0.46, 0, 0, 7); } } c.fill(); };
    mancha(mistura(base, sombra, 0.5), 4, 44); mancha(mistura(base, luz, 0.6), 5, 30); mancha(luz, 4, 13);
    for (const [cor, dx] of [[sombra, 1.1], [brilho, 0]]) {
      const r = sorteio(91); c.beginPath();
      for (let i = 0; i < w * h * 0.0011; i++) { const x = x0 + r() * w + dx; const y = y0 + r() * h + dx * 0.6; const k = 5 + r() * 3; c.moveTo(x - 1, y); c.lineTo(x - 3.6, y - k * 0.7); c.moveTo(x, y); c.lineTo(x, y - k); c.moveTo(x + 1, y); c.lineTo(x + 3.6, y - k * 0.7); }
      c.strokeStyle = cor; c.lineWidth = dx ? 2.4 : 1.4; c.lineCap = 'round'; c.stroke();
    }
    if (ESTACAO[estacao].flores) for (let i = 0; i < w * h * 0.00016 * ESTACAO[estacao].flores; i++) { const x = x0 + rnd() * w; const y = y0 + rnd() * h; bola(c, x + 0.6, y + 1, 2.6, sombra, 2); bola(c, x, y, 2.3, ['#ffffff', '#ffe14a', '#ff9ccb'][i % 3], 1.8); bola(c, x, y, 0.9, '#ff9a2e', 0.8); }
  }
  // Mancha de terra com borda irregular e capim por cima da beirada. passos: pontos do contorno.
  function terreiro(c, pontos, cores, estacao, rnd, folga = 6) {
    const E = ESTACAO[estacao].grama;
    const borda = [];
    pontos.forEach(([x, y], i) => {
      const [bx, by] = pontos[(i + 1) % pontos.length]; const n = Math.max(1, Math.round(Math.hypot(bx - x, by - y) / 13));
      for (let k = 0; k < n; k++) borda.push([x + ((bx - x) * k) / n + (rnd() - 0.5) * folga, y + ((by - y) * k) / n + (rnd() - 0.5) * folga * 0.6]);
    });
    const traco = () => { c.beginPath(); borda.forEach(([x, y], i) => { const [nx, ny] = borda[(i + 1) % borda.length]; if (!i) c.moveTo((x + nx) / 2, (y + ny) / 2); else c.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2); }); const [a, b] = borda; c.quadraticCurveTo(...a, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); c.closePath(); };
    traco(); c.strokeStyle = escura(E[2], 0.25); c.lineWidth = 9; c.stroke();
    traco(); c.fillStyle = cores[0]; c.fill(); c.strokeStyle = cores[1]; c.lineWidth = 3.4; c.stroke();
    c.save(); traco(); c.clip();
    const xs = borda.map((p) => p[0]); const ys = borda.map((p) => p[1]); const x0 = Math.min(...xs); const y0 = Math.min(...ys); const w = Math.max(...xs) - x0; const h = Math.max(...ys) - y0;
    // poças de luz grandes e pedrinhas, em vez de granulado
    for (let i = 0; i < (w * h) / 900; i++) { const r = 7 + rnd() * 15; bola(c, x0 + rnd() * w, y0 + rnd() * h, r, cores[2], r * 0.42); }
    for (let i = 0; i < (w * h) / 1300; i++) { const x = x0 + rnd() * w; const y = y0 + rnd() * h; bola(c, x + 0.7, y + 1, 2.8, cores[1], 1.8); bola(c, x, y, 2.3, clara(cores[2], 0.5), 1.4); }
    c.restore();
    borda.forEach(([x, y], i) => { if (i % 2) return; const px = x + (rnd() - 0.5) * 6; const py = y + 2; for (const [dx, cor] of [[-3, E[2]], [3, E[0]], [0, E[3]]]) risco(c, [[px + dx * 0.4, py], [px + dx, py - 6 + Math.abs(dx) * 0.5]], cor, 1.9); });
  }
  function lago(c, cx, cy, rx, ry, rnd) {
    const margem = Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * 6.283; const k = 0.9 + rnd() * 0.18; return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]; });
    const traco = (k, dy = 0) => { c.beginPath(); margem.forEach(([x, y], i) => { const [nx, ny] = margem[(i + 1) % 22]; const f = (px, py) => [cx + (px - cx) * k, cy + (py - cy) * k + dy]; const m = f((x + nx) / 2, (y + ny) / 2); if (!i) c.moveTo(...m); else c.quadraticCurveTo(...f(x, y), ...m); }); const [a, b] = margem; c.quadraticCurveTo(cx + (a[0] - cx) * k, cy + (a[1] - cy) * k + dy, cx + ((a[0] + b[0]) / 2 - cx) * k, cy + ((a[1] + b[1]) / 2 - cy) * k + dy); c.closePath(); };
    traco(1.13); c.fillStyle = '#b0705a'; c.fill(); traco(1.07); c.fillStyle = '#ffcf94'; c.fill();
    traco(1); c.fillStyle = '#1d4fa8'; c.fill();
    c.save(); traco(1); c.clip();
    traco(0.98, 5); c.fillStyle = degrade(c, 0, cy - ry, 0, cy + ry, '#1f86e0', '#2fa4f2', '#5cc8ff'); c.fill();
    for (let i = 0; i < 70; i++) { const x = cx + (rnd() - 0.5) * rx * 2; const y = cy + (rnd() - 0.5) * ry * 2; curva(c, `M${x} ${y}q${5 + rnd() * 6} -3 ${12 + rnd() * 14} 0`, i % 3 ? '#a4e6ff' : '#1a70cc', 1.8); }
    for (let i = 0; i < 12; i++) {
      const a = rnd() * 6.28; const d = 0.35 + rnd() * 0.5; const x = cx + Math.cos(a) * rx * d; const y = cy + Math.sin(a) * ry * d; const r = 7 + rnd() * 5;
      bola(c, x + 1, y + 2, r, 'rgba(10,50,80,.35)', r * 0.5);
      c.beginPath(); c.ellipse(x, y, r, r * 0.52, 0, 0.5, 5.9); c.lineTo(x, y); c.fillStyle = i % 2 ? '#1f9a55' : '#74d04a'; c.fill(); c.strokeStyle = '#2f6d26'; c.lineWidth = 1; c.stroke();
      if (i % 3 === 0) for (let k = 0; k < 7; k++) folha(c, x, y - 1, 6, 2, -1.3 + k * 0.43, k % 2 ? '#ff9ac0' : '#ffd3e4', false);
    }
    c.restore();
    return margem;
  }

  // Fundo da historinha: céu, morros com capim pintado e o chão da frente.
  function paisagem(ceu, estacao, semente, { seco = '' } = {}) {
    const tela = novaTela(1000, 1200); const c = tela.getContext('2d'); const rnd = sorteio(semente);
    ret(c, 0, 0, 1000, 1200, degrade(c, 0, 0, 0, 640, ...ceu));
    for (const [d, k, tom] of [['M0 500C110 400 240 380 350 465C470 370 620 360 740 455C850 385 940 390 1000 440V1200H0Z', 0.45, '#8fb7c4'], ['M0 560C130 480 280 500 430 545C600 465 780 490 1000 560V1200H0Z', 0.2, '#a9c79a'], ['M0 640C200 598 520 622 1000 628V1200H0Z', 0, '#ffffff']]) {
      const forma2 = new Path2D(d); c.save(); c.clip(forma2); grama(c, 0, 330, 1000, 870, estacao, rnd);
      if (k) { c.globalAlpha = k; ret(c, 0, 0, 1000, 1200, tom); c.globalAlpha = 1; }
      if (seco) { c.globalCompositeOperation = 'multiply'; ret(c, 0, 0, 1000, 1200, seco); }
      c.restore(); c.strokeStyle = 'rgba(40,50,15,.45)'; c.lineWidth = 2.5; c.stroke(forma2);
    }
    return tela;
  }

  root.Pintura = { TINTA, MEIA, ESTACAO, ALTAS, sorteio, clara, escura, mistura, poli, bola, risco, curva, degrade, novaTela, contornar, pixelar, por, peca, losango, terra, plantacao, arvore, moita, flores, pedra, toco, casa, celeiro, galinheiro, barraca, poco, espantalho, feno, cerca, caixote, placa, silo, moinho, estufa, trator, casinha, barris, lenha, girassois, jardim, varal, banco, cogumelos, engradado, ovelha, porco, cocho, produto, gato, vaca, galinha, cachorro, pato, grama, terreiro, lago, paisagem };
})(globalThis);
