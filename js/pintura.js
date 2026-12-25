// Pinta em canvas tudo o que aparece na fazenda: chão, plantas, casas, árvores e bichos.
// A vista é isométrica: um ponto (u, v, z) do mundo cai em x = u - v, y = (u + v) / 2 - z.
// Cada peça é pintada uma vez, guardada, e depois só copiada para a tela.
(function (root) {
  'use strict';

  const TINTA = '#3b2212';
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
  const clara = (cor, k) => mistura(cor, '#ffffff', k);
  const escura = (cor, k) => mistura(cor, '#1a0d08', k);

  // Cor de cada variedade de semente: mistura a cor da planta com a do tempo que ela aprendeu.
  const TRACO = { sol: ['#ffd21f', 0.4], chuva: ['#1fa8c9', 0.42], seca: ['#c9622a', 0.45], geada: ['#a9d8ff', 0.55] };
  function tingir(variedade) {
    const tracos = variedade ? variedade.split('+') : [];
    return (cor) => tracos.reduce((c, t) => mistura(c, TRACO[t][0], TRACO[t][1] / tracos.length ** 0.4), cor);
  }

  const ESTACAO = {
    primavera: { grama: ['#86b93a', '#9ccc48', '#6fa32e', '#b3da5c'], copa: ['#2f7d2c', '#4b9e35', '#7cc447', '#b2e264'], ipe: ['#c98a00', '#f2b30f', '#ffd43b', '#fff09a'], flores: 1 },
    verao: { grama: ['#93b532', '#adc93f', '#7b9d28', '#c9dc5c'], copa: ['#2d7426', '#458f2c', '#71b43a', '#a6d655'], ipe: ['#2f7a28', '#53a033', '#83c244', '#b9e169'], flores: 0.6 },
    outono: { grama: ['#b39a3c', '#c9ae4b', '#998331', '#dcc364'], copa: ['#99381a', '#cf5f1f', '#ee8e2e', '#ffc355'], ipe: ['#a06a12', '#cf931f', '#ecb93b', '#ffe07a'], flores: 0.25 },
    inverno: { grama: ['#a9c8bd', '#c4dcd3', '#8fb3a8', '#e3f1ec'], copa: ['#3f7468', '#63978a', '#a5cfc6', '#f3fbfa'], ipe: ['#a84883', '#d676ab', '#f2a5cb', '#ffdcec'], flores: 0 },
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
  function peca(chave, [x0, y0, x1, y1], pintar, { sombra, contorno = 0.9, k = NITIDEZ } = {}) {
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
      f.fillStyle = 'rgba(28, 38, 10, .3)';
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
    '': ['#8a5430', '#6d3d20', '#a86d42'], lago: ['#4f8fb5', '#356d93', '#8cc6e2'], forte: ['#b0502a', '#8a3617', '#d2743f'],
    escura: ['#4a332b', '#31201b', '#69493c'], nova: ['#ab8a4c', '#8a6b35', '#cdae6c'],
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
          risco(c, [[a[0], a[1] - 2.4], [b[0], b[1] - 2.4]], luz, 1.5);
        }
        for (let i = 0; i < 130; i++) bola(c, (rnd() - 0.5) * 112, (rnd() - 0.5) * 54, 0.5 + rnd() * 1.3, rnd() < 0.5 ? fundo : luz, 0.4 + rnd() * 0.7);
      }
      c.restore();
      losango(c, 1.6); c.strokeStyle = escura(fundo, 0.3); c.lineWidth = 1.4; c.stroke();
      losango(c, 2.6); c.strokeStyle = 'rgba(255,225,170,.22)'; c.lineWidth = 1; c.stroke();
    }, { contorno: 0 });
  }

  // ---- plantas: cada função pinta um pé com a base em (0, 0); s vai de 0 (broto) a 1 (adulta) ----
  const PE = {
    alface(c, s, pronta, t, rnd) {
      const r = 3.5 + s * 7;
      const cores = ['#3d8a2d', '#58a838', '#83c94c', '#b8e86e', '#e0f8a4'].map(t);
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
      const h = 9 + s * 33; const verdes = ['#3f8b2c', '#5aa836', '#83c747'].map(t);
      const vento = (rnd() - 0.5) * 4;
      curva(c, `M0 0Q${vento * 0.3} ${-h * 0.5} ${vento} ${-h}`, t('#5c9c34'), 1.7);
      const n = 3 + Math.round(s * 4);
      for (let i = 0; i < n; i++) {
        const y = -h * (0.12 + (i / n) * 0.75); const l = (i % 2 ? 1 : -1); const w = 6 + s * 8 * (1 - i / n * 0.4);
        const cx = vento * (-y / h);
        c.beginPath(); c.moveTo(cx, y); c.quadraticCurveTo(cx + l * w * 0.6, y - 9 * s - 3, cx + l * w, y + 2); c.quadraticCurveTo(cx + l * w * 0.5, y - 4 * s, cx, y + 2.6);
        c.fillStyle = verdes[i % 3]; c.fill();
      }
      if (s > 0.8) for (let i = -2; i <= 2; i++) curva(c, `M${vento} ${-h + 1}q${i * 1.2} -4 ${i * 2} -7`, t(pronta ? '#e9bb48' : '#b9c257'), 1.1);
      if (pronta) for (const [x, y, g] of [[-3.4, -h * 0.5, -0.28], [3.6, -h * 0.62, 0.3]]) {
        c.save(); c.translate(x + vento * 0.5, y); c.rotate(g);
        bola(c, 0, 0, 3, t('#ffc81f'), 6.2); bola(c, -0.9, -1.4, 1.1, t('#ffeb8a'), 3.6);
        for (let k = -4; k < 5; k += 2) risco(c, [[-2.6, k], [2.6, k]], 'rgba(190,110,0,.45)', 0.4);
        folha(c, -1.4, 6.5, 8, 2.4, -0.3, verdes[1], false); folha(c, 1.4, 6.5, 8, 2.4, 0.3, verdes[2], false);
        c.restore();
      }
    },
    tomate(c, s, pronta, t, rnd) {
      const h = 9 + s * 23;
      if (s > 0.4) risco(c, [[0, 1], [0, -h - 3]], '#b98349', 1.8);
      const verdes = ['#2f7a2b', '#469a35', '#6cba45'].map(t);
      for (let i = 0; i < 9 + s * 15; i++) {
        const y = -rnd() * h; const abre = (4 + s * 7) * Math.sin(Math.min(1, (-y / h) * 1.3 + 0.35) * 2.2);
        folha(c, (rnd() - 0.5) * abre * 0.9, y, 6 + s * 3, 3.2, (rnd() - 0.5) * 3.4, verdes[Math.floor(rnd() * 3)], s > 0.5);
      }
      if (s > 0.8) for (const [x, y, r] of [[-5, -7, 3.7], [5, -10, 3.9], [-4, -17, 3.3], [4.6, -20, 3.2], [0, -13, 3.5], [0, -26, 2.6]]) {
        const cor = t(pronta ? '#e8301f' : '#a8c546');
        bola(c, x, y, pronta ? r : r * 0.62, volume(c, x, y, r, clara(cor, 0.55), cor, escura(cor, 0.3)));
        if (pronta) for (let k = 0; k < 5; k++) folha(c, x, y - r * 0.7, 2.3, 0.8, k * 1.25, verdes[0], false);
      }
    },
    cafe(c, s, pronta, t, rnd) {
      const h = 9 + s * 24; const verdes = ['#17552f', '#227240', '#379457', '#6fbf74'].map(t);
      risco(c, [[0, 0], [0, -h * 0.7]], '#7a4a2a', 2.2);
      for (let i = 0; i < 16 + s * 40; i++) {
        const k = i / (16 + s * 40); const y = -h * (0.15 + k * 0.85); const abre = (5 + s * 11) * Math.sin((0.35 + k * 0.62) * 3.1);
        folha(c, (rnd() - 0.5) * 2 * abre * 0.75, y, 6 + s * 2.4, 2.8, (rnd() - 0.5) * 3.8, verdes[Math.min(3, Math.floor(rnd() * 2.4 + k * 1.6))], s > 0.5);
      }
      if (s > 0.8) for (let i = 0; i < 20; i++) {
        const y = -h * (0.18 + rnd() * 0.66); const x = (rnd() - 0.5) * 21; const cor = t(pronta ? (i % 4 ? '#e02a26' : '#ff7a35') : '#9cbf52');
        bola(c, x, y, 1.9, cor); bola(c, x - 0.6, y - 0.7, 0.6, '#ffe6d8');
      }
    },
    abobora(c, s, pronta, t, rnd) {
      const verdes = ['#357f2b', '#4f9f37', '#7bc14a'].map(t);
      for (let i = 0; i < 3 + s * 5; i++) {
        const a = rnd() * 6.28; const r = 3 + s * 9 * rnd(); const x = Math.cos(a) * r; const y = Math.sin(a) * r * 0.5 - 2 - s * 3; const w = 3 + s * 4;
        for (let k = 0; k < 5; k++) bola(c, x + Math.cos(k * 1.256) * w * 0.5, y + Math.sin(k * 1.256) * w * 0.3, w * 0.55, verdes[i % 3], w * 0.4);
        risco(c, [[x - w * 0.6, y], [x + w * 0.6, y]], 'rgba(230,255,180,.4)', 0.5);
      }
      if (s > 0.8) {
        const cor = t(pronta ? '#f07d16' : '#8fae3e'); const r = pronta ? 10 : 5;
        bola(c, 0, -r * 0.75, r, escura(cor, 0.25), r * 0.78);
        for (const x of [-0.6, 0.6, -0.3, 0.3, 0]) bola(c, x * r, -r * 0.78, r * 0.42, volume(c, x * r, -r * 0.8, r * 0.7, clara(cor, 0.4), cor, escura(cor, 0.2)), r * 0.78);
        curva(c, `M0 ${-r * 1.45}q-1 -3 2.4 -4`, '#4c7a2c', 2);
        if (!pronta) for (let k = 0; k < 5; k++) folha(c, 8, -5, 5, 1.8, k * 1.25, '#ffcf2b', false);
      }
    },
    cacau(c, s, pronta, t, rnd) {
      const h = 11 + s * 30; const verdes = ['#1f6430', '#2f8240', '#54a64a', '#8fce5e'].map(t);
      curva(c, `M-1 1Q2 ${-h * 0.4} 0 ${-h * 0.8}`, '#5d3a24', 2 + s * 3); curva(c, `M-2 0Q1 ${-h * 0.4} -1 ${-h * 0.75}`, '#8a5a38', 1 + s);
      const n = 12 + Math.round(s * 34);
      for (let i = 0; i < n; i++) {
        const a = rnd() * 6.28; const r = rnd() * (4 + s * 13);
        folha(c, Math.cos(a) * r, -h * 0.82 + Math.sin(a) * r * 0.5 - (1 - r / 18) * s * 5, 7 + s * 6, 3.6, a + 1.57 + (rnd() - 0.5), verdes[Math.min(3, Math.floor((i / n) * 3 + rnd()))]);
      }
      if (s > 0.8) for (const [x, y, g] of [[-4, -h * 0.34, 0.3], [5, -h * 0.42, -0.4], [-6, -h * 0.58, 0.5], [7, -h * 0.64, -0.2], [0, -h * 0.22, 0.05]]) {
        const cor = t(pronta ? '#d9641c' : '#9aa845'); const k = pronta ? 1 : 0.6;
        c.save(); c.translate(x, y); c.rotate(g); c.scale(k, k);
        bola(c, 0, 0, 3, volume(c, 0, 0, 5, clara(cor, 0.5), cor, escura(cor, 0.35)), 5.6); risco(c, [[0, -5], [0, 5]], 'rgba(90,30,5,.4)', 0.6); risco(c, [[-1.6, -3.6], [-1.6, 3.6]], 'rgba(255,230,150,.5)', 0.6);
        c.restore();
      }
    },
  };
  const PLANTIO = { alface: 5, milho: 6, tomate: 4, cafe: 4, abobora: 3, cacau: 3 }; // pés por lado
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
        bola(c, x + 2, y + 0.6, 3 + s * 7, 'rgba(30,14,6,.34)', 1.6 + s * 3);
        c.save(); c.translate(x, y); c.scale(0.94 + rnd() * 0.16, 0.92 + rnd() * 0.18);
        if (fase === 0) { const v1 = t('#7ccb3f'); folha(c, 0, 0, 6.5, 2.2, -0.75, v1); folha(c, 0, 0, 6.5, 2.2, 0.75, clara(v1, 0.2)); folha(c, 0, 0, 5, 1.4, 0, clara(v1, 0.35)); } else PE[planta](c, s, fase === 3, t, rnd);
        c.restore();
      });
    }, { contorno: 0.55 });
  }

  // ---- natureza ----
  function copa(c, x, y, r, cores, rnd, n) {
    // pinta de baixo (escuro) para cima (claro) com tufos de folhas
    for (let i = 0; i < n; i++) {
      const k = i / n; const a = rnd() * 6.283; const d = Math.sqrt(rnd()) * r * (1 - k * 0.42);
      const px = x + Math.cos(a) * d - k * r * 0.14; const py = y + Math.sin(a) * d * 0.82 - k * r * 0.24;
      const cor = cores[Math.min(3, Math.floor(k * 3.2 + rnd() * 0.8))];
      const w = r * (0.13 + rnd() * 0.09);
      bola(c, px, py, w, cor, w * 0.72, rnd() * 3);
    }
  }
  function arvore(tipo, n, estacao) {
    return peca(`arv|${tipo}|${n}|${estacao}`, [-56, -132, 62, 16], (c) => {
      const rnd = sorteio(n * 97 + tipo.length); const E = ESTACAO[estacao];
      if (tipo === 'pinheiro') {
        const cores = estacao === 'inverno' ? E.copa : ['#1f5c38', '#2f7d4a', '#4b9e5d', '#7fc87a'];
        ret(c, -4, -18, 8, 19, degrade(c, -4, 0, 4, 0, '#8a5a36', '#5a3620'));
        for (let k = 0; k < 6; k++) {
          const y = -12 - k * 17; const w = 32 - k * 4.8;
          poli(c, [[-w, y], [-w * 0.6, y - 5], [0, y - 30], [w * 0.6, y - 5], [w, y], [w * 0.5, y + 4], [0, y + 6], [-w * 0.5, y + 4]], cores[0]);
          for (let i = 0; i < 18; i++) { const x = (rnd() * 2 - 1) * w * 0.86; const yy = y - (1 - Math.abs(x) / w) * 22 * rnd() + 2; folha(c, x, yy, 8, 2, x / w * 1.4 + 3.14, cores[1 + Math.floor(rnd() * (x < 0 ? 3 : 2))], false); }
        }
        return;
      }
      c.fillStyle = degrade(c, -9, 0, 9, 0, '#a06c40', '#7a4b2a', '#4f2e19');
      c.fill(new Path2D('M-13 4Q-7 1 -6 -12L-7 -34L-20 -54L-14 -58L-2 -40L4 -60L10 -58L6 -36Q6 -10 13 4Q6 1 2 4Q-4 0 -13 4Z'));
      for (let i = 0; i < 7; i++) curva(c, `M${-5 + i * 1.7} ${-4 - i * 2}q1 -9 0 -18`, i % 2 ? 'rgba(45,22,10,.5)' : 'rgba(230,180,120,.35)', 0.8);
      const cores = tipo === 'ipe' ? E.ipe : E.copa;
      const bases = [[-24, -62, 23], [24, -62, 23], [0, -56, 24], [-14, -84, 24], [16, -84, 23], [0, -99, 20]];
      for (const [x, y, r] of bases) bola(c, x, y, r, cores[0], r * 0.86);
      for (const [x, y, r] of bases) copa(c, x, y, r, cores, rnd, 95);
      if (tipo === 'fruta' && estacao !== 'inverno') for (let i = 0; i < 17; i++) { const a = rnd() * 6.28; const d = rnd() * 34; const x = Math.cos(a) * d; const y = -76 + Math.sin(a) * d * 0.86; bola(c, x, y, 3.7, volume(c, x, y, 3.7, '#ffd9a0', '#ff8a1f', '#cf5a0c')); }
    }, { sombra: sombraOval(40, 12, 12, 2) });
  }
  function moita(n, estacao, florida) {
    return peca(`moita|${n}|${estacao}|${florida}`, [-28, -36, 30, 10], (c) => {
      const rnd = sorteio(n * 13 + 1); const E = ESTACAO[estacao];
      for (const [x, y, r] of [[-11, -9, 12], [11, -9, 12], [0, -15, 14]]) { bola(c, x, y, r, E.copa[0], r * 0.85); copa(c, x, y, r, E.copa, rnd, 60); }
      if (florida && E.flores) for (let i = 0; i < 13; i++) { const x = (rnd() - 0.5) * 40; const y = -13 + (rnd() - 0.5) * 22; florzinha(c, x, y, 2, ['#ff5d8f', '#ffffff', '#ffd42e'][n % 3]); }
    }, { sombra: sombraOval(22, 6, 4, 0) });
  }
  function florzinha(c, x, y, r, cor) {
    for (let k = 0; k < 5; k++) bola(c, x + Math.cos(k * 1.256) * r * 0.75, y + Math.sin(k * 1.256) * r * 0.62, r * 0.55, cor);
    bola(c, x, y, r * 0.42, cor === '#ffd42e' ? '#d98a00' : '#ffd42e');
  }
  function flores(n) {
    return peca(`flores|${n}`, [-24, -22, 24, 8], (c) => {
      const rnd = sorteio(n * 7 + 9); const cores = [['#ff5d8f', '#ffa6c4'], ['#ffd42e', '#ffffff'], ['#a56bff', '#e5a5ff'], ['#ff6a3d', '#ffc13d']][n % 4];
      const pes = Array.from({ length: 11 }, () => [(rnd() - 0.5) * 38, (rnd() - 0.5) * 11]).sort((a, b) => a[1] - b[1]);
      for (const [x, y] of pes) { const h = 7 + rnd() * 6; risco(c, [[x, y], [x, y - h]], '#3e8a2f', 1); folha(c, x, y, 6, 1.8, -0.8, '#59a83a', false); folha(c, x, y, 6, 1.8, 0.8, '#7cc34c', false); florzinha(c, x, y - h, 3.1, cores[Math.floor(rnd() * 2)]); }
    }, { contorno: 0.5 });
  }
  function pedra(n, k = 1) {
    return peca(`pedra|${n}|${k}`, [-24 * k, -26 * k, 26 * k, 9 * k], (c) => {
      c.scale(k, k); const rnd = sorteio(n * 41 + 2);
      const topo = -13 - rnd() * 7; const w = 14 + rnd() * 5;
      const p = [[-w, 1], [-w - 2, -6], [-w * 0.55, topo + 3], [rnd() * 6 - 3, topo], [w * 0.62, topo + 5], [w + 1, -5], [w * 0.8, 3], [0, 5]];
      poli(c, p, degrade(c, -w, topo, w, 5, '#dfe3e6', '#aab1b8', '#747c88'));
      poli(c, [p[2], p[3], p[4], [w * 0.1, -8], [-w * 0.3, -6]], '#eef1f2'); poli(c, [p[4], p[5], p[6], p[7], [w * 0.1, -8]], '#828a96');
      curva(c, `M${-w * 0.5} -3l5 4M${w * 0.4} -5l-3 6`, 'rgba(50,55,70,.45)', 0.9);
      for (let i = 0; i < 6; i++) bola(c, -w * 0.7 + rnd() * w * 0.8, -1 + rnd() * 4, 2, '#7cab45', 1.1);
    }, { sombra: sombraOval(19 * k, 5.5 * k, 3, 1) });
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
  function tabuas(c, w, h, cor, passo = 7) {
    ret(c, 0, -h, w, h, degrade(c, 0, -h, 0, 0, cor, escura(cor, 0.14)));
    for (let x = passo; x < w; x += passo) { ret(c, x - 0.5, -h, 1, h, escura(cor, 0.32)); ret(c, x + 0.5, -h, 0.7, h, clara(cor, 0.22)); }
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
    const linhas = Math.round(fundo / 7.5); const h = fundo / linhas; const rnd = sorteio(Math.round(L * 3 + W));
    for (let j = 0; j < linhas; j++) for (let i = -1; i < (l * 2) / 7; i++) {
      const x = i * 7 + (j % 2) * 3.5; const x0 = Math.max(0, x); const x1 = Math.min(l * 2, x + 7); if (x1 <= x0) continue;
      const s = rnd(); c.fillStyle = s < 0.25 ? clara(cor, 0.2) : s < 0.5 ? escura(cor, 0.12) : cor;
      c.beginPath(); c.moveTo(x0, j * h); c.lineTo(x1, j * h); c.lineTo(x1, j * h + h * 0.7); c.quadraticCurveTo((x0 + x1) / 2, j * h + h * 1.35, x0, j * h + h * 0.7); c.fill();
      c.strokeStyle = escura(cor, 0.42); c.lineWidth = 0.7; c.stroke();
    }
    c.restore();
    risco(c, [P3(-l, 0, H + R), P3(l, 0, H + R)], clara(cor, 0.3), 4); risco(c, [P3(-l, 0, H + R + 1.4), P3(l, 0, H + R + 1.4)], clara(cor, 0.55), 1.1);
    risco(c, [P3(-l, w, H - baixa), P3(l, w, H - baixa)], escura(cor, 0.42), 2);
  }
  function janela(c, x, y, w, h, noite) {
    ret(c, x - 6, y, 5.4, h, '#2473ad'); ret(c, x + w + 0.6, y, 5.4, h, '#2473ad');
    for (let i = 2; i < h - 1; i += 3) { ret(c, x - 5.2, y + i, 3.8, 1, '#7dbbe3'); ret(c, x + w + 1.4, y + i, 3.8, 1, '#7dbbe3'); }
    ret(c, x - 1.4, y - 1.4, w + 2.8, h + 2.8, '#fff'); ret(c, x, y, w, h, noite ? degrade(c, 0, y, 0, y + h, '#fff0a8', '#ffb93d') : degrade(c, x, y, x + w, y + h, '#d8f4ff', '#6db9e0'));
    ret(c, x + w / 2 - 0.6, y, 1.2, h, '#fff'); ret(c, x, y + h / 2 - 0.6, w, 1.2, '#fff');
    ret(c, x - 3, y + h + 1.4, w + 6, 4, '#8c4f28');
    for (let i = 0; i < 6; i++) { bola(c, x - 1.6 + i * (w + 3) / 5, y + h + 0.6, 2, '#4c9a35'); florzinha(c, x - 1.6 + i * (w + 3) / 5, y + h - 0.6, 1.7, i % 2 ? '#ff5d8f' : '#ffd42e'); }
  }
  const paralelo = (L, W, dx = 16) => (c) => poli(c, [[-L / 2 - W / 2 - 3, (-L + W) / 4], [L / 2 - W / 2, (L + W) / 4 + 4], [L / 2 + W / 2 + dx, (L - W) / 4 + 3], [dx, -(L + W) / 4]], c.fillStyle);

  function casa(noite) {
    const L = 100; const W = 78; const H = 44;
    return peca(`casa|${noite}`, [-112, -142, 122, 64], (c) => {
      const pedraBase = (w) => { ret(c, 0, -9, w, 9, '#9b9186'); for (let i = 0; i < w; i += 9) { ret(c, i + 0.7, -8.4, 7.6, 3.4, '#c0b6a8'); ret(c, i - 3.6, -4.2, 7.6, 3.4, '#aba193'); } };
      parede(c, 'esq', L, W, () => {
        ret(c, 0, -H, L, H, degrade(c, 0, -H, 0, 0, '#fff6dd', '#f0dcae')); pedraBase(L);
        ret(c, 39, -36, 20, 36, '#7a4726'); ret(c, 41, -34, 16, 34, '#2f86c4'); for (const x of [44.6, 48.4, 52.2]) ret(c, x, -34, 0.9, 34, '#1c5f92'); ret(c, 43, -31, 12, 9, noite ? '#ffcf5a' : '#c8ecfb'); ret(c, 48.4, -31, 1, 9, '#fff'); bola(c, 54.4, -16, 1.3, '#ffd42e');
        janela(c, 12, -33, 15, 16, noite); janela(c, 72, -33, 15, 16, noite);
      });
      parede(c, 'dir', L, W, () => { ret(c, 0, -H, W, H, degrade(c, 0, 0, W, 0, '#e9d09c', '#d9bb82')); pedraBase(W); ret(c, 0, -9, W, 9, 'rgba(60,35,15,.2)'); janela(c, 17, -33, 14, 16, noite); janela(c, 48, -33, 14, 16, noite); });
      telhado(c, L, W, H, 38, 9, '#d3582f', '#dcbf87');
      parede(c, 'dir', L, W, () => { bola(c, W / 2, -H - 13, 7, '#fff'); bola(c, W / 2, -H - 13, 5.2, noite ? '#ffcf5a' : '#7cc2e6'); ret(c, W / 2 - 0.5, -H - 18, 1, 10, '#fff'); ret(c, W / 2 - 5, -H - 13.5, 10, 1, '#fff'); });
      // chaminé
      const [x, y] = P3(26, -8, H + 30); ret(c, x - 7, y - 24, 8, 30, '#b9694a'); ret(c, x + 1, y - 24, 7, 26, '#8d4830'); for (let i = 0; i < 6; i++) { ret(c, x - 7, y - 20 + i * 5, 8, 0.8, '#7a3a24'); ret(c, x + 1, y - 20 + i * 5, 7, 0.8, '#60281a'); } poli(c, [[x - 9, y - 26], [x + 1, y - 22], [x + 10, y - 26], [x + 1, y - 30]], '#d9cbb8'); poli(c, [[x - 5, y - 26], [x + 1, y - 24], [x + 6, y - 26], [x + 1, y - 28]], '#3b2a22');
      // degrau e capacho
      const [dx, dy] = P3(-1, W / 2 + 6, 0); poli(c, [[dx - 14, dy - 3], [dx + 10, dy + 9], [dx + 3, dy + 14], [dx - 21, dy + 2]], '#cfc4b4'); poli(c, [[dx - 21, dy + 2], [dx + 3, dy + 14], [dx + 3, dy + 17], [dx - 21, dy + 5]], '#8f8577');
    }, { sombra: paralelo(L, W, 26) });
  }
  function celeiro() {
    const L = 86; const W = 84; const H = 48;
    return peca('celeiro', [-106, -156, 118, 64], (c) => {
      parede(c, 'esq', L, W, () => { tabuas(c, L, H, '#cc3b2a'); ret(c, 0, -6, L, 6, '#8d8378'); for (const x of [14, 56]) { ret(c, x, -34, 16, 14, '#fff'); ret(c, x + 2, -32, 12, 10, '#5a2417'); risco(c, [[x + 2, -32], [x + 14, -22]], '#fff', 1.6); risco(c, [[x + 14, -32], [x + 2, -22]], '#fff', 1.6); } });
      parede(c, 'dir', L, W, () => {
        tabuas(c, W, H, '#a92c1f');
        c.beginPath(); c.moveTo(0, -H); c.lineTo(W / 2, -H - 46); c.lineTo(W, -H); c.fillStyle = '#a92c1f'; c.fill();
        c.save(); c.clip(); for (let x = 7; x < W; x += 7) ret(c, x, -H - 46, 1, 46, '#7d1d14'); c.restore();
      });
      telhado(c, L, W, H, 46, 8, '#7b4a35', 'rgba(0,0,0,0)');
      parede(c, 'dir', L, W, () => {
        ret(c, 20, -42, 44, 42, '#fff'); ret(c, 23, -39, 18, 39, '#8f2116'); ret(c, 43, -39, 18, 39, '#8f2116');
        for (const x of [23, 43]) { risco(c, [[x + 1, -38], [x + 17, -1]], '#fff', 2.6); risco(c, [[x + 17, -38], [x + 1, -1]], '#fff', 2.6); }
        ret(c, 33, -H - 23, 18, 18, '#fff'); ret(c, 35, -H - 21, 14, 14, '#4a1c12'); for (let i = 0; i < 11; i++) risco(c, [[36 + i * 1.2, -H - 8], [35 + i * 1.4, -H - 13 - (i % 3)]], i % 2 ? '#f2c040' : '#d99a22', 1.6);
      });
    }, { sombra: paralelo(L, W, 28) });
  }
  function galinheiro() {
    const L = 40; const W = 36; const H = 20;
    return peca('galinheiro', [-52, -66, 60, 32], (c) => {
      parede(c, 'esq', L, W, () => { tabuas(c, L, H, '#e28ab0', 5); ret(c, 13, -15, 14, 15, '#fff'); c.beginPath(); c.arc(20, -8, 5, 3.14, 0); c.lineTo(25, 0); c.lineTo(15, 0); c.fillStyle = '#4a2418'; c.fill(); });
      parede(c, 'dir', L, W, () => { tabuas(c, W, H, '#c46a92', 5); bola(c, W / 2, -10, 5, '#fff'); bola(c, W / 2, -10, 3.4, '#4a2418'); });
      telhado(c, L, W, H, 18, 5, '#b0417a', '#d27aa2');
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
      c.fillStyle = degrade(c, -20, 0, 20, 0, '#d3d3cf', '#a2a4a6', '#70737c'); c.fill(new Path2D('M-20 -16V2A20 10 0 0 0 20 2V-16Z'));
      for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const a = 0.25 + (i + (j % 2) * 0.5) * 0.5; if (a < 3) curva(c, `M${Math.cos(a) * 20} ${-12 + j * 6 + Math.sin(a) * 10}v5`, 'rgba(50,50,60,.5)', 1); }
      for (const y of [-10, -4]) { c.beginPath(); c.ellipse(0, y, 20, 10, 0, 0, 3.14); c.strokeStyle = 'rgba(50,50,60,.45)'; c.lineWidth = 1; c.stroke(); }
      bola(c, 0, -16, 21, '#e4e4e0', 10.5); bola(c, 0, -16, 15.5, '#17486c', 7.4); bola(c, -3, -14.6, 9, '#3a87b8', 3.4);
      for (const x of [-17, 17]) { ret(c, x - 2, -50, 4, 34, '#8f5c30'); ret(c, x - 2, -50, 1.3, 34, '#c98f55'); }
      risco(c, [[-17, -40], [17, -40]], '#6d4322', 3); risco(c, [[2, -40], [2, -24]], '#ead2a0', 1.2); ret(c, -2, -26, 8, 8, '#a8713c'); ret(c, -2, -24, 8, 1.4, '#5c5f66');
      poli(c, [[-27, -46], [0, -62], [27, -46], [0, -36]], '#c4512f'); poli(c, [[-27, -46], [0, -62], [0, -36]], '#e2734a'); risco(c, [[-20, -46], [-2, -56]], '#f0a07c', 1);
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
        c.beginPath(); c.moveTo(a[0], a[1] - h); c.lineTo(b[0], b[1] - h); c.strokeStyle = '#94602f'; c.lineWidth = 4.2; c.lineCap = 'butt'; c.stroke();
        c.beginPath(); c.moveTo(a[0], a[1] - h - 1); c.lineTo(b[0], b[1] - h - 1); c.strokeStyle = '#d6a066'; c.lineWidth = 1.6; c.stroke();
      }
      const [x, y] = a; ret(c, x - 3.2, y - 22, 6.4, 24, degrade(c, x - 3, 0, x + 3, 0, '#d9a56a', '#a36c3a', '#7c4d26')); bola(c, x, y - 22, 3.2, '#efc793', 1.8); bola(c, x, y + 2, 3.2, '#7c4d26', 1.6);
    }, { contorno: 0.7 });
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
      c.font = "700 13px 'Pixelify Sans', sans-serif";
      const w = Math.max(26, Math.min(42, c.measureText(texto).width / 2 + 13));
      for (const x of [-w * 0.6, w * 0.6]) { ret(c, x - 2, -20, 4, 21, '#7c4d26'); ret(c, x - 2, -20, 1.4, 21, '#b98349'); }
      c.fillStyle = degrade(c, 0, -40, 0, -16, '#dba765', '#b97b42'); c.beginPath(); c.roundRect(-w, -40, w * 2, 25, 4); c.fill();
      for (const y of [-32, -24]) risco(c, [[-w + 4, y], [w - 4, y + 0.6]], 'rgba(90,50,20,.32)', 0.9); bola(c, -w + 4, -36, 1.2, '#6d4322'); bola(c, w - 4, -36, 1.2, '#6d4322');
      if (letra) { c.textAlign = 'center'; c.fillStyle = '#fff4d6'; c.strokeStyle = TINTA; c.lineWidth = 3; c.lineJoin = 'round'; c.strokeText(texto, 0, -23, w * 2 - 8); c.fillText(texto, 0, -23, w * 2 - 8); }
    }, { sombra: sombraOval(22, 5, 4, 1) });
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
  function grama(c, x0, y0, w, h, estacao, rnd) {
    const [base, luz, sombra, brilho] = ESTACAO[estacao].grama;
    c.fillStyle = base; c.fillRect(x0, y0, w, h);
    for (let i = 0; i < 110; i++) {
      const x = x0 + rnd() * w; const y = y0 + rnd() * h; const r = 50 + rnd() * 120;
      const g = c.createRadialGradient(x, y, 0, x, y, r); const cor = i % 2 ? luz : sombra;
      g.addColorStop(0, `${cor}88`); g.addColorStop(1, `${cor}00`); c.save(); c.translate(0, y * 0.45); c.scale(1, 0.55); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
    }
    // milhares de folhinhas, agrupadas por cor para desenhar rápido
    for (const [cor, n, t] of [[sombra, 0.0052, 4.5], [luz, 0.005, 4], [brilho, 0.0022, 3.4], [escura(sombra, 0.22), 0.0012, 5]]) {
      c.beginPath();
      for (let i = 0; i < w * h * n; i++) { const x = x0 + rnd() * w; const y = y0 + rnd() * h; const k = t * (0.6 + rnd() * 0.8); c.moveTo(x, y); c.quadraticCurveTo(x + (rnd() - 0.5) * 2, y - k * 0.6, x + (rnd() - 0.5) * 3.4, y - k); }
      c.strokeStyle = cor; c.lineWidth = 1; c.lineCap = 'round'; c.stroke();
    }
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
    traco(); c.strokeStyle = `${escura(E[2], 0.35)}aa`; c.lineWidth = 7; c.stroke();
    traco(); c.fillStyle = cores[0]; c.fill(); c.strokeStyle = cores[1]; c.lineWidth = 3; c.stroke();
    c.save(); traco(); c.clip();
    const xs = borda.map((p) => p[0]); const ys = borda.map((p) => p[1]); const x0 = Math.min(...xs); const y0 = Math.min(...ys); const w = Math.max(...xs) - x0; const h = Math.max(...ys) - y0;
    for (let i = 0; i < (w * h) / 95; i++) bola(c, x0 + rnd() * w, y0 + rnd() * h, 0.7 + rnd() * 2.4, [cores[1], cores[2], cores[2]][i % 3], 0.5 + rnd());
    c.restore();
    for (const [x, y] of borda) for (let k = 0; k < 4; k++) { const px = x + (rnd() - 0.5) * 13; const py = y + 1.6 + (rnd() - 0.5) * 5; curva(c, `M${px} ${py}q${(rnd() - 0.5) * 3} -4 ${(rnd() - 0.5) * 5} ${-5 - rnd() * 4}`, E[k % 4], 1.4); }
  }
  function lago(c, cx, cy, rx, ry, rnd) {
    const margem = Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * 6.283; const k = 0.9 + rnd() * 0.18; return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]; });
    const traco = (k, dy = 0) => { c.beginPath(); margem.forEach(([x, y], i) => { const [nx, ny] = margem[(i + 1) % 22]; const f = (px, py) => [cx + (px - cx) * k, cy + (py - cy) * k + dy]; const m = f((x + nx) / 2, (y + ny) / 2); if (!i) c.moveTo(...m); else c.quadraticCurveTo(...f(x, y), ...m); }); const [a, b] = margem; c.quadraticCurveTo(cx + (a[0] - cx) * k, cy + (a[1] - cy) * k + dy, cx + ((a[0] + b[0]) / 2 - cx) * k, cy + ((a[1] + b[1]) / 2 - cy) * k + dy); c.closePath(); };
    traco(1.13); c.fillStyle = '#a88a55'; c.fill(); traco(1.07); c.fillStyle = '#d6bb82'; c.fill();
    traco(1); c.fillStyle = '#1c5f8f'; c.fill();
    c.save(); traco(1); c.clip();
    traco(0.98, 5); c.fillStyle = degrade(c, 0, cy - ry, 0, cy + ry, '#2f86bb', '#3fa3d6', '#6cc6ea'); c.fill();
    for (let i = 0; i < 70; i++) { const x = cx + (rnd() - 0.5) * rx * 2; const y = cy + (rnd() - 0.5) * ry * 2; curva(c, `M${x} ${y}q${5 + rnd() * 6} -3 ${12 + rnd() * 14} 0`, i % 3 ? 'rgba(190,235,252,.5)' : 'rgba(20,80,130,.35)', 1.3); }
    for (let i = 0; i < 12; i++) {
      const a = rnd() * 6.28; const d = 0.35 + rnd() * 0.5; const x = cx + Math.cos(a) * rx * d; const y = cy + Math.sin(a) * ry * d; const r = 7 + rnd() * 5;
      bola(c, x + 1, y + 2, r, 'rgba(10,50,80,.35)', r * 0.5);
      c.beginPath(); c.ellipse(x, y, r, r * 0.52, 0, 0.5, 5.9); c.lineTo(x, y); c.fillStyle = i % 2 ? '#4fa336' : '#79bf43'; c.fill(); c.strokeStyle = '#2f6d26'; c.lineWidth = 1; c.stroke();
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

  root.Pintura = { TINTA, MEIA, ESTACAO, ALTAS, sorteio, clara, escura, mistura, poli, bola, risco, curva, degrade, novaTela, contornar, pixelar, por, peca, losango, terra, plantacao, arvore, moita, flores, pedra, toco, casa, celeiro, galinheiro, barraca, poco, espantalho, feno, cerca, caixote, placa, vaca, galinha, cachorro, pato, grama, terreiro, lago, paisagem };
})(globalThis);
