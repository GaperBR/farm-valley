'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('../js/virada.js');

// Joga uma partida: a cada `pace` segundos o jogador resolve a ameaça mais urgente.
function play(kind, seed, pace, cols = 4) {
  const g = V.create(kind, cols, seed);
  let hand = 0.6;
  for (let n = 0; n < 5000 && !g.over; n++) {
    V.step(g, 1 / 30);
    hand -= 1 / 30;
    if (hand > 0 || !pace) continue;
    const urgent = g.cells.map((c, i) => [c, i]).filter(([c]) => c.alive && !c.covered && c.threat > 0.15)
      .sort(([a], [b]) => a.threat - b.threat)[0];
    if (kind === 'seca' && !g.tools) { if (V.refill(g)) hand = pace; continue; }
    if (urgent && V.tap(g, urgent[1])) hand = pace;
  }
  return g;
}

const seeds = Array.from({ length: 40 }, (_, i) => i * 7919 + 1);
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

for (const kind of Object.keys(V.KINDS)) {
  test(`${kind}: termina em um minuto, e a pressa faz diferença`, () => {
    const saves = (pace) => mean(seeds.map((seed) => {
      const g = play(kind, seed, pace, seed % 2 ? 4 : 5);
      assert.equal(g.over, true);
      assert.ok(Math.abs(g.time - V.DURATION) < 0.1);
      assert.ok(g.cells.every((c) => c.threat === null), 'sobrou ameaça no fim');
      return V.saved(g);
    }));
    const [none, slow, fast] = [saves(0), saves(1), saves(0.4)];
    assert.ok(none < 6, `parado salvou ${none}`);
    assert.ok(fast >= 17, `rápido salvou ${fast}`);
    assert.ok(slow > none && slow < 12, `lento salvou ${slow}`);
  });
}

test('lona protege e volta para a mão; sem lona não cobre', () => {
  const g = V.create('geada', 4, 1);
  for (let i = 0; i < 6; i++) assert.equal(V.tap(g, i), 'cover');
  assert.equal(V.tap(g, 6), 'empty');
  assert.equal(V.tap(g, 0), 'uncover');
  assert.equal(g.tools, 1);
  g.cells[1].threat = 0.01;
  V.step(g, 0.05);
  assert.equal(g.cells[1].alive, true);
  assert.equal(g.tools, 2);
});

test('estrelas: sempre ao menos uma', () => {
  assert.equal(V.stars(play('seca', 3, 0)), 1);
  assert.equal(V.stars(V.create('seca', 4, 1)), 3);
});
