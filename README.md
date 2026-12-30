# Farm Valley

Jogo de fazenda idle e gerenciamento para celular e computador. Plante, regue, colha, venda na feira e contrate ajudantes que continuam trabalhando com o jogo fechado.

## Jogar

Abra o `index.html` no navegador. Não precisa instalar nada.

Para colocar no ar com o GitHub Pages: **Settings → Pages → Deploy from a branch → `main` / `(root)`**.

## Como funciona

- **Canteiros:** toque ou arraste o dedo para plantar, regar e colher. Colher já replanta. Regar corta 25% do tempo que falta, uma vez por plantio.
- **Clima:** sol, chuva, seca e geada são sorteados a cada 10 minutos e mudam o ritmo das plantas. O jogador não controla o tempo, só vê a previsão.
- **Estações:** cada uma dura 7 dias reais, muda a chance de cada tempo e favorece algumas plantas.
- **Sementes que aprendem:** colher plantas que viveram um tempo ensina a espécie, até nascer uma semente adaptada a ele. Duas sementes adaptadas podem ser cruzadas. São 60 para colecionar.
- **Feira:** cada preço sobe e desce no seu ritmo, e cai quando você vende muito da mesma planta. Variar a plantação rende mais.
- **Virada de estação:** no fim de cada estação vem uma enchente, seca, geada ou ventania. O jogador tem 24 horas para jogar um minuto de ação, ou a equipe resolve. Cada estrela melhora a terra de um canteiro, e ninguém perde planta. Dá para treinar a qualquer hora, tocando no clima.
- **Animais:** galinhas comem alface e dão ovos, vacas comem milho e dão leite, porcos comem tomate e acham trufas. Toque na criação para alimentar, recolher ou fazer carinho, que corta 25% do que falta. Cada criação gosta de um tempo e detesta outro. Comida de sementes especiais deixa o produto mais valioso. Produto pronto espera o jogador, sem se perder.
- **Equipe:** até 8 ajudantes, cada um com um tempo de que gosta, um que detesta e uma tarefa preferida (lavoura, rega ou feira). Também podem cuidar dos animais. Trabalham por até 12 horas com o jogo fechado.
- **Pedidos:** todo dia três vizinhos pedem caixas e pagam mais que a feira. Um dos pedidos também ensina a planta. A equipe não vende o que foi prometido.
- **Metas da estação:** cada estação tem quatro metas (colher, entregar pedidos, descobrir sementes e ir bem na virada). Elas viram um troféu de bronze, prata ou ouro, que aumenta para sempre o valor das vendas. Faltar não tira nada.
- **Álbum:** guarda quando e como cada semente surgiu, e o jogador pode dar nome a ela.
- **Celeiro e caminhão:** com o celeiro cheio a colheita para. O caminhão vende o que sobra, por uma parte do preço.
- **Jogo salvo:** fica no navegador deste aparelho. Ainda não passa de um aparelho para outro.

## Código

| Arquivo | O que tem |
| --- | --- |
| `js/regras.js` | Plantas, preços, melhorias, objetivos e a passagem do tempo. Não depende da tela. |
| `js/virada.js` | Regras do minuto de ação. Não depende da tela. |
| `js/telavirada.js` | Tela do minuto de ação. |
| `js/personagem.js` | Desenho das pessoas: o fazendeiro personalizado e a equipe. |
| `js/pintura.js` | Peças pintadas da fazenda (casas, plantas, bichos, chão) e a redução para pixel art. |
| `js/cena.js` | A fazenda viva: câmera, toques nos canteiros, gente trabalhando, luz e tempo. |
| `js/abertura.js` | Título, historinha e criação do fazendeiro. |
| `js/arte.js` | Ícones, rostos e plantas em pixel art. Arquivo gerado, não edite. |
| `js/tela.js` | Interface, toques, som e jogo salvo. |
| `css/jogo.css`, `css/cena.css` | Layouts de PC, celular em pé e celular deitado. `--p` é o tamanho do pixel. |
| `img/` | Molduras e botões em pixel art. Também gerados. |
| `ferramentas/` | Desenhos de origem em SVG e o script que gera `js/arte.js` e `img/`. O jogo não carrega esta pasta. |
| `tests/` | Testes das regras. |

A duração do clima (`SPELL`) e das estações (`SEASON`) e as chances de cada tempo ficam no começo de `js/regras.js`. O sorteio usa um número guardado no save, então o cálculo com o jogo fechado dá sempre o mesmo resultado.

Os animais ficam em `ANIMALS` e `PRODUCTS` (`js/regras.js`): comida, tempo, preço e custo. Objetivo novo no meio de `GOALS` precisa de cuidado com os saves: veja `loadGoal`.

Para criar uma planta, acrescente uma linha em `CROPS` (`js/regras.js`) e os desenhos em `FIELD` e `ICON` (`ferramentas/arte-svg.js`) e em `plantacao` (`js/pintura.js`). A barra de sementes tem lugar para seis plantas; com mais, ajuste `.sementes` no CSS.

Testes (Node 22 ou mais novo, sem dependências):

```sh
npm test
```

Para refazer os desenhos (precisa do Playwright): `node ferramentas/gerar-pixels.js`.

A fonte Jersey 15 usa a licença SIL OFL, incluída em `fonts/`.
