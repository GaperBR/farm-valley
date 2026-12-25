// Tela do minuto de ação. Recebe as plantas da fazenda e devolve as estrelas.
(function (root) {
  'use strict';

  const V = root.Virada;
  const A = root.Arte;
  const $ = (id) => document.getElementById(id);

  const GUIDE = {
    enchente: { how: 'A água entra pelas beiradas e se espalha. Toque ou arraste nos canteiros alagados para abrir valas antes que a água suba.', tool: '' },
    seca: { how: 'Os canteiros vão secando. Toque para molhar. A água do balde acaba: encha de novo no poço.', tool: 'cuidar' },
    geada: { how: 'O gelo chega em linhas. Cubra os canteiros que estão esfriando. As lonas voltam para você depois.', tool: 'lona' },
    vento: { how: 'O vento varre um canteiro de cada vez. Prenda as plantas no caminho com estacas e corra para a próxima linha.', tool: 'estaca' },
  };

  let game = null;
  let options = null;
  let cells = [];
  let last = 0;
  let frame = 0;
  let dragging = null;

  function build() {
    const cols = innerWidth > innerHeight ? 5 : 4;
    const { kind, plants } = options;
    game = V.create(kind, cols, Math.floor(Math.random() * 2 ** 31));
    const grid = $('virada-campo');
    grid.style.setProperty('--colunas', cols);
    grid.style.setProperty('--linhas', V.SIZE / cols);
    grid.innerHTML = '';
    cells = game.cells.map((_, i) => {
      const plant = plants[i % plants.length];
      const el = document.createElement('button');
      el.type = 'button';
      el.dataset.i = i;
      el.className = 'canteiro terra';
      el.innerHTML = `<span class="v ${plant.cls}">${A.plant(plant.crop)}</span><span class="perigo"></span><span class="cobertura">${kind === 'vento' ? A.icon('estaca') : ''}</span>`;
      grid.append(el);
      return { el, name: plant.name, danger: el.children[1], state: '' };
    });
  }

  function draw() {
    game.cells.forEach((c, i) => {
      const { el, danger, name } = cells[i];
      const state = !c.alive ? 'perdida' : c.covered ? 'coberta' : c.threat !== null ? 'ameaca' : c.dry > 0 ? 'vala' : 'bem';
      if (cells[i].state !== state) {
        cells[i].state = state;
        el.className = `canteiro terra ${state}`;
        el.setAttribute('aria-label', `${name}, ${{ perdida: 'perdida', coberta: 'protegida', ameaca: 'em perigo', vala: 'com vala', bem: 'segura' }[state]}`);
      }
      danger.style.setProperty('--nivel', c.threat === null ? 0 : 1 - c.threat / c.total);
    });
    $('virada-tempo').style.transform = `scaleX(${1 - game.time / V.DURATION})`;
    $('virada-salvas').textContent = `${V.saved(game)}/${V.SIZE}`;
    const { tool } = GUIDE[game.kind];
    $('virada-recurso').hidden = !tool;
    if (tool) $('virada-numero').textContent = game.refill > 0 ? '...' : game.tools;
    $('virada-poco').hidden = game.kind !== 'seca';
    $('virada-poco').disabled = game.refill > 0;
    $('virada-recurso').classList.toggle('acabou', game.tools === 0);
  }

  function loop(t) {
    // Trocar de aba pausa: um quadro nunca vale mais que um décimo de segundo.
    const events = V.step(game, Math.min(0.1, (t - last) / 1000));
    last = t;
    if (events.some((e) => e.did === 'lost')) options.sound('no');
    draw();
    if (game.over) finish();
    else frame = requestAnimationFrame(loop);
  }

  function screen(name) {
    $('virada').dataset.fase = name;
  }

  function start() {
    build();
    screen('jogo');
    draw();
    last = performance.now();
    frame = requestAnimationFrame(loop);
  }

  function finish() {
    const stars = V.stars(game);
    const text = options.onFinish(stars);
    $('virada-estrelas').innerHTML = [1, 2, 3].map((n) => A.icon(n <= stars ? 'estrela' : 'estrelavazia')).join('');
    $('virada-estrelas').setAttribute('aria-label', `${stars} de 3 estrelas`);
    $('virada-placar').textContent = `Você salvou ${V.saved(game)} de ${V.SIZE} plantas`;
    $('virada-resultado').textContent = text;
    $('virada-denovo').hidden = !options.practice;
    screen('fim');
    options.sound('sell');
    $('virada-fechar').focus();
  }

  function touch(i, swiping) {
    if (!game || game.over || $('virada').dataset.fase !== 'jogo') return;
    // Arrastar só protege; para tirar a lona é preciso tocar nela.
    if (swiping && game.cells[i].covered) return;
    const did = V.tap(game, i);
    if (!did) return;
    options.sound(did === 'empty' ? 'no' : did === 'uncover' ? 'plant' : 'water');
    draw();
  }

  function open(opts) {
    options = opts;
    $('virada-titulo').textContent = opts.name;
    $('virada-nome').textContent = opts.practice ? `Treino: ${opts.name.toLowerCase()}` : opts.name;
    $('virada-como').textContent = GUIDE[opts.kind].how;
    $('virada-icone').innerHTML = A.icon(opts.kind);
    $('virada-premio').textContent = opts.intro;
    $('virada-ferramenta').innerHTML = GUIDE[opts.kind].tool ? A.icon(GUIDE[opts.kind].tool) : '';
    $('virada').dataset.tipo = opts.kind;
    screen('inicio');
    $('virada').showModal();
  }

  $('virada-comecar').addEventListener('click', start);
  $('virada-denovo').addEventListener('click', start);
  $('virada-poco').addEventListener('click', () => { if (V.refill(game)) options.sound('buy'); });
  for (const id of ['virada-fechar', 'virada-sair', 'virada-desistir']) $(id).addEventListener('click', () => $('virada').close());
  $('virada').addEventListener('close', () => {
    cancelAnimationFrame(frame);
    game = null;
    dragging = null;
  });

  $('virada-campo').addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.canteiro');
    if (!el || e.button) return;
    if (el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId);
    dragging = { id: e.pointerId, at: el };
    touch(+el.dataset.i, false);
  });
  addEventListener('pointermove', (e) => {
    if (!dragging || e.pointerId !== dragging.id) return;
    if (!e.buttons) { dragging = null; return; }
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('#virada-campo .canteiro');
    if (!el || el === dragging.at) return;
    dragging.at = el;
    touch(+el.dataset.i, true);
  });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { dragging = null; });
  $('virada-campo').addEventListener('click', (e) => {
    const el = e.target.closest('.canteiro');
    if (el && e.detail === 0) touch(+el.dataset.i, false);
  });

  root.TelaVirada = { open };
})(globalThis);
