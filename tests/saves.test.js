'use strict';
// A garantia de que atualizar o jogo não tira nada de ninguém.
// Cada arquivo em tests/saves/ é uma fazenda gravada por uma versão publicada. Só acrescente: nunca edite nem apague.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const R = require('../js/regras.js');
const { NOTAS, VERSAO, naoVistas } = require('../js/novidades.js');
const Cofre = require('../js/cofre.js');

const DIR = path.join(__dirname, 'saves');
const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json'));
const read = (f) => fs.readFileSync(path.join(DIR, f), 'utf8').trim();

// O save só guarda a posição do objetivo na lista. Aqui, o último cumprido e o próximo de cada fazenda.
const OBJETIVO = {
  '2026-12-25-antes-do-clima.json': ['Venda 4 caixas na feira', 'Regue 5 plantas'],
  '2026-12-25-lancamento.json': ['Libere o café', 'Cruze duas sementes'],
  '2026-12-30-animais.json': ['Libere o café', 'Cruze duas sementes'],
};

// Tudo o que está no save antigo precisa estar igual no novo. Campos novos podem aparecer.
function assertKept(old, got, where) {
  if (old && typeof old === 'object') {
    if (Array.isArray(old)) assert.equal(got?.length, old.length, where);
    for (const key of Object.keys(old)) assertKept(old[key], got?.[key], `${where}.${key}`);
  } else assert.equal(got, old, where);
}

test('há um save guardado de cada fase do jogo', () => assert.ok(files.length >= 3));

for (const file of files) {
  test(`fazenda de ${file} abre com tudo no lugar`, () => {
    const raw = JSON.parse(read(file));
    const got = R.load(read(file), raw.time);
    assert.ok(got);
    const old = { ...raw };
    // Estes campos mudaram de formato: goal é conferido abaixo, e os ajudantes da versão 1 eram só horários.
    delete old.v;
    delete old.goal;
    if (raw.v === 1) delete old.helpers;
    assertKept(old, got, file);
    assert.equal(got.helpers.length, raw.helpers.length);
    // Ninguém repete objetivo cumprido nem pula o próximo.
    const [last, next] = OBJETIVO[file].map((text) => R.GOALS.findIndex((g) => g.text === text));
    assert.ok(last >= 0 && last < got.goal && got.goal <= next, `objetivo ${got.goal}`);
    // Gravar e abrir de novo não perde nada.
    assert.deepEqual(R.load(R.save(got), raw.time), got);
    // E o tempo anda sem quebrar.
    R.advance(got, raw.time + 26 * 36e5);
    assert.ok(got.stats.earned >= raw.stats.earned);
  });
}

// ---- cofre ----
const T = 1_800_000_000_000;
function shelf(data = {}, limit = Infinity) {
  return {
    data,
    get: (k) => data[k] ?? null,
    set(k, v) { if (v.length > limit) return false; data[k] = v; return true; },
  };
}
const vault = (store, extra) => Cofre.criar({ store, load: R.load, versao: 5, ...extra });
const farmText = (extra) => JSON.stringify({ ...R.newGame(T, 7), coins: 123, ...extra });

test('abrir depois de uma atualização guarda antes uma cópia, uma vez só', () => {
  const text = farmText({ jogo: 4 });
  const store = shelf({ [Cofre.KEY]: text });
  const c = vault(store);
  assert.equal(c.abrir(T).state.coins, 123);
  c.abrir(T);
  assert.deepEqual(c.copias(), [{ em: T, save: text }]);
  c.gravar(c.abrir(T).state, R.save);
  assert.equal(JSON.parse(store.data[Cofre.KEY]).jogo, 5);
  c.abrir(T);
  assert.equal(c.copias().length, 1);
  for (let i = 0; i < 5; i++) { store.data[Cofre.KEY] = farmText({ jogo: 4, coins: i }); c.abrir(T + i); }
  assert.deepEqual(c.copias().map((x) => JSON.parse(x.save).coins), [4, 3, 2]);
});

test('save que não abre fica intacto, mesmo se a leitura quebrar', () => {
  for (const [text, load] of [['{oops', R.load], [farmText(), () => { throw new Error('defeito'); }]]) {
    const store = shelf({ [Cofre.KEY]: text });
    assert.deepEqual(vault(store, { load }).abrir(T), { state: null, problema: 'ilegivel' });
    assert.equal(store.data[Cofre.KEY], text);
  }
});

test('página velha não toca em save de jogo mais novo', () => {
  const store = shelf({ [Cofre.KEY]: farmText({ jogo: 6 }) });
  const before = { ...store.data };
  assert.equal(vault(store).abrir(T).problema, 'antigo');
  assert.deepEqual(store.data, before);
});

test('trocar um save ilegível guarda o antigo, ou não troca', () => {
  const good = farmText({ jogo: 4 });
  const store = shelf({ [Cofre.KEY]: good });
  vault(store).abrir(T);
  store.data[Cofre.KEY] = '{oops';
  const c = vault(store);
  assert.equal(c.abrir(T).problema, 'ilegivel');
  assert.equal(c.copiaBoa(T).save, good);
  assert.equal(c.copias().length, 1);
  assert.equal(c.trocar(good, T), true);
  assert.equal(store.data[`${Cofre.KEY}:ilegivel-${T}`], '{oops');
  assert.equal(c.abrir(T).state.coins, 123);
  const full = shelf({ [Cofre.KEY]: '{oops' }, 0);
  assert.equal(vault(full).trocar('', T), false);
  assert.equal(full.data[Cofre.KEY], '{oops');
});

// ---- notas de atualização ----
test('notas em ordem, e só aparecem as que a pessoa não viu', () => {
  NOTAS.forEach((nota, i) => {
    assert.equal(nota.n, VERSAO - i);
    assert.ok(nota.titulo && nota.itens.length && !Number.isNaN(Date.parse(nota.data)));
  });
  assert.equal(naoVistas(undefined).length, NOTAS.length);
  assert.equal(naoVistas(VERSAO).length, 0);
});

test('o index.html pede os arquivos da versão atual, para o navegador não misturar versões', () => {
  const page = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const links = [...page.matchAll(/(?:src|href)="((?:js|css)\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(links.length > 10);
  for (const link of links) assert.ok(link.endsWith(`?v=${VERSAO}`), link);
});
