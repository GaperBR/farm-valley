// Guarda o jogo salvo. Regra: nenhuma atualização pode apagar ou estragar a fazenda de alguém.
// Não depende da tela: recebe o armazenamento ({ get, set }) e quem sabe ler o save.
(function (root) {
  'use strict';

  const KEY = 'farm-valley:save';
  const COPIAS = `${KEY}:copias`;
  const MAX_COPIAS = 3;

  function ler(text) {
    try { return JSON.parse(text); } catch { return null; }
  }

  function criar({ store, load, versao }) {
    const tentar = (text, now) => {
      try { return load(text, now) || null; } catch { return null; }
    };

    // Cópias de antes das últimas atualizações, da mais nova para a mais antiga.
    function copias() {
      const list = ler(store.get(COPIAS));
      return Array.isArray(list) ? list.filter((c) => c && typeof c.save === 'string') : [];
    }
    function copiar(text, now) {
      const list = copias();
      if (list[0]?.save === text) return;
      const all = [{ em: now, save: text }, ...list].slice(0, MAX_COPIAS);
      // Sem espaço para todas, fica ao menos a mais nova.
      if (!store.set(COPIAS, JSON.stringify(all))) store.set(COPIAS, JSON.stringify(all.slice(0, 1)));
    }

    // problema 'antigo': o save é de um jogo mais novo que esta página. 'ilegivel': não deu para ler.
    // Com problema, quem chama não pode gravar nada: o save fica como está.
    function abrir(now) {
      const text = store.get(KEY);
      if (!text) return { state: null, problema: '' };
      const jogo = ler(text)?.jogo;
      if (jogo > versao) return { state: null, problema: 'antigo' };
      const state = tentar(text, now);
      // Só guarda o que abriu, para um save estragado não tomar o lugar de uma cópia boa.
      if (state && jogo !== versao) copiar(text, now);
      return { state, problema: state ? '' : 'ilegivel' };
    }

    // A cópia mais nova que esta versão do jogo consegue ler.
    const copiaBoa = (now) => copias().find((c) => !(ler(c.save)?.jogo > versao) && tentar(c.save, now)) || null;

    // Tira o save ilegível do caminho, sempre guardando o texto dele. Só troca se a guarda deu certo.
    function trocar(text, now) {
      const old = store.get(KEY);
      const place = `${KEY}:ilegivel-${now}`;
      if (old && !(store.set(place, old) && store.get(place) === old)) return false;
      return store.set(KEY, text);
    }

    const gravar = (state, save) => store.set(KEY, save({ ...state, jogo: versao }));

    return { abrir, copias, copiaBoa, trocar, gravar };
  }

  const api = { KEY, COPIAS, criar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Cofre = api;
})(globalThis);
