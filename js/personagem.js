// Desenha as pessoas do jogo em SVG, a partir de uma aparência (um objeto simples).
// O mesmo desenho serve para o criador, a historinha e a fazenda. O CSS anima
// braços e pernas pelas classes .perna e .braco.
(function (root) {
  'use strict';

  const TINTA = '#2a1a12';

  const PELES = ['#ffdcc2', '#f3c19a', '#dfa06f', '#c07d4d', '#985a35', '#6f3e25', '#4e2a1a'];
  const CABELOS_COR = ['#1f1512', '#4a2a18', '#7d4522', '#b9762f', '#e8b64a', '#c4431f', '#b9b4ae', '#d84f8c', '#2f8f8a'];
  const OLHOS = ['#2a1a12', '#6b3d1c', '#2f7a45', '#2b6cb0'];
  const ROUPAS_COR = ['#d7372c', '#f0862a', '#f2c230', '#3f9a4b', '#2283c4', '#6a4bb0', '#e0588f', '#f4efe6'];

  // Cada lista vira uma linha de opções na tela de criação.
  const CABELOS = { curto: 'Curto', raspado: 'Raspado', cacheado: 'Cacheado', black: 'Black', medio: 'Médio', longo: 'Longo', trancas: 'Tranças', coque: 'Coque', rabo: 'Rabo de cavalo' };
  const CHAPEUS = { nenhum: 'Sem chapéu', palha: 'Palha', couro: 'Couro', bone: 'Boné', lenco: 'Lenço', flor: 'Flor' };
  const ROSTOS = { liso: 'Sem detalhe', oculos: 'Óculos', sardas: 'Sardas', bigode: 'Bigode', barba: 'Barba' };
  const ROUPAS = { macacao: 'Macacão', xadrez: 'Xadrez', camiseta: 'Camiseta', vestido: 'Vestido' };

  const PADRAO = { pele: 2, cabelo: 'curto', corCabelo: 1, olhos: 0, rosto: 'liso', chapeu: 'palha', roupa: 'macacao', corRoupa: 0 };

  // Os ajudantes de Regras.TEAM.
  const EQUIPE = {
    cida: { pele: 5, cabelo: 'black', corCabelo: 0, olhos: 0, rosto: 'liso', chapeu: 'lenco', roupa: 'vestido', corRoupa: 1 },
    tiao: { pele: 3, cabelo: 'curto', corCabelo: 1, olhos: 1, rosto: 'bigode', chapeu: 'palha', roupa: 'xadrez', corRoupa: 0 },
    jurema: { pele: 4, cabelo: 'trancas', corCabelo: 0, olhos: 0, rosto: 'liso', chapeu: 'flor', roupa: 'macacao', corRoupa: 6 },
    bento: { pele: 0, cabelo: 'curto', corCabelo: 5, olhos: 3, rosto: 'barba', chapeu: 'bone', roupa: 'macacao', corRoupa: 4 },
    zeca: { pele: 2, cabelo: 'cacheado', corCabelo: 1, olhos: 1, rosto: 'sardas', chapeu: 'nenhum', roupa: 'camiseta', corRoupa: 2 },
    nair: { pele: 1, cabelo: 'coque', corCabelo: 6, olhos: 2, rosto: 'oculos', chapeu: 'nenhum', roupa: 'vestido', corRoupa: 5 },
    raimundo: { pele: 6, cabelo: 'raspado', corCabelo: 6, olhos: 0, rosto: 'barba', chapeu: 'couro', roupa: 'xadrez', corRoupa: 3 },
    iara: { pele: 3, cabelo: 'longo', corCabelo: 0, olhos: 0, rosto: 'liso', chapeu: 'flor', roupa: 'camiseta', corRoupa: 3 },
  };

  const CAMPOS = {
    pele: PELES.length, corCabelo: CABELOS_COR.length, olhos: OLHOS.length, corRoupa: ROUPAS_COR.length,
    cabelo: CABELOS, chapeu: CHAPEUS, rosto: ROSTOS, roupa: ROUPAS,
  };

  // Aceita só valores conhecidos; o resto volta ao padrão.
  function limpar(a) {
    const limpo = {};
    for (const [campo, aceita] of Object.entries(CAMPOS)) {
      const v = a?.[campo];
      const vale = typeof aceita === 'number' ? Number.isInteger(v) && v >= 0 && v < aceita : typeof v === 'string' && Object.hasOwn(aceita, v);
      limpo[campo] = vale ? v : PADRAO[campo];
    }
    return limpo;
  }

  function sortear(sorte = Math.random) {
    const um = (aceita) => (typeof aceita === 'number' ? Math.floor(sorte() * aceita) : Object.keys(aceita)[Math.floor(sorte() * Object.keys(aceita).length)]);
    return Object.fromEntries(Object.entries(CAMPOS).map(([campo, aceita]) => [campo, um(aceita)]));
  }

  // Clareia (k > 0) ou escurece (k < 0) uma cor.
  function tom(cor, k) {
    const alvo = k > 0 ? 255 : 0;
    return `#${[1, 3, 5].map((i) => {
      const c = parseInt(cor.slice(i, i + 2), 16);
      return Math.round(c + (alvo - c) * Math.abs(k)).toString(16).padStart(2, '0');
    }).join('')}`;
  }

  const p = (d, cor, resto = '') => `<path d="${d}" fill="${cor}" ${resto}/>`;
  const risco = (d, cor, w) => `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const bola = (x, y, rx, cor, ry = rx) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${cor}"/>`;

  // ---- cabelo: a parte de trás fica atrás do corpo, a da frente por cima do rosto ----
  function cabelo(a, lado) {
    const c = CABELOS_COR[a.corCabelo];
    const luz = tom(c, 0.2);
    const sombra = tom(c, -0.28);
    const costas = lado === 'costas';
    const perfil = lado === 'lado';
    const touca = costas
      ? p('M12 30C10 8 50 8 48 30C48 41 42 46 30 46C18 46 12 41 12 30Z', c) + risco('M20 18Q30 11 40 18', luz, 2.4)
      : perfil
        ? p('M43 22C42 8 14 6 12 27C12 38 16 42 21 43C24 40 25 35 25 30C31 29 38 27 43 22Z', c) + risco('M19 18Q26 11 35 15', luz, 2.4)
        : p('M12 30C9 7 51 7 48 30C47 25 44 22 41 20C35 24 24 25 18 21C15 23 13 26 12 30Z', c) + risco('M20 16Q27 11 35 13', luz, 2.4);
    const cachos = (lista, r) => lista.map(([x, y], i) => bola(x, y, r, c) + (i % 3 === 1 ? bola(x - 1, y - 1.5, r * 0.5, luz) : '')).join('');
    const tranca = (x, y) => [0, 1, 2, 3].map((i) => bola(x, y + i * 6, 4.3 - i * 0.4, i % 2 ? luz : c, 3.9)).join('') + bola(x, y + 23, 2.6, '#e5457f');

    switch (a.cabelo) {
      case 'raspado': {
        const pelo = costas ? 'M13 28C12 9 48 9 47 28C47 36 42 40 30 40C18 40 13 36 13 28Z' : perfil ? 'M42 20C39 9 15 8 13 28C14 33 17 35 21 35C22 28 30 21 42 20Z' : 'M13 27C12 9 48 9 47 27C43 17 17 17 13 27Z';
        return { tras: '', frente: p(pelo, c, 'opacity=".72"') };
      }
      case 'cacheado': {
        const topo = costas
          ? [[15, 20], [22, 14], [30, 12], [38, 14], [45, 20], [14, 29], [22, 24], [30, 22], [38, 24], [46, 29], [18, 37], [26, 34], [34, 34], [42, 37], [30, 41], [23, 42], [37, 42]]
          : perfil ? [[39, 16], [32, 12], [24, 12], [17, 17], [14, 25], [22, 21], [30, 18], [15, 33], [20, 38], [21, 29]]
            : [[14, 24], [17, 17], [24, 13], [31, 12], [38, 14], [44, 19], [46, 25], [22, 19], [30, 18], [38, 19], [13, 31], [47, 31]];
        return { tras: '', frente: (costas ? touca : '') + cachos(topo, 5.6) };
      }
      case 'black': {
        const base = perfil ? bola(26, 22, 22, c, 20) : bola(30, 23, 25, c, 22);
        const brilho = risco('M15 14Q24 5 36 7', luz, 2.6);
        if (costas) return { tras: '', frente: bola(30, 25, 25, c, 23) + brilho };
        const testa = perfil ? p('M44 21C40 8 14 8 13 27C14 35 18 39 21 39C22 30 32 24 44 21Z', c) : p('M12 31C9 6 51 6 48 31C46 24 42 20 30 20C18 20 14 24 12 31Z', c);
        return { atrasCabeca: base + brilho, tras: '', frente: testa };
      }
      case 'medio':
        return {
          tras: costas ? '' : perfil ? p('M12 24C8 40 10 50 16 52C22 53 25 50 25 42L24 24Z', sombra) : p('M11 26C8 42 10 50 15 51H45C50 50 52 42 49 26Z', sombra),
          frente: costas ? p('M11 28C9 7 51 7 49 28C51 42 50 50 45 52Q30 55 15 52C10 50 9 42 11 28Z', c) + risco('M20 18Q30 11 40 18M22 34V47M30 32V49M38 34V47', luz, 1.8)
            : touca + (perfil ? '' : p('M12 27C9 38 11 45 15 46C17 40 15 32 17 24Z', c) + p('M48 27C51 38 49 45 45 46C43 40 45 32 43 24Z', c)),
        };
      case 'longo':
        return {
          tras: costas ? '' : perfil ? p('M12 22C5 42 6 58 13 63C21 65 26 58 25 44L24 24Z', sombra) : p('M11 26C6 46 7 58 13 62H47C53 58 54 46 49 26Z', sombra),
          frente: costas ? p('M11 28C9 7 51 7 49 28C53 46 52 58 46 63Q30 67 14 63C8 58 7 46 11 28Z', c) + risco('M20 18Q30 11 40 18M21 34V58M30 32V60M39 34V58', luz, 1.8)
            : touca + (perfil ? '' : p('M12 26C7 42 9 54 14 57C18 48 14 34 17 24Z', c) + p('M48 26C53 42 51 54 46 57C42 48 46 34 43 24Z', c)),
        };
      case 'trancas':
        return { tras: '', frente: touca + (perfil ? tranca(17, 42) : tranca(13, 41) + tranca(47, 41)) + (costas ? risco('M30 11V45', sombra, 1.6) : '') };
      case 'coque': {
        const x = perfil ? 19 : 30;
        return { atrasCabeca: bola(x, 7, 8.5, c, 8) + risco(`M${x - 4} 4Q${x} 1 ${x + 4} 4`, luz, 2), tras: '', frente: touca + (costas ? bola(30, 11, 8, tom(c, 0.08), 7) : '') };
      }
      case 'rabo': {
        const rabo = perfil ? p('M15 16C2 14 -1 32 5 45C10 41 12 30 17 24Z', c) + bola(14, 19, 3.2, '#e5457f')
          : costas ? p('M24 20C20 36 23 50 30 58C37 50 40 36 36 20Z', tom(c, 0.1)) + bola(30, 20, 5, '#e5457f', 3)
            : p('M44 13C57 14 58 32 53 43C48 38 48 27 43 20Z', c);
        return { atrasCabeca: costas ? '' : rabo, tras: '', frente: touca + (costas ? rabo : '') };
      }
      default: // curto
        return {
          tras: '',
          frente: touca + (costas ? '' : perfil ? p('M30 12L45 15L41 23Z', c) : p('M27 12C35 11 43 14 45 22C39 21 32 21 26 24C28 20 28 16 27 12Z', luz, 'opacity=".55"')),
        };
    }
  }

  function chapeu(a, lado) {
    const perfil = lado === 'lado';
    const costas = lado === 'costas';
    switch (a.chapeu) {
      case 'palha':
        return bola(30, 19, 27, '#c98f31', 8.5) + bola(30, 17.4, 27, '#efc45a', 8)
          + p('M15 17C15 -2 45 -2 45 17C40 21 20 21 15 17Z', '#f8d77a') + p('M15 13.5C22 18 38 18 45 13.5V17.5C38 21.5 22 21.5 15 17.5Z', '#d7372c')
          + risco('M20 7Q30 1 40 7M7 18Q12 14 14 14M53 18Q48 14 46 14', '#d9a63e', 1.3);
      case 'couro':
        return p('M2 21C6 8 12 12 16 14H44C48 12 54 8 58 21C46 25 14 25 2 21Z', '#6d3f1f') + p('M15 17C13 0 24 3 30 5C36 3 47 0 45 17C40 20 20 20 15 17Z', '#94592c')
          + p('M15 13C22 17 38 17 45 13V16.5C38 20 22 20 15 16.5Z', '#4b2812') + (costas ? '' : p('M30 11L31.6 14.4L35 14.8L32.5 17.2L33.2 20.6L30 19L26.8 20.6L27.5 17.2L25 14.8L28.4 14.4Z', '#f2c230'));
      case 'bone': {
        const c = ROUPAS_COR[a.corRoupa];
        const copa = p('M12 22C10 3 50 3 48 22C38 18 22 18 12 22Z', c) + risco('M30 7V18', tom(c, -0.2), 1.2) + bola(30, 7.6, 2, tom(c, -0.25));
        if (costas) return copa + p('M23 19Q30 12 37 19Z', tom(c, -0.35));
        return copa + (perfil ? p('M34 18C44 16 56 19 58 23C50 25 40 24 34 22Z', tom(c, -0.22)) : p('M13 21C20 14 40 14 47 21C42 27 18 27 13 21Z', tom(c, -0.22)));
      }
      case 'lenco': {
        const c = ROUPAS_COR[a.corRoupa];
        const claro = tom(c, 0.55);
        const pano = costas ? p('M11 25C9 6 51 6 49 25C46 34 36 40 30 44C24 40 14 34 11 25Z', c) : perfil ? p('M44 19C40 6 12 5 11 25C11 33 14 37 19 39C24 33 34 22 44 19Z', c) + p('M13 35L6 43L16 42Z', tom(c, -0.2))
          : p('M11 27C9 6 51 6 49 27C45 18 37 16 30 16C23 16 15 18 11 27Z', c);
        const bolinhas = (perfil ? [[20, 17], [28, 12], [17, 27], [36, 14]] : costas ? [[20, 18], [30, 14], [40, 18], [24, 27], [36, 27], [30, 35]] : [[18, 18], [26, 12], [35, 12], [43, 19]]);
        return pano + bolinhas.map(([x, y]) => bola(x, y, 1.5, claro)).join('');
      }
      case 'flor': {
        const x = perfil ? 24 : costas ? 17 : 44;
        return [0, 72, 144, 216, 288].map((g) => `<ellipse transform="rotate(${g} ${x} 17)" cx="${x}" cy="12.6" rx="3.2" ry="4.2" fill="#ff6fa5"/>`).join('') + bola(x, 17, 2.8, '#ffd42e');
      }
      default: return '';
    }
  }

  function rosto(a, pele, lado) {
    if (lado === 'costas') return '';
    const olho = OLHOS[a.olhos];
    const pelo = CABELOS_COR[a.corCabelo];
    const escura = tom(pele, -0.3);
    const umOlho = (x) => `<g class="olho">${bola(x, 30.5, 2.7, olho, 3.7)}${bola(x + 0.9, 29, 1, '#fff')}</g>`;
    if (lado === 'lado') {
      const extra = { oculos: `<circle cx="38" cy="30.5" r="5" fill="#ffffff55" stroke="${TINTA}" stroke-width="1.5"/>${risco('M33 30L19 28', TINTA, 1.5)}`,
        sardas: bola(34, 36, 0.9, escura) + bola(37, 37.4, 0.9, escura) + bola(40, 36, 0.9, escura),
        bigode: p('M35 38C39 35 44 36 45 39C41 40 38 40 35 38Z', pelo), barba: p('M22 33C22 46 32 48 40 46C45 44 46 40 45 38C41 40 36 38 33 36C28 37 25 36 22 33Z', pelo) }[a.rosto] || '';
      return bola(31, 36.5, 3, '#f0564a55', 2) + (a.rosto === 'barba' ? extra : '') + umOlho(38) + risco('M35.5 25.2Q38 23.8 41 25', tom(pelo, -0.1), 1.6) + risco('M38 40.5Q41 41.5 43 39.6', TINTA, 1.5) + (a.rosto === 'barba' ? '' : extra);
    }
    const extra = {
      oculos: `<g fill="#ffffff55" stroke="${TINTA}" stroke-width="1.5"><circle cx="23" cy="30.5" r="5.4"/><circle cx="37" cy="30.5" r="5.4"/></g>${risco('M28.4 30Q30 29 31.6 30', TINTA, 1.5)}`,
      sardas: [[20, 36], [22.6, 37.6], [25, 36], [35, 36], [37.4, 37.6], [40, 36]].map(([x, y]) => bola(x, y, 0.9, escura)).join(''),
      bigode: p('M30 36.4C26 33.8 21 36.4 20.6 39.4C25 40.4 28 39.8 30 38C32 39.8 35 40.4 39.4 39.4C39 36.4 34 33.8 30 36.4Z', pelo),
      barba: p('M13.6 31C13 44 21 49.5 30 49.5C39 49.5 47 44 46.4 31C44 37 38 36.6 30 36.6C22 36.6 16 37 13.6 31Z', pelo) + p('M25.5 40.4Q30 44.6 34.5 40.4Q30 39.2 25.5 40.4Z', '#fff'),
    }[a.rosto] || '';
    return (a.rosto === 'barba' ? extra : '') + bola(18.6, 36.4, 3, '#f0564a55', 2) + bola(41.4, 36.4, 3, '#f0564a55', 2) + umOlho(23) + umOlho(37)
      + risco('M20 25Q23 23.4 26 24.8M34 24.8Q37 23.4 40 25', tom(pelo, -0.1), 1.6)
      + (a.rosto === 'barba' ? '' : risco(a.rosto === 'bigode' ? 'M27.5 41.4Q30 43 32.5 41.4' : 'M26 38.6Q30 42.4 34 38.6', TINTA, 1.6) + extra);
  }

  // Cada desenho precisa de um id próprio: padrões de SVG somem se o primeiro dono estiver escondido.
  let serie = 0;

  // ---- roupa: devolve cores das pernas e mangas, e o tronco pronto ----
  function roupa(a, lado) {
    const c = ROUPAS_COR[a.corRoupa];
    const escura = tom(c, -0.2);
    const perfil = lado === 'lado';
    const costas = lado === 'costas';
    const [e, d] = perfil ? [22, 38] : [19, 41];
    const tronco = `M${e + 3} 43H${d - 3}C${d} 43 ${d + 0.5} 46 ${d} 50L${d - 0.6} 66H${e + 0.6}L${e} 50C${e - 0.5} 46 ${e} 43 ${e + 3} 43Z`;
    if (a.roupa === 'xadrez') {
      const id = `xadrez${serie += 1}`;
      return {
        calca: '#3d5a86', manga: c, defs: `<pattern id="${id}" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="${c}"/><path d="M0 1.8H7M1.8 0V7" stroke="${tom(c, -0.42)}" stroke-width="2.2" opacity=".55"/><path d="M0 5.4H7M5.4 0V7" stroke="#fff" stroke-width=".8" opacity=".6"/></pattern>`,
        tronco: p(tronco, `url(#${id})`) + (costas ? '' : perfil ? '' : risco('M30 45V62', tom(c, -0.4), 1.2) + p('M25 43L30 48L35 43Z', '#fff'))
          + p(`M${e + 0.5} 62H${d - 0.5}V66.5H${e + 0.5}Z`, '#5b3419') + (costas ? '' : p(`M${perfil ? 35 : 28} 61.6H${perfil ? 38 : 32}V67H${perfil ? 35 : 28}Z`, '#f2c230')),
      };
    }
    if (a.roupa === 'camiseta') {
      return { calca: '#a07a4a', manga: c, curta: true, bermuda: true, tronco: p(tronco, c) + (costas ? '' : perfil ? p('M30 50H38V55H30Z', tom(c, 0.4)) : p('M19 50H41V55.5H19Z', tom(c, 0.45))) + p(`M${e + 1} 63H${d - 1}V67H${e + 1}Z`, escura) };
    }
    if (a.roupa === 'vestido') {
      const saia = perfil ? 'M23 44H37L42 69C36 72.5 24 72.5 18 69Z' : 'M21 43H39L46 69C38 73 22 73 14 69Z';
      return { calca: null, manga: c, curta: true, tronco: p(saia, c) + p(perfil ? 'M23 55H38.6L39.2 58H22.4Z' : 'M18.4 55H41.6L42.4 58.4H17.6Z', tom(c, -0.35)) + p(perfil ? 'M18.4 66.4Q30 71 41.4 66.4L42 69C36 72.5 24 72.5 18 69Z' : 'M14.8 66.4Q30 71.4 45.2 66.4L46 69C38 73 22 73 14 69Z', tom(c, 0.5))
        + (costas ? '' : perfil ? '' : p('M24 43Q30 49 36 43Z', '#fff')) };
    }
    const jeans = '#3f6ea8';
    const luz = tom(jeans, 0.2);
    return {
      calca: jeans, manga: c,
      tronco: p(tronco, c) + (costas
        ? p('M20 55H40L40 67H20Z', jeans) + risco('M23 44L36 56M37 44L24 56', jeans, 3.4)
        : perfil ? p('M23 51H38L37.6 67H22.6Z', jeans) + risco('M29 44V52', jeans, 3.6)
          : p('M22.5 50H37.5V56H40.4V67H19.6V56H22.5Z', jeans) + risco('M23.6 44V51M36.4 44V51', jeans, 3.4) + bola(24, 51.6, 1.5, '#f2c230') + bola(36, 51.6, 1.5, '#f2c230') + p('M26 54H34V59.5Q30 61.5 26 59.5Z', luz)),
    };
  }

  // ---- objetos na mão ----
  const NA_MAO = {
    regador: `<g transform="translate(-6 -3)">${p('M0 6H13V17H0Z', '#2c8fce')}${p('M0 6H13V9H0Z', '#6cc0ee')}${risco('M13 14L21 6', '#2c8fce', 3)}${risco('M19 4L24 8', '#6cc0ee', 2.6)}${risco('M2 6C2 -2 11 -2 11 6', '#1c6a9e', 2)}</g>`,
    enxada: `<g>${risco('M0 -26V20', '#a8713c', 2.8)}${p('M-1 -28H11C12 -24 9 -21 1 -22Z', '#8b949c')}</g>`,
    cesta: `<g transform="translate(-9 -1)">${p('M0 4H18L15.6 14H2.4Z', '#c48a45')}${risco('M1.4 8H16.8M2.4 11.4H15.8', '#9a672c', 1.2)}${bola(5, 3, 3.4, '#e0342b')}${bola(11, 2.4, 3.6, '#ffc928')}${bola(15, 3.6, 2.8, '#6dbb45')}</g>`,
  };

  // Desenho completo. lado: 'frente', 'costas' ou 'lado' (olhando para a direita).
  function desenhar(aparencia, { lado = 'frente', mao = '', caixa = false, busto = false, pose = null } = {}) {
    const a = limpar(aparencia);
    const pele = PELES[a.pele];
    const sombraPele = tom(pele, -0.14);
    const r = roupa(a, lado);
    const h = cabelo(a, lado);
    const perfil = lado === 'lado';
    const costas = lado === 'costas';
    const bota = '#6b3d1f';

    // Na fazenda, a pose vem pronta em graus; na página, quem mexe é o CSS.
    const gira = (g, x, y) => (g ? ` transform="rotate(${g} ${x} ${y})"` : '');
    const passo = pose?.passo || 0;
    const perna = (x, cls) => `<g class="perna ${cls}"${gira((cls === 'e' ? 1 : -1) * passo * (perfil ? 1 : 0.35), x + 4, 62)}>${p(`M${x} 62H${x + 8}V75H${x}Z`, r.calca && !r.bermuda ? r.calca : sombraPele)}${r.bermuda ? p(`M${x - 0.6} 62H${x + 8.6}V69.5H${x - 0.6}Z`, r.calca) : ''}${p(perfil ? `M${x - 0.6} 72H${x + 8.4}V75C${x + 12} 75.4 ${x + 12.4} 80 ${x + 11.6} 80H${x - 0.6}Z` : `M${x - 0.8} 72H${x + 8.8}V77.4Q${x + 8.8} 80 ${x + 6} 80H${x + 2}Q${x - 0.8} 80 ${x - 0.8} 77.4Z`, bota)}</g>`;
    const braco = (x, cls, objeto = '') => `<g class="braco ${cls}" style="transform-origin:${x}px 47px"${gira(cls === 'd' && pose?.braco ? pose.braco : caixa && pose ? 180 : (cls === 'd' ? 1 : -1) * passo * (perfil ? 0.8 : 0.25), x, 47)}>${risco(`M${x} 47V${r.curta ? 51 : 57}`, tom(r.manga, cls === 'tras' ? -0.25 : -0.08), 7.4)}${r.curta ? risco(`M${x} 54V58`, pele, 5.6) : ''}${bola(x, 61, 3.8, pele)}${objeto ? `<g transform="translate(${x} 61)">${objeto}</g>` : ''}</g>`;

    const cabeca = perfil
      ? p('M14 28C14 12 44 11 44 27C44.4 29.6 47.6 31.6 47 33.6C46.6 35 45 35 45 36C45 43 38 47 30 46.5C20 46 14 40 14 28Z', pele) + bola(22.5, 32.5, 3.6, sombraPele, 4.4)
      : bola(13, 32, 3.6, sombraPele, 4.4) + bola(47, 32, 3.6, sombraPele, 4.4) + p('M13 28C13 10 47 10 47 28C47 41 40 47.4 30 47.4C20 47.4 13 41 13 28Z', costas ? sombraPele : pele);

    const objeto = NA_MAO[mao] || '';
    const pernas = perfil ? perna(26, 'd') + perna(26, 'e') : perna(20.6, 'e') + perna(31.4, 'd');
    const bracos = perfil ? braco(30, 'd', objeto) : braco(16.6, 'e') + braco(43.4, 'd', objeto);
    const carga = caixa ? `<g class="carga" transform="translate(12 -20)">${p('M0 6H36V25H0Z', '#c48a45')}${risco('M0 12H36M0 18.6H36', '#8f5f2a', 1.6)}${p('M0 6H5V25H0ZM31 6H36V25H31Z', '#a8713c')}${bola(9, 4, 5, '#e0342b')}${bola(19, 3, 5.6, '#ffc928')}${bola(28, 4, 4.8, '#6dbb45')}</g>` : '';

    return `<svg class="${busto ? 'icone' : 'pessoa'}" viewBox="${pose ? '-14 -30 90 118' : busto ? '0 -4 60 60' : '0 0 60 84'}"${pose ? ' xmlns="http://www.w3.org/2000/svg" width="270" height="354"' : ''} aria-hidden="true" focusable="false">${r.defs ? `<defs>${r.defs}</defs>` : ''}
      ${pose ? '' : '<ellipse cx="30" cy="80" rx="16" ry="3.8" fill="#10240d" opacity=".28"/>'}
      <g class="corpo"${pose ? ` transform="translate(0 ${pose.pulo || 0}) rotate(${pose.inclina || 0} 30 80)"` : ''}>${costas ? '' : h.tras}${perfil ? braco(30, 'tras') : ''}${pernas}${r.tronco}${costas ? h.tras : ''}${bracos}
      <g class="cabeca">${h.atrasCabeca || ''}${cabeca}${rosto(a, pele, lado)}${h.frente}${chapeu(a, lado)}</g>${carga}</g></svg>`;
  }

  root.Personagem = { PELES, CABELOS_COR, OLHOS, ROUPAS_COR, CABELOS, CHAPEUS, ROSTOS, ROUPAS, PADRAO, EQUIPE, limpar, sortear, desenhar, tom };
})(globalThis);
