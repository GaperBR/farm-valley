// Gera js/arte.js (ícones, rostos e plantas) e as molduras em img/, tudo em
// pixel art. Uso: node ferramentas/gerar-pixels.js (precisa do Playwright).
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');

// Roda dentro do navegador, que serve de biblioteca de imagem.
async function pixelate({ body, size, outline }) {
  const SUPER = 12;
  const inner = size - 2;
  const image = new Image();
  image.src = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${inner * SUPER}" height="${inner * SUPER}" viewBox="0 0 100 100">${body}</svg>`)}`;
  await image.decode();
  const big = new OffscreenCanvas(inner * SUPER, inner * SUPER).getContext('2d');
  big.drawImage(image, 0, 0);
  const src = big.getImageData(0, 0, inner * SUPER, inner * SUPER).data;
  const grid = Array.from({ length: size }, () => Array(size).fill(null));

  // Cada pixel fica com a cor mais comum da sua área, sem misturar cores.
  for (let y = 0; y < inner; y++) for (let x = 0; x < inner; x++) {
    const votes = new Map();
    let opaque = 0;
    for (let sy = 0; sy < SUPER; sy++) for (let sx = 0; sx < SUPER; sx++) {
      const i = ((y * SUPER + sy) * inner * SUPER + x * SUPER + sx) * 4;
      if (src[i + 3] < 128) continue;
      opaque++;
      const key = (src[i] >> 3 << 10) | (src[i + 1] >> 3 << 5) | (src[i + 2] >> 3);
      votes.set(key, (votes.get(key) || 0) + 1);
    }
    if (opaque < SUPER * SUPER * 0.42) continue;
    const [key] = [...votes].sort((a, b) => b[1] - a[1])[0];
    grid[y + 1][x + 1] = [(key >> 10 & 31) * 8 + 4, (key >> 5 & 31) * 8 + 4, (key & 31) * 8 + 4];
  }

  const at = (x, y) => (grid[y] && grid[y][x]) || null;
  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const put = (x, y, c) => { ctx.fillStyle = `rgb(${c})`; ctx.fillRect(x, y, 1, 1); };
  const far = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const c = grid[y][x];
    if (!c) {
      const near = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].find(Boolean);
      if (near && outline) put(x, y, mix(near, [58, 22, 14], 0.8));
      continue;
    }
    // Luz de cima e da esquerda; sombra na borda de baixo e onde a cor muda.
    const up = at(x, y - 1);
    const left = at(x - 1, y);
    const down = at(x, y + 1);
    const right = at(x + 1, y);
    let out = c;
    if (!up || !left) out = mix(c, [255, 246, 200], 0.34);
    else if (!down || !right) out = mix(c, [70, 20, 50], 0.34);
    else if (far(c, down) > 90 || far(c, right) > 90) out = mix(c, [70, 20, 50], 0.18);
    else if ((x * 7 + y * 13) % 11 === 0) out = mix(c, [255, 246, 200], 0.12);
    put(x, y, out);
  }
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return btoa(String.fromCharCode(...bytes));
}

