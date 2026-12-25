// Casas, árvores e enfeites em SVG, usados na fazenda e na historinha.
// Cada peça nasce com a base em (0, 0) e cresce para cima.
(function (root) {
  'use strict';

  const p = (d, cor, resto = '') => `<path d="${d}" fill="${cor}" ${resto}/>`;
  const risco = (d, cor, w, resto = '') => `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${resto}/>`;
  const bola = (x, y, rx, cor, ry = rx, resto = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${cor}" ${resto}/>`;
  const caixa = (x, y, w, h, cor, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${cor}"/>`;
  const sombra = (rx, ry = rx * 0.22, x = 6) => bola(x, 0, rx, '#10240d', ry, 'opacity=".24"');

  // Sorteio que dá sempre o mesmo resultado, para o cenário não mudar sozinho.
  function sorteio(semente) {
    let s = semente >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
    };
  }

  const JANELA = 'var(--janela, #8fd0ee)';

  function janela(x, y) {
    return caixa(x - 19, y, 8, 22, '#1f6fa8', 1.5) + caixa(x + 11, y, 8, 22, '#1f6fa8', 1.5) + caixa(x - 11, y - 1, 22, 24, '#1f6fa8', 1.5) + caixa(x - 8.5, y + 1.5, 17, 19, JANELA)
      + risco(`M${x} ${y + 1.5}V${y + 20.5}M${x - 8.5} ${y + 11}H${x + 8.5}`, '#fff', 2) + risco(`M${x - 17} ${y + 6}H${x - 13}M${x - 17} ${y + 11}H${x - 13}M${x - 17} ${y + 16}H${x - 13}M${x + 13} ${y + 6}H${x + 17}M${x + 13} ${y + 11}H${x + 17}M${x + 13} ${y + 16}H${x + 17}`, '#5aa5d6', 1.3)
      + caixa(x - 13, y + 22, 26, 5, '#8c4b26', 1.5) + [-9, -3, 3, 9].map((d, i) => bola(x + d, y + 20.5, 3.2, i % 2 ? '#ff6fa5' : '#ffd42e')).join('');
  }

  function casa() {
    const telhas = [0, 1, 2, 3, 4].map((n) => {
      const y = -108 + n * 11.5;
      const meia = 51 + n * 5.6;
      let d = `M${-meia} ${y}`;
      const passos = 10 + n;
      const largura = (meia * 2) / passos;
      for (let i = 0; i < passos; i++) d += `q${largura / 2} 7 ${largura} 0`;
      return risco(d, n % 2 ? '#a83f22' : '#b5482a', 2);
    }).join('');
    return sombra(84, 13, 10)
      + caixa(30, -124, 15, 30, '#a5563a') + caixa(27.5, -128, 20, 6, '#7d3b26', 1.5)
      + `<g class="fumaca">${bola(38, -136, 5, '#fff', 5, 'opacity=".7"')}${bola(42, -146, 7, '#fff', 7, 'opacity=".5"')}${bola(39, -159, 9, '#fff', 9, 'opacity=".3"')}</g>`
      + caixa(-62, -60, 124, 60, '#fff1cf') + caixa(-62, -60, 124, 9, '#d9bd8b') + caixa(-62, -9, 124, 9, '#2c7fb8')
      + caixa(-13, -45, 26, 45, '#1f6fa8', 2) + caixa(-10, -42, 20, 42, '#2f8fcb', 1.5) + risco('M0 -42V0', '#1f6fa8', 1.6) + bola(5.5, -20, 1.8, '#ffd42e')
      + janela(-37, -42) + janela(37, -42)
      + p('M-50 -113H50L76 -52C60 -48 -60 -48 -76 -52Z', '#d0603a') + telhas + caixa(-52, -117, 104, 7, '#e27c50', 3.5)
      + caixa(-18, -3, 36, 6, '#b9a88e', 2) + caixa(-22, 1, 44, 5, '#9d8c73', 2);
  }

  function celeiro() {
    return sombra(68, 12, 10)
      + p('M-50 -56L-42 -84L0 -106L42 -84L50 -56V0H-50Z', '#cf3a2b') + risco('M-34 -76V0M-18 -92V0M18 -92V0M34 -76V0', '#a92a1f', 1.6)
      + p('M-59 -54L-49 -90L0 -117L49 -90L59 -54L50 -51L41 -83L0 -105L-41 -83L-50 -51Z', '#7d241c') + risco('M-54 -56L-45 -87L0 -111L45 -87L54 -56', '#a3392d', 2.4)
      + bola(0, -78, 11, '#fff') + bola(0, -78, 8, '#5a1b14') + p('M-7 -75Q0 -83 7 -75L6 -72Q0 -69 -6 -72Z', '#f0c14f')
      + caixa(-24, -46, 48, 46, '#fff') + caixa(-20.5, -42.5, 19, 42.5, '#b83023') + caixa(1.5, -42.5, 19, 42.5, '#b83023')
      + risco('M-19 -41L-3 -2M-3 -41L-19 -2M3 -41L19 -2M19 -41L3 -2', '#fff', 3)
      + bola(-40, -7, 11, '#d9a63e', 9) + bola(-40, -7, 6, '#f0c764', 5) + bola(-40, -7, 2, '#c98f31');
  }

  function barraca() {
    const faixas = [0, 1, 2, 3, 4, 5].map((i) => p(`M${-42 + i * 14} -66H${-28 + i * 14}L${-26.4 + i * 15.4} -42Q${-34.2 + i * 15.4} -34 ${-42 + i * 15.4 - 3.6} -42Z`, i % 2 ? '#fff' : '#d7372c')).join('');
    const cesto = (x, cor) => caixa(x - 10, -27, 20, 9, '#a8713c', 1.5) + [-6, 0, 6].map((d) => bola(x + d, -28, 4, cor)).join('') + bola(x - 3, -32, 3.8, cor) + bola(x + 3, -32, 3.8, cor);
    return sombra(50, 9, 6) + caixa(-39, -48, 4, 48, '#8c5a31') + caixa(35, -48, 4, 48, '#8c5a31')
      + caixa(-42, -20, 84, 20, '#b97b42', 2) + risco('M-42 -10H42', '#8c5a31', 1.6) + caixa(-45, -22, 90, 5, '#d79a5b', 2)
      + cesto(-26, '#e0342b') + cesto(0, '#ffc928') + cesto(26, '#6dbb45') + p('M-42 -66L-34 -72H34L42 -66Z', '#a92a1f') + faixas;
  }

  function poco() {
    return sombra(26, 6, 4) + caixa(-20, -18, 40, 18, '#a9a49a', 5) + risco('M-20 -9H20M-8 -18V-9M8 -18V-9M0 -9V0M-14 -9V0M14 -9V0', '#7f7a70', 1.5) + bola(0, -18, 20, '#c4bfb4', 6) + bola(0, -18, 15, '#1c4f73', 4)
      + caixa(-18, -46, 4, 28, '#8c5a31') + caixa(14, -46, 4, 28, '#8c5a31') + p('M-26 -44L0 -60L26 -44Z', '#c4512f') + risco('M0 -46V-30', '#d9bd8b', 1.6) + caixa(-4, -31, 8, 8, '#a8713c', 1.5);
  }

  // As cores das copas vêm do CSS, que muda com a estação.
  function arvore(rnd, tipo = 'comum') {
    if (tipo === 'araucaria') {
      const galho = (y, w) => risco(`M${-w} ${y - 9}Q0 ${y + 7} ${w} ${y - 9}`, 'var(--pinho2, #2b6a4a)', 8) + risco(`M${-w} ${y - 12}Q0 ${y + 3} ${w} ${y - 12}`, 'var(--pinho, #3c8a5c)', 5);
      return sombra(26, 6) + p('M-5 0L-3 -96H3L5 0Z', '#7a4a2a') + galho(-62, 20) + galho(-78, 30) + galho(-94, 36) + galho(-106, 24);
    }
    const [c1, c2, c3] = tipo === 'ipe' ? ['var(--ipe1, #d99a00)', 'var(--ipe2, #ffc928)', 'var(--ipe3, #ffe169)'] : ['var(--copa1, #2f7a36)', 'var(--copa2, #479a3f)', 'var(--copa3, #76bf4f)'];
    const g = 1 + (rnd() - 0.5) * 0.24;
    const gotas = Array.from({ length: 9 }, () => { const ang = rnd() * 6.28; const r = rnd() * 22; return bola(Math.cos(ang) * r, -62 + Math.sin(ang) * r * 0.8, 2.6, c3, 2.2); }).join('');
    return `${sombra(30, 7)}<g transform="scale(${g.toFixed(3)})">${p('M-6 1C-4 -14 -4 -24 -9 -38H9C4 -24 4 -14 7 1Z', '#7a4a2a')}${p('M1 1C2 -14 2 -24 5 -38H9C4 -24 4 -14 7 1Z', '#5e3720')}
      ${bola(0, -48, 31, c1, 23)}${bola(-17, -58, 19, c1, 18)}${bola(18, -58, 19, c1, 18)}${bola(0, -64, 27, c2, 22)}${bola(-14, -62, 14, c2, 13)}${bola(-7, -73, 15, c3, 10, 'opacity=".75"')}${gotas}</g>`;
  }

  const moita = () => sombra(18, 5, 3) + bola(-9, -8, 11, 'var(--copa1, #2f7a36)', 9) + bola(9, -8, 11, 'var(--copa1, #2f7a36)', 9) + bola(0, -12, 13, 'var(--copa2, #479a3f)', 11) + bola(-4, -16, 6, 'var(--copa3, #76bf4f)', 4);
  const pedra = () => sombra(13, 4, 3) + p('M-13 0C-14 -10 -6 -15 2 -14C11 -13 14 -6 13 0Z', '#9c9a94') + p('M-9 -4C-8 -10 -3 -13 3 -12C1 -8 -4 -5 -9 -4Z', '#c3c1ba');
  const toco = () => sombra(13, 4, 3) + p('M-11 -10V-1C-15 2 15 2 11 -1V-10Z', '#7a4a2a') + bola(0, -10, 11, '#d9ab74', 5) + `<ellipse cx="0" cy="-10" rx="6" ry="2.6" fill="none" stroke="#a8713c" stroke-width="1.4"/>`;
  const flor = (cor) => risco('M0 0V-7', '#3f8a38', 1.4) + [0, 72, 144, 216, 288].map((g) => `<circle transform="rotate(${g} 0 -8)" cx="0" cy="-10.4" r="1.8" fill="${cor}"/>`).join('') + bola(0, -8, 1.4, '#fff3b0');
  const tufo = () => p('M-6 0L-8 -7L-3 -2L-1 -10L2 -2L7 -8L6 0Z', 'var(--sombra, #3f6d22)', 'opacity=".55"');

  function cerca(largura) {
    const n = Math.max(1, Math.round(largura / 26));
    const passo = largura / n;
    return `<g>${risco(`M0 -7H${largura}M0 -15H${largura}`, '#c9935a', 3.4)}${risco(`M0 -5.6H${largura}M0 -13.6H${largura}`, '#9a672c', 1)}${Array.from({ length: n + 1 }, (_, i) => p(`M${i * passo - 3} 1V-19L${i * passo} -22L${i * passo + 3} -19V1Z`, '#b97b42')).join('')}</g>`;
  }

  function lago(rx, ry) {
    return bola(0, 0, rx + 6, '#d9bd8b', ry + 5) + bola(0, 0, rx, '#2f86bd', ry) + bola(0, 2, rx * 0.9, '#4aa6d8', ry * 0.82) + risco(`M${-rx * 0.5} ${-ry * 0.2}h${rx * 0.4}M${rx * 0.05} ${ry * 0.3}h${rx * 0.45}`, '#bfe6f8', 2)
      + p(`M${rx * 0.35} ${-ry * 0.35}a8 4.6 0 1 1 -7 -3l3 4z`, '#4c9a3c') + bola(rx * 0.35 - 6, -ry * 0.35 - 2, 2.8, '#ff9cc2');
  }

  function espantalho() {
    return sombra(14, 4, 2) + risco('M0 0V-46M-22 -34H22', '#8c5a31', 4) + p('M-13 -40H13L11 -14H-11Z', '#d7372c') + p('M-22 -39H22V-30H-22Z', '#d7372c') + risco('M-24 -36l-4 -3M-24 -33l-5 1M24 -36l4 -3M24 -33l5 1', '#e8c057', 2)
      + bola(0, -50, 10, '#eac98d') + bola(-3.6, -51, 1.4, '#2a1a12') + bola(3.6, -51, 1.4, '#2a1a12') + risco('M-4 -46.5Q0 -44 4 -46.5', '#2a1a12', 1.4) + bola(0, -56, 16, '#d9a63e', 4) + p('M-9 -57C-8 -70 8 -70 9 -57Z', '#efc45a');
  }

  function cachorro() {
    // vira-lata caramelo, olhando para a direita
    const c = '#d98f3f';
    return `<svg class="bicho" viewBox="0 0 50 40" aria-hidden="true">${bola(25, 37, 17, '#10240d', 3, 'opacity=".25"')}
      <path class="rabo" d="M9 22C3 20 2 12 6 9" fill="none" stroke="${c}" stroke-width="4.4" stroke-linecap="round"/>
      <g class="perna e">${caixa(11, 25, 4.6, 12, '#b87430', 2)}${caixa(29, 25, 4.6, 12, '#b87430', 2)}</g><g class="perna d">${caixa(15, 25, 4.6, 12, c, 2)}${caixa(25, 25, 4.6, 12, c, 2)}</g>
      ${p('M8 21C8 15 14 15 20 15H30C35 16 36 22 34 27C28 30 14 30 10 28C8 26 8 24 8 21Z', c)}${p('M27 25C31 22 34 22 35 24C34 28 30 29 27 28Z', '#fbe3bd')}
      <g class="cabeca">${p('M28 15C27 6 38 3 42 9C46 11 49 14 48 17C46 21 40 22 36 22C31 22 28 19 28 15Z', c)}${p('M40 14C44 12 49 14 48 17C46 21 41 21 39 19Z', '#fbe3bd')}${p('M31 6C27 4 24 9 26 15C29 16 32 13 33 8Z', '#9b5a22')}${bola(47.4, 13.8, 1.9, '#2a1a12', 1.5)}${bola(38.4, 11.6, 1.6, '#2a1a12', 2)}</g>${p('M28 19Q32 24 38 21L37 24Q32 27 27.6 22Z', '#d7372c')}</svg>`;
  }

  function galinha(cor = '#fff') {
    return `<svg class="bicho" viewBox="0 0 28 26" aria-hidden="true">${bola(14, 24, 9, '#10240d', 2, 'opacity=".25"')}${risco('M12 19V24M16 19V24', '#e39a10', 1.6)}
      ${p('M4 7C2 12 4 20 12 20.5C20 21 23 16 22 11C18 14 11 13 4 7Z', cor)}${p('M8 12C10 17 15 17 17 13C14 14 11 13.5 8 12Z', '#10240d', 'opacity=".12"')}<g class="cabeca">${p('M16 14C15 6 17 3 20 3C24 3 24 8 22.6 14Z', cor)}${p('M17.6 4C17 0 20 1 20 2C21 -0.4 23.4 0.6 22.6 4Z', '#d7372c')}${p('M23 6L27 7.6L23 9Z', '#f0a21a')}${bola(21, 6.4, 1, '#2a1a12')}${bola(22.6, 10.6, 1.4, '#d7372c', 2)}</g></svg>`;
  }

  root.Cenario = { p, risco, bola, caixa, sorteio, casa, celeiro, barraca, poco, arvore, moita, pedra, toco, flor, tufo, cerca, lago, espantalho, cachorro, galinha };
})(globalThis);
