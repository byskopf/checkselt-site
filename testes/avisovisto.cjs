/* 1) Os ícones que as páginas e o manifesto pedem estão na cópia do service worker, com o mesmo ?v=.
   2) Push de aviso já visto em outro aparelho: mostra algo ao Chrome sem deixar nada na tela, e não fecha outro aviso. */
const fs = require('fs'), vm = require('vm');
let falhas = 0;
const t = (r, ok, extra) => { console.log((ok ? 'ok    ' : 'ERRO  ') + r + (ok || extra === undefined ? '' : ' — ' + extra)); if (!ok) falhas++; };
function montar(resposta, naTela) {
  const ouvintes = {}, guardados = [], mostrados = []; let tela = [];
  const nova = (titulo, o) => { const n = { titulo, tag: o.tag, silent: !!o.silent, close() { tela = tela.filter(x => x !== n); } }; return n; };
  naTela.forEach(tag => tela.push(nova('antigo', { tag })));
  const self = { location: { origin: 'https://checkselt.com' }, addEventListener: (n, f) => { ouvintes[n] = f; }, skipWaiting() {}, clients: { claim() {} }, CHECKSELT_SITE_CONFIG: { version: '9' },
    registration: { getNotifications: (f) => Promise.resolve(tela.filter(n => !f || !f.tag || n.tag === f.tag)),
      showNotification: (titulo, o) => { const n = nova(titulo, o); tela = tela.filter(x => x.tag !== n.tag); tela.push(n); mostrados.push(n); return Promise.resolve(); } } };
  const req = {}; const cfg = { id: 'abcdefghijklmnop', base: 'https://script.google.com/x/exec', caminho: '/app/' };
  const indexedDB = { open() { setTimeout(() => { req.result = { transaction: () => ({ objectStore: () => ({ get() { const g = {}; setTimeout(() => { g.result = cfg; g.onsuccess(); }); return g; } }) }) }; req.onsuccess(); }); return req; } };
  const ctx = { self, URL, Promise, console, indexedDB, importScripts() {}, encodeURIComponent, Request: function (u) { this.url = u; },
    caches: { open: () => Promise.resolve({ add: (r) => { guardados.push(r.url); return Promise.resolve(); } }), keys: () => Promise.resolve([]) },
    fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve(resposta) }) };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync('sw.js', 'utf8'), ctx);
  const disparar = (nome) => { let p; ouvintes[nome]({ waitUntil: (x) => { p = x; } }); return p; };
  return { disparar, guardados, mostrados, tela: () => tela };
}
(async () => {
  let m = montar({}, []); await m.disparar('install');
  const pedidos = new Set();
  for (const f of ['index.html', '404.html', 'app/index.html', 'instalar/index.html', 'manifest.json'])
    for (const x of fs.readFileSync(f, 'utf8').matchAll(/"(\/(?:favicon|icon|apple-touch-icon)[^"]*\.(?:svg|png)[^"]*)"/g)) pedidos.add(x[1]);
  const faltam = [...pedidos].filter(u => !m.guardados.includes(u));
  t('os ' + pedidos.size + ' ícones pedidos estão na cópia, com o mesmo ?v=', pedidos.size >= 6 && !faltam.length, faltam.join(', '));
  const semUso = m.guardados.filter(u => /\.(png|svg)/.test(u) && !pedidos.has(u));
  t('nenhum ícone guardado à toa', !semUso.length, semUso.join(', '));

  m = montar({ visto: true, titulo: 'x' }, []); await m.disparar('push');
  t('já visto, tela vazia: mostra uma muda e fecha em seguida', m.mostrados.length === 1 && m.mostrados[0].silent && m.tela().length === 0, JSON.stringify([m.mostrados, m.tela()]));
  m = montar({ visto: true }, ['checkselt-aviso']); await m.disparar('push');
  t('já visto, com outro aviso na tela: o outro fica', m.mostrados.length === 0 && m.tela().length === 1 && m.tela()[0].titulo === 'antigo');
  m = montar({ fechar: true }, ['checkselt-aviso']); await m.disparar('push');
  t('resolvido em outro aparelho: fecha o que está na tela', m.tela().length === 0);
  m = montar({ titulo: 'Pendência nova', texto: 'a' }, []); await m.disparar('push');
  t('aviso normal: aparece e fica', m.tela().length === 1 && m.tela()[0].titulo === 'Pendência nova' && !m.tela()[0].silent);
  console.log(falhas ? '\n' + falhas + ' falha(s).' : '\naviso visto ok.');
  process.exit(falhas ? 1 : 0);
})();