// Molduras de 9 fatias, desenhadas pixel a pixel e gravadas já ampliadas 3 vezes.
async function frames() {
  const C = {
    line: '#4a1f12', deep: '#6e2f16', wood: '#a9531f', mid: '#c8702c', light: '#e89a45', glow: '#ffcf7a',
    paper: '#ffdfa3', paperLo: '#f3c078', paperHi: '#ffeec4', slot: '#e9ab62', slotLo: '#c67f3f',
  };
  const make = (w, h, draw) => {
    const small = new OffscreenCanvas(w, h);
    const ctx = small.getContext('2d');
    const box = (x, y, bw, bh, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, bw, bh); };
    const ring = (n, c) => { box(n, n, w - 2 * n, 1, c); box(n, h - 1 - n, w - 2 * n, 1, c); box(n, n, 1, h - 2 * n, c); box(w - 1 - n, n, 1, h - 2 * n, c); };
    draw({ ctx, box, ring, w, h });
    return small;
  };
  const cut = ({ ctx, w, h }, n = 1) => { for (const [x, y] of [[0, 0], [w - n, 0], [0, h - n], [w - n, h - n]]) ctx.clearRect(x, y, n, n); };
  const button = (base, hi, lo, line = C.line) => (g) => {
    g.box(0, 0, g.w, g.h, line); g.box(1, 1, g.w - 2, g.h - 2, base);
    g.box(1, 1, g.w - 2, 1, hi); g.box(1, 1, 1, g.h - 3, hi);
    g.box(1, g.h - 3, g.w - 2, 2, lo); g.box(g.w - 2, 2, 1, g.h - 3, lo);
    g.box(2, 2, 2, 1, '#fff4cf'); cut(g);
  };
  const tile = (base, hi, lo) => make(24, 24, ({ box }) => {
    box(0, 0, 24, 24, base);
    for (const [x, y, w] of [[2, 3, 5], [14, 6, 6], [6, 12, 4], [17, 15, 5], [3, 20, 6]]) { box(x, y, w, 1, hi); box(x + 1, y + 1, w, 1, lo); }
  });
  const art = {
    // Janela: viga de madeira com veio, cantoneiras e papel no meio.
    janela: make(48, 48, (g) => {
      const { box, ring } = g;
      box(0, 0, 48, 48, C.line);
      ring(1, C.light); ring(2, C.mid); ring(3, C.wood); ring(4, C.wood); ring(5, C.deep); ring(6, C.line);
      box(2, 1, 44, 1, C.glow); box(1, 2, 1, 44, C.glow);
      for (let i = 14; i < 34; i += 7) { box(i, 3, 4, 1, C.deep); box(i + 2, 44, 4, 1, C.deep); box(3, i, 1, 4, C.deep); box(44, i + 2, 1, 4, C.deep); }
      box(7, 7, 34, 34, C.paper); box(7, 7, 34, 1, C.paperLo); box(7, 7, 1, 34, C.paperLo); box(8, 40, 33, 1, C.paperHi);
      for (const [x, y] of [[0, 0], [37, 0], [0, 37], [37, 37]]) {
        box(x, y, 11, 11, C.line); box(x + 1, y + 1, 9, 9, C.mid); box(x + 1, y + 1, 9, 1, C.glow); box(x + 1, y + 1, 1, 9, C.glow);
        box(x + 1, y + 9, 9, 1, C.deep); box(x + 9, y + 1, 1, 9, C.deep); box(x + 3, y + 3, 5, 5, C.wood);
        box(x + 4, y + 4, 3, 3, C.line); box(x + 4, y + 4, 2, 2, '#ffe08a');
      }
      cut(g, 1);
    }),
    // Placa de madeira para a tela de jogo.
    placa: make(32, 32, (g) => {
      const { box, ring } = g;
      box(0, 0, 32, 32, C.line); ring(1, C.light); ring(2, C.wood); ring(3, C.line);
      box(2, 1, 28, 1, C.glow); box(1, 2, 1, 27, C.glow); box(2, 29, 28, 1, C.deep); box(29, 3, 1, 27, C.deep); box(1, 30, 30, 1, C.deep);
      box(4, 4, 24, 24, C.paper); box(4, 4, 24, 1, C.paperLo); box(4, 4, 1, 24, C.paperLo);
      for (const [x, y] of [[2, 2], [28, 2], [2, 28], [28, 28]]) { box(x, y, 2, 2, C.line); box(x, y, 1, 1, '#ffe08a'); }
      cut(g, 1);
    }),
    // Papel em relevo, para fichas dentro das janelas.
    ficha: make(24, 24, (g) => {
      const { box, ring } = g;
      box(0, 0, 24, 24, C.slotLo); ring(0, '#a3602c'); box(1, 1, 22, 22, C.paperHi); box(1, 21, 22, 2, C.slot); box(21, 1, 2, 22, C.slot); box(1, 22, 22, 1, C.slotLo); cut(g, 1);
    }),
    escolhida: make(24, 24, (g) => {
      const { box } = g;
      box(0, 0, 24, 24, C.line); box(1, 1, 22, 22, '#fff1a6'); box(2, 2, 20, 20, '#ffd84a'); box(3, 3, 18, 18, '#ffe783'); box(2, 20, 20, 2, '#e8a62a'); cut(g, 1);
    }),
    // Casa fundida, como as do inventário.
    casa: make(24, 24, (g) => {
      const { box } = g;
      box(0, 0, 24, 24, C.wood); box(1, 1, 22, 22, C.slotLo); box(2, 2, 21, 21, C.slot); box(2, 2, 20, 1, '#d08c4a'); box(2, 2, 1, 20, '#d08c4a'); box(3, 3, 19, 19, '#f7c98a'); cut(g, 1);
    }),
    botao: make(24, 24, button('#5da72c', '#a6e05a', '#33701a', '#1f4312')),
    botaoclaro: make(24, 24, button('#f3b65c', '#ffe4a0', '#c67a35')),
    botaovermelho: make(24, 24, button('#d9462f', '#ff9a72', '#96231c')),
    botaoazul: make(24, 24, button('#3b8fd0', '#8fd3f5', '#1f5a94', '#12304f')),
    botaomorto: make(24, 24, button('#d6b184', '#e9cda4', '#b58b5c', '#94683c')),
    aba: make(24, 24, (g) => {
      const { box } = g;
      box(0, 0, 24, 24, C.line); box(1, 1, 22, 23, C.wood); box(1, 1, 22, 1, C.glow); box(1, 1, 1, 23, C.light); box(22, 2, 1, 22, C.deep); box(3, 3, 18, 21, C.mid); cut(g, 1);
    }),
    abaativa: make(24, 24, (g) => {
      const { box } = g;
      box(0, 0, 24, 24, C.line); box(1, 1, 22, 23, C.light); box(1, 1, 22, 1, '#fff0b8'); box(3, 3, 18, 21, C.paper); cut(g, 1);
    }),
    // Chão dos canteiros da virada: torrões e sulcos.
    terra: make(24, 24, (g) => {
      const { box } = g;
      box(0, 0, 24, 24, '#83492a');
      for (let y = 0; y < 24; y += 8) { box(0, y, 24, 1, '#a7653a'); box(0, y + 5, 24, 2, '#6b3a22'); box(0, y + 7, 24, 1, '#5a2e1b'); }
      for (const [x, y] of [[3, 2], [14, 3], [20, 1], [7, 11], [17, 10], [2, 18], [11, 19], [21, 18]]) { box(x, y, 2, 1, '#b8754a'); box(x, y + 1, 2, 1, '#6b3a22'); }
    }),
    // Fundos da virada.
    agua: tile('#2f7fb8', '#5fb4e0', '#22628f'),
    areia: tile('#dba052', '#f0c47c', '#b9793a'),
    neve: tile('#b4d6e6', '#e8f6fd', '#8fb9cd'),
    relva: tile('#5fae3f', '#86cc4a', '#3f8a3a'),
    lona: make(24, 24, ({ box }) => { box(0, 0, 24, 24, '#3b8fd0'); for (let i = 0; i < 24; i += 12) { box(i, 0, 6, 24, '#2a6fa8'); box(i, 0, 1, 24, '#8fd3f5'); } }),
  };
  const out = {};
  for (const [name, small] of Object.entries(art)) {
    const big = new OffscreenCanvas(small.width * 3, small.height * 3);
    const ctx = big.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, 0, 0, big.width, big.height);
    const bytes = new Uint8Array(await (await big.convertToBlob({ type: 'image/png' })).arrayBuffer());
    out[name] = btoa(String.fromCharCode(...bytes));
  }
  return out;
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.addScriptTag({ path: path.join(ROOT, 'js/personagem.js') });
  await page.addScriptTag({ path: path.join(__dirname, 'arte-svg.js') });
  const source = await page.evaluate(() => {
    const { ICON, FIELD } = globalThis.ArteSvg;
    const { EQUIPE, desenhar } = globalThis.Personagem;
    const face = (id) => desenhar(EQUIPE[id], { busto: true }).replace('<svg ', '<svg width="100" height="100" ');
    return { icons: ICON, fields: FIELD, faces: Object.fromEntries(Object.keys(EQUIPE).map((id) => [id, face(id)])) };
  });
  const draw = (body, size, outline = true) => page.evaluate(pixelate, { body, size, outline });
  const all = async (map, size) => Object.fromEntries(await Promise.all(Object.entries(map).map(async ([id, body]) => [id, await draw(body, size)])));
  const data = { icons: await all(source.icons, 24), faces: await all(source.faces, 32), plants: await all(source.fields, 40) };
  fs.writeFileSync(path.join(ROOT, 'js/arte.js'), `// Gerado por ferramentas/gerar-pixels.js. Não edite: mude ferramentas/arte-svg.js e gere de novo.
(function (root) {
  'use strict';

  const DATA = ${JSON.stringify(data, null, 1)};

  const image = (png, cls) => \`<img class="\${cls}" src="data:image/png;base64,\${png}" alt="" draggable="false">\`;

  root.Arte = {
    icon: (id) => image(DATA.icons[id], 'icone'),
    face: (id) => image(DATA.faces[id], 'icone rosto'),
    plant: (id) => image(DATA.plants[id], 'planta'),
  };
})(globalThis);
`);
  fs.mkdirSync(path.join(ROOT, 'img'), { recursive: true });
  for (const [name, png] of Object.entries(await page.evaluate(frames))) fs.writeFileSync(path.join(ROOT, 'img', `${name}.png`), Buffer.from(png, 'base64'));
  await browser.close();
})();
