// As notas de cada atualização, da mais nova para a mais antiga.
// O número da mais nova é também a versão do jogo: ver "Como lançar uma atualização" no README.
(function (root) {
  'use strict';

  const NOTAS = [
    {
      n: 1,
      data: '2026-12-30',
      titulo: 'Os animais agora produzem!',
      itens: [
        { icone: 'ovo', texto: 'Galinhas comem alface e dão ovos.' },
        { icone: 'leite', texto: 'Vacas comem milho e dão leite.' },
        { icone: 'trufa', texto: 'Porcos comem tomate e acham trufas.' },
        { icone: 'feira', texto: 'Venda tudo na feira. Os vizinhos também vão pedir.' },
        { icone: 'ajudante', texto: 'Seus ajudantes podem cuidar dos animais.' },
      ],
      ir: 'animais',
      botao: 'Ver os animais',
    },
  ];
  const VERSAO = NOTAS[0].n;

  // Notas que a pessoa ainda não viu. Fazendas de antes das notas não têm o número.
  const naoVistas = (vista) => NOTAS.filter((nota) => nota.n > (Number.isFinite(vista) ? vista : 0));

  const api = { NOTAS, VERSAO, naoVistas };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Novidades = api;
})(globalThis);
