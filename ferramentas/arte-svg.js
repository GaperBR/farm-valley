// Desenhos de origem, em SVG. O jogo não carrega este arquivo: gerar-pixels.js
// transforma cada desenho em pixel art e grava o resultado em js/arte.js.
(function (root) {
  'use strict';

  const at = (x, y, k, body) => `<g transform="translate(${x} ${y}) scale(${k})">${body}</g>`;
  const leaf = (rot, len, wide, fill) =>
    `<path transform="rotate(${rot})" fill="${fill}" d="M0 0C${-wide} ${-len * 0.35} ${-wide * 0.7} ${-len * 0.8} 0 ${-len}C${wide * 0.7} ${-len * 0.8} ${wide} ${-len * 0.35} 0 0Z"/>`;
  const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;

  const lettuce = [
    ...[-78, -40, 0, 40, 78].map((r) => leaf(r, 24, 12, '#3f8f3a')),
    ...[-55, -20, 20, 55].map((r) => leaf(r, 20, 10, '#6dbb45')),
    ...[-28, 0, 28].map((r) => leaf(r, 14, 7, '#b4e06a')),
  ].join('');

  const corn = `<path d="M-2 0L-1 -62H1L2 0Z" fill="#3b7d34"/>
    ${leaf(-52, 34, 7, '#4c9a3c')}${leaf(50, 36, 7, '#3f8a38')}
    ${at(0, -24, 1, leaf(-44, 30, 6, '#5fae45') + leaf(46, 28, 6, '#4c9a3c'))}
    <path d="M0 -60L-7 -74M0 -60L0 -78M0 -60L7 -74" stroke="#d9b45b" stroke-width="2.4" stroke-linecap="round"/>
    <g class="fruto" transform="translate(5 -26) rotate(16)"><ellipse rx="7" ry="15" fill="#ffc928"/>
      <path d="M-3 -11V11M3 -11V11M-6 -5H6M-7 2H7" stroke="#e39a10" stroke-width="1.3"/>
      <path d="M-8 0C-9 12 -4 18 0 19C4 18 9 12 8 0C5 9 -5 9 -8 0Z" fill="#7cc04c"/></g>`;

  const tomato = `<path d="M0 2V-74" stroke="#c9975a" stroke-width="4" stroke-linecap="round"/>
    ${[[-10, -14, -64], [11, -20, 60], [-9, -36, -56], [10, -42, 52], [0, -52, -12], [0, -50, 28]]
      .map(([x, y, r]) => at(x / 3, y, 1, leaf(r, 28, 11, y < -40 ? '#5dac46' : '#3d8a3e'))).join('')}
    <g class="fruto">${[[-14, -16, 9], [13, -24, 10], [-9, -42, 8], [10, -50, 7]]
      .map(([x, y, r]) => dot(x, y, r, '#e0342b') + dot(x - r / 3, y - r / 3, r / 4, '#ff9b85')
        + `<path d="M${x - 5} ${y - r + 1}L${x} ${y - r + 4}L${x + 5} ${y - r + 1}L${x} ${y - r - 2}Z" fill="#2f7436"/>`).join('')}</g>`;

  const coffee = `<path d="M-3 2L-2 -50H2L3 2Z" fill="#7a4a2a"/>
    ${[[-6, 84], [-20, 74], [-34, 62], [-46, 44]].map(([y, r], i) =>
      at(0, y, 1, leaf(-r, 34 - i * 3, 11, i % 2 ? '#1f6b43' : '#2a7f4d') + leaf(r, 34 - i * 3, 11, i % 2 ? '#2a7f4d' : '#1f6b43'))).join('')}
    ${at(0, -48, 1, leaf(0, 26, 10, '#3c9a5c'))}
    <g class="fruto">${[[-11, -12], [-19, -17], [12, -14], [20, -20], [-9, -30], [-16, -34], [10, -32], [17, -38], [0, -45], [1, -22]]
      .map(([x, y], i) => dot(x, y, 4.6, i % 3 ? '#d42a33' : '#f0563b')).join('')}</g>`;

  const pumpkin = `<path d="M-38 -4C-24 -30 -8 -8 4 -26S30 -30 40 -12" fill="none" stroke="#3f8a38" stroke-width="4" stroke-linecap="round"/>
    ${at(-30, -14, 1, leaf(-30, 24, 15, '#4c9a3c'))}${at(32, -20, 1, leaf(26, 24, 15, '#3f8a38'))}${at(-2, -24, 1, leaf(-6, 24, 14, '#5fae45'))}
    <g class="fruto"><ellipse cx="0" cy="-15" rx="29" ry="21" fill="#e2701a"/><ellipse cx="-13" cy="-15" rx="12" ry="20" fill="#f58a26"/>
      <ellipse cx="13" cy="-15" rx="12" ry="20" fill="#f58a26"/><ellipse cx="0" cy="-15" rx="10" ry="21" fill="#ffa53d"/>
      <path d="M-3 -34C-4 -42 2 -44 7 -45L8 -40C4 -40 4 -38 4 -34Z" fill="#4c7a2c"/></g>`;

  const cacao = `<path d="M-6 2C-3 -16 -4 -30 -3 -50H4C4 -30 4 -14 7 2Z" fill="#6d412b"/>
    ${[-96, -70, -44, -18, 12, 40, 66, 94].map((r, i) => at(0, -48, 1, leaf(r, 36, 12, i % 2 ? '#2f8a4a' : '#1d6640'))).join('')}
    ${at(0, -56, 1, leaf(-22, 24, 9, '#58ad50') + leaf(26, 24, 9, '#58ad50'))}
    <g class="fruto">${[[-9, -20, 10], [10, -28, -12], [-12, -42, 16]].map(([x, y, r]) =>
      `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 -14C9 -10 10 6 0 15C-10 6 -9 -10 0 -14Z" fill="#c8501f"/>
       <path d="M0 -14C4 -8 4 6 0 15C-4 6 -4 -8 0 -14Z" fill="#f29a2e"/></g>`).join('')}</g>`;

  const FIELD = {
    alface: at(28, 52, 0.95, lettuce) + at(72, 50, 0.95, lettuce) + at(27, 88, 1.05, lettuce) + at(73, 88, 1.05, lettuce),
    milho: at(26, 84, 0.92, corn) + at(74, 84, 0.92, corn) + at(50, 92, 1, corn),
    tomate: at(29, 86, 0.9, tomato) + at(71, 90, 0.95, tomato),
    cafe: at(50, 90, 1.12, coffee),
    abobora: at(50, 88, 1.12, pumpkin),
    cacau: at(50, 92, 1.02, cacao),
  };

  const ICON = {
    menu: '<path d="M10 14H90V32H10ZM10 41H90V59H10ZM10 68H90V86H10Z" fill="#fff0c8"/>',
    fechar: '<path d="M8 24L24 8L50 34L76 8L92 24L66 50L92 76L76 92L50 66L24 92L8 76L34 50Z" fill="#fff0c8"/>',
    seta: '<path d="M26 6L74 50L26 94V66H8V34H26Z" fill="#fff0c8"/>',
    cadeado: '<path d="M26 48V34C26 4 74 4 74 34V48H60V36C60 22 40 22 40 36V48Z" fill="#c9c2b8"/><path d="M16 46H84V92H16Z" fill="#e8a53a"/><path d="M44 58H56V80H44Z" fill="#5a2a14"/>',
    alface: at(50, 82, 2.6, lettuce),
    milho: at(35, 113, 2.5, corn.slice(corn.indexOf('<g class="fruto"'))),
    tomate: `${dot(50, 56, 34, '#e0342b')}${dot(38, 43, 7, '#ff9b85')}<path d="M26 28L44 32L50 14L56 32L75 28L59 40L62 52L50 42L38 52L41 40Z" fill="#2f7436"/>`,
    cafe: `${at(50, 42, 1.1, leaf(-60, 40, 14, '#1f6b43') + leaf(58, 40, 14, '#2a7f4d'))}${dot(33, 60, 21, '#d42a33')}${dot(67, 62, 21, '#f0563b')}${dot(27, 53, 5, '#ff9b85')}${dot(61, 55, 5, '#ffc1a5')}`,
    abobora: at(50, 84, 1.55, pumpkin.slice(pumpkin.indexOf('<g class="fruto"'))),
    cacau: `<g transform="translate(50 48) rotate(24) scale(2.9)"><path d="M0 -14C9 -10 10 6 0 15C-10 6 -9 -10 0 -14Z" fill="#c8501f"/><path d="M0 -14C4 -8 4 6 0 15C-4 6 -4 -8 0 -14Z" fill="#f29a2e"/></g>`,
    cuidar: `<path d="M22 46H64V84C64 88 61 90 57 90H29C25 90 22 88 22 84Z" fill="#2c8fce"/><path d="M22 46H64V56H22Z" fill="#6cc0ee"/>
      <path d="M64 74L86 40" stroke="#2c8fce" stroke-width="9"/><path d="M76 32L96 45" stroke="#6cc0ee" stroke-width="8" stroke-linecap="round"/>
      <path d="M28 46C28 18 58 18 58 46" fill="none" stroke="#1c6a9e" stroke-width="7"/>`,
    ajudante: `<ellipse cx="50" cy="50" rx="46" ry="13" fill="#e3b04b"/><circle cx="50" cy="60" r="22" fill="#a8683f"/>
      <path d="M26 48C26 14 74 14 74 48C60 55 40 55 26 48Z" fill="#f6cf6c"/><path d="M26 44C40 52 60 52 74 44V49C60 57 40 57 26 49Z" fill="#d7372c"/>
      <circle cx="42" cy="63" r="3" fill="#2a1a12"/><circle cx="58" cy="63" r="3" fill="#2a1a12"/><path d="M42 71Q50 78 58 71" fill="none" stroke="#2a1a12" stroke-width="3" stroke-linecap="round"/>`,
    caminhao: `<path d="M6 30H60V72H6Z" fill="#d7372c"/><path d="M6 30H60V40H6Z" fill="#f2685b"/><path d="M60 42H80L94 58V72H60Z" fill="#f4efe6"/>
      <path d="M66 48H78L87 59H66Z" fill="#6cc0ee"/>${dot(24, 74, 11, '#2a1a12')}${dot(76, 74, 11, '#2a1a12')}${dot(24, 74, 4, '#cfc6b8')}${dot(76, 74, 4, '#cfc6b8')}`,
    celeiro: `<path d="M12 46L50 14L88 46V90H12Z" fill="#c23327"/><path d="M6 48L50 10L94 48L88 55L50 22L12 55Z" fill="#7d1f1a"/>
      <path d="M32 90V58H68V90Z" fill="#f4efe6"/><path d="M36 86V62H64V86ZM36 62L64 86M64 62L36 86" fill="none" stroke="#c23327" stroke-width="4"/>`,
    adubo: `<path d="M20 24C30 30 70 30 80 24L86 84C70 94 30 94 14 84Z" fill="#c99a5b"/><path d="M20 24C30 14 70 14 80 24C70 31 30 31 20 24Z" fill="#8c5a31"/>${at(50, 78, 1.25, leaf(-34, 30, 11, '#3f8a38') + leaf(34, 30, 11, '#5fae45'))}`,
    selecao: `<path d="M22 14H78V90H22Z" fill="#fff7dc"/><path d="M22 14H78V30H22Z" fill="#e5457f"/>${at(50, 74, 1.15, leaf(-40, 28, 10, '#3f8a38') + leaf(40, 28, 10, '#5fae45'))}<path d="M50 34L53 41L60 42L55 47L56 54L50 50" fill="#ffc928"/>`,
    sol: `<g stroke="#f59a16" stroke-width="8" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path transform="rotate(${a} 50 50)" d="M50 6V15"/>`).join('')}</g>${dot(50, 50, 27, '#ffc21f')}`,
    chuva: `<path d="M24 58C4 56 8 30 27 33C31 10 65 10 69 30C92 28 95 57 75 58Z" fill="#5b8fb8"/><g stroke="#2f7fd0" stroke-width="7" stroke-linecap="round"><path d="M30 70L25 84M51 70L46 90M72 70L67 84"/></g>`,
    seca: `${dot(50, 34, 24, '#f2701d')}<path d="M4 64H96V94H4Z" fill="#c98a4e"/><path d="M24 64L32 76L22 94M32 76L52 82L60 64M52 82L56 94M78 64L72 78L84 94" fill="none" stroke="#6d3d1c" stroke-width="4.5" stroke-linejoin="round"/>`,
    geada: `<g stroke="#2d8fc4" stroke-width="7" stroke-linecap="round" fill="none">${[0, 60, 120].map((a) => `<path transform="rotate(${a} 50 50)" d="M50 8V92M38 17L50 28L62 17M38 83L50 72L62 83"/>`).join('')}</g>`,
    enchente: `<path d="M4 44C16 34 28 34 40 44S64 54 76 44S92 38 96 42V92H4Z" fill="#2f7fd0"/><path d="M4 64C16 54 28 54 40 64S64 74 76 64S92 58 96 62V92H4Z" fill="#1c5fa6"/><path d="M50 6C62 22 64 28 50 34C36 28 38 22 50 6Z" fill="#5fb0ee"/>`,
    vento: `<g fill="none" stroke="#6d8f9e" stroke-width="8" stroke-linecap="round"><path d="M6 36H58C76 36 76 12 60 14C52 15 50 22 53 27"/><path d="M14 54H80C96 54 96 78 80 76C72 75 71 68 74 64"/><path d="M6 72H48C62 72 62 92 49 90"/></g>`,
    lona: `<path d="M8 30L50 14L92 30L84 82L50 92L16 82Z" fill="#2c8fce"/><path d="M50 14L92 30L84 82L50 92Z" fill="#1c6a9e"/>${[[8, 30], [92, 30], [16, 82], [84, 82]].map(([x, y]) => dot(x, y, 5, '#ffd42e')).join('')}`,
    estaca: `<path d="M44 8H56V84L50 96L44 84Z" fill="#c9975a"/><path d="M50 8H56V84L50 96Z" fill="#97683a"/><path d="M34 40C44 48 56 48 66 40M34 52C44 60 56 60 66 52" fill="none" stroke="#fff2cf" stroke-width="7" stroke-linecap="round"/>`,
    estrela: '<path d="M50 6L63 36L95 39L71 61L78 93L50 76L22 93L29 61L5 39L37 36Z" fill="#ffc21f" stroke="#c98a12" stroke-width="5" stroke-linejoin="round"/>',
    ...Object.fromEntries([['bronze', '#c9753a', '#f0ab70', '#8a4520'], ['prata', '#aebccb', '#f2f7fb', '#6f8296'], ['ouro', '#ffc21f', '#fff0a0', '#c07d10']].map(([id, base, light, dark]) => [id,
      `<path d="M24 20C2 18 8 52 34 52M76 20C98 18 92 52 66 52" fill="none" stroke="${dark}" stroke-width="9"/><path d="M22 8H78C78 44 68 60 50 60S22 44 22 8Z" fill="${base}"/><path d="M30 14H42C40 34 42 44 46 52C34 48 30 32 30 14Z" fill="${light}"/><path d="M44 58H56V74H44Z" fill="${dark}"/><path d="M28 74H72V92H28Z" fill="#8f5226"/><path d="M28 74H72V80H28Z" fill="#c98a4b"/>`])),
    pedidos: `<path d="M16 12H84V94H16Z" fill="#a8652f"/><path d="M24 22H76V86H24Z" fill="#fff7dc"/><path d="M36 6H64V24H36Z" fill="#9fb0ba"/><path d="M30 36L36 42L46 30M30 56L36 62L46 50" fill="none" stroke="#3f8a38" stroke-width="7"/><path d="M52 38H70M52 58H70M32 76H70" stroke="#8f5226" stroke-width="6"/>`,
    lapis: `<path d="M20 64L66 14L86 32L40 82Z" fill="#ffc928"/><path d="M20 64L66 14L72 20L26 70Z" fill="#fff0a0"/><path d="M66 14L74 6L94 24L86 32Z" fill="#e5457f"/><path d="M20 64L40 82L10 92Z" fill="#f3cfa0"/><path d="M14 80L22 87L10 92Z" fill="#3b2418"/>`,
    estrelavazia: '<path d="M50 6L63 36L95 39L71 61L78 93L50 76L22 93L29 61L5 39L37 36Z" fill="#e2ddd0" stroke="#b9b1a0" stroke-width="5" stroke-linejoin="round"/>',
    feira: `<path d="M16 40H84V88H16Z" fill="#b9733a"/><path d="M16 60H84V88H16Z" fill="#8f5226"/>${dot(32, 56, 9, '#e0342b')}${dot(49, 55, 9, '#ffa53d')}${dot(66, 56, 9, '#6dbb45')}<path d="M10 14H90L96 38C96 48 80 48 78 38C78 48 60 48 59 38C59 48 41 48 41 38C40 48 22 48 22 38C20 48 4 48 4 38Z" fill="#fff"/><path d="M26 14H42L41 38C40 48 22 48 22 38ZM58 14H74L78 38C78 48 60 48 59 38Z" fill="#d7372c"/>`,
    martelo: `<path d="M44 40L58 46L38 94C34 98 26 95 27 88Z" fill="#c98a4b"/><path d="M52 44L58 46L38 94C35 96 32 96 30 94Z" fill="#8f5226"/><path d="M26 16L78 38L70 56L18 34C14 28 18 16 26 16Z" fill="#9fb0ba"/><path d="M26 16L78 38L75 45L20 22C22 18 24 16 26 16Z" fill="#dbe5ea"/><path d="M78 36L92 48L78 60L68 55Z" fill="#7d8f9a"/>`,
    ovo: `<path d="M50 6C70 6 88 40 88 62C88 82 71 95 50 95C29 95 12 82 12 62C12 40 30 6 50 6Z" fill="#fff3dc"/><path d="M80 34C86 46 88 55 88 62C88 82 71 95 50 95C34 95 22 88 16 76C44 90 76 76 80 34Z" fill="#e8bf94"/><path d="M34 28C40 18 46 18 48 20C40 28 36 36 34 46C28 44 28 38 34 28Z" fill="#fff"/>`,
    leite: `<path d="M34 6H66V20H34Z" fill="#3b8fd0"/><path d="M36 20H64V32C80 40 82 48 82 58V88C82 93 79 95 74 95H26C21 95 18 93 18 88V58C18 48 20 40 36 32Z" fill="#f4f8ff"/><path d="M66 34C80 40 82 48 82 58V88C82 93 79 95 74 95H64Z" fill="#b9c9e6"/><path d="M18 56H82V78H18Z" fill="#5cb8f0"/><path d="M40 58C52 56 60 62 56 70C50 77 38 74 36 67Z" fill="#fff"/>`,
    trufa: `<path d="M22 28C36 8 66 8 80 26C98 42 96 72 78 84C60 96 32 94 18 80C2 62 8 40 22 28Z" fill="#6a4238"/><path d="M80 26C98 42 96 72 78 84C60 96 32 94 18 80C60 86 82 62 80 26Z" fill="#3e2430"/>${[[34, 32, 7], [54, 26, 6], [26, 54, 7], [48, 50, 8], [68, 46, 6], [42, 72, 6]].map(([x, y, r]) => dot(x, y, r, '#b98a68')).join('')}`,
    galinha: `<path d="M8 34C16 62 34 58 46 50L60 26C72 14 90 22 86 42C84 74 70 88 46 88C22 88 6 66 8 34Z" fill="#fff8ee"/><path d="M8 34C6 66 22 88 46 88C62 88 74 80 80 68C54 80 26 70 8 34Z" fill="#dcc6b4"/><path d="M30 56C40 60 54 58 60 54C58 72 40 76 30 56Z" fill="#c9ab96"/><path d="M56 24C52 8 64 6 68 12C72 2 84 6 82 14C92 12 92 24 84 28Z" fill="#e02a26"/><path d="M84 34L99 42L84 48Z" fill="#f5a01c"/><path d="M80 48H90V62H80Z" fill="#e02a26"/>${dot(76, 34, 5, '#2b1433')}`,
    vaca: `<path d="M4 30L28 26L26 44L10 46ZM96 30L72 26L74 44L90 46Z" fill="#e89aa8"/><path d="M26 8L36 24L26 28ZM74 8L64 24L74 28Z" fill="#e8d6a8"/><path d="M26 22C40 14 60 14 74 22C80 40 76 60 70 70H30C24 60 20 40 26 22Z" fill="#fff"/><path d="M52 16C62 16 70 18 74 22C78 36 77 48 74 58C60 56 52 40 52 16Z" fill="#40291f"/><path d="M26 62C40 54 60 54 74 62C82 82 70 95 50 95C30 95 18 82 26 62Z" fill="#f7b3b8"/>${dot(40, 76, 5, '#8f4a50')}${dot(60, 76, 5, '#8f4a50')}${dot(38, 44, 6, '#2b1433')}${dot(64, 42, 7, '#fff')}${dot(64, 43, 5, '#2b1433')}`,
    porco: `<path d="M10 10L38 20L20 42ZM90 10L62 20L80 42Z" fill="#d0607f"/>${dot(50, 54, 40, '#ff9db0')}<path d="M88 42C96 72 76 95 50 94C34 94 22 86 16 76C48 88 80 76 88 42Z" fill="#e8809a"/><ellipse cx="50" cy="64" rx="21" ry="15" fill="#ffd0d8"/>${dot(42, 64, 5, '#a03a5c')}${dot(58, 64, 5, '#a03a5c')}${dot(32, 42, 6, '#2b1433')}${dot(68, 42, 6, '#2b1433')}`,
    carinho: `<path d="M50 92C16 66 6 50 6 34C6 8 40 4 50 26C60 4 94 8 94 34C94 50 84 66 50 92Z" fill="#ee3b5e"/><path d="M94 34C94 50 84 66 50 92C40 84 32 78 26 71C56 70 84 54 88 18C92 22 94 28 94 34Z" fill="#b81f4a"/><path d="M20 28C24 18 32 18 36 22C28 26 26 32 26 40C18 40 16 34 20 28Z" fill="#ffb0be"/>`,
    moeda: `${dot(50, 52, 42, '#c98a12')}${dot(50, 47, 42, '#ffcf33')}<circle cx="50" cy="47" r="31" fill="none" stroke="#e0a21b" stroke-width="6"/>${at(50, 68, 1.2, leaf(-30, 34, 10, '#c98a12') + leaf(30, 34, 10, '#c98a12'))}`,
  };

  root.ArteSvg = { ICON, FIELD };
})(globalThis);
