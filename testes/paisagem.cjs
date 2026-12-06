/* Simulador de manobras em paisagem (06/12/2026): o app embutido manda checkselt-paisagem e a página de cima faz tela cheia + trava. */
const fs = require('fs'), vm = require('vm');
let f = 0; const t = (r, v) => { console.log((v ? 'ok   ' : 'ERRO ') + r); if (!v) f++; };
const espera = () => new Promise(r => setTimeout(r, 0));

function rodar(arquivo, op = {}) {
  const html = fs.readFileSync(arquivo, 'utf8');
  const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n');
  const reg = [];
  const doc = {
    fullscreenElement: null,
    documentElement: {
      getAttribute: k => /data-ambiente="teste"/.test(html) ? 'teste' : null,
      requestFullscreen: op.semTelaCheia ? undefined : () => { reg.push('cheia'); if (op.recusaCheia) return Promise.reject(new Error('sem toque')); doc.fullscreenElement = doc.documentElement; return Promise.resolve(); },
    },
    exitFullscreen: () => { reg.push('sai'); doc.fullscreenElement = null; return Promise.resolve(); },
    getElementById: id => ({ src: '', addEventListener() {}, innerHTML: '', style: {}, hidden: true }),
  };
  const orient = op.semTrava ? {} : { lock: (o) => { reg.push('trava:' + o); return op.recusaTrava ? Promise.reject(new Error('não suportado')) : Promise.resolve(); } };
  let ouvinte = null;
  const ctx = {
    window: { addEventListener: (tp, fn) => { if (tp === 'message') ouvinte = fn; } }, document: doc, screen: { orientation: orient },
    location: { pathname: arquivo.startsWith('app-teste') ? '/app-teste/' : '/app/', search: '' }, history: { replaceState() {} },
    setTimeout() {}, Object, Promise,
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync('app-config.js', 'utf8').replace('var CHECKSELT_SITE_CONFIG', 'window.CHECKSELT_SITE_CONFIG'), ctx);
  vm.runInContext(js, ctx);
  const manda = (dados, origem = 'https://n-ab-0lu-script.googleusercontent.com') => ouvinte({ origin: origem, data: dados, source: { postMessage() {} } });
  return { reg, doc, manda };
}

(async () => {
  for (const arq of ['app/index.html', 'app-teste/index.html']) {
    let r = rodar(arq);
    r.manda({ tipo: 'checkselt-paisagem', ligar: true }); await espera(); await espera();
    t(arq + ': ligar faz tela cheia e trava em paisagem, nessa ordem', r.reg.join() === 'cheia,trava:landscape');
    r.manda({ tipo: 'checkselt-paisagem', ligar: false }); await espera(); await espera();
    t(arq + ': desligar volta a retrato e sai da tela cheia', r.reg.slice(2).join() === 'trava:portrait,sai' && r.doc.fullscreenElement === null);
  }
  let r = rodar('app/index.html');
  r.manda({ tipo: 'checkselt-paisagem', ligar: true }, 'https://x-script.googleusercontent.com.evil.com'); await espera();
  t('recusa origem falsa', r.reg.length === 0);
  r.manda({ tipo: 'checkselt-paisagem', ligar: 'sim' }); await espera(); await espera();
  t('ligar só com true (outro valor conta como desligar, e fora da tela cheia não faz nada)', r.reg.length === 0);
  r = rodar('app/index.html', { recusaCheia: true });
  let lancou = false; try { r.manda({ tipo: 'checkselt-paisagem', ligar: true }); await espera(); await espera(); } catch (e) { lancou = true; }
  t('sem o toque (tela cheia recusada): não trava e não quebra', !lancou && r.reg.join() === 'cheia');
  r = rodar('app/index.html', { semTrava: true });
  lancou = false; try { r.manda({ tipo: 'checkselt-paisagem', ligar: true }); await espera(); await espera(); r.manda({ tipo: 'checkselt-paisagem', ligar: false }); await espera(); await espera(); } catch (e) { lancou = true; }
  t('sem trava de orientação (iPhone): só tela cheia, e sai dela ao desligar', !lancou && r.reg.join() === 'cheia,sai');
  r = rodar('app/index.html', { recusaTrava: true });
  r.manda({ tipo: 'checkselt-paisagem', ligar: true }); await espera(); await espera();
  t('trava recusada: fica só a tela cheia, sem erro', r.reg.join() === 'cheia,trava:landscape');
  r = rodar('app/index.html', { semTelaCheia: true });
  lancou = false; try { r.manda({ tipo: 'checkselt-paisagem', ligar: true }); await espera(); await espera(); } catch (e) { lancou = true; }
  t('navegador sem tela cheia: nada acontece e não quebra', !lancou && r.reg.length === 0);
  for (const arq of ['app/index.html', 'app-teste/index.html']) {
    const h = fs.readFileSync(arq, 'utf8');
    t(arq + ': em tela cheia o quadro vai até as bordas e o fundo é branco', h.includes('html:fullscreen #moldura{top:0;right:0;bottom:0;left:0}') && h.includes('html:fullscreen body{background:#fff}'));
  }
  process.exit(f ? 1 : 0);
})();
