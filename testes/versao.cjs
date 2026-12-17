/* Aviso "Há uma versão nova" no /app/: aparece quando o service worker troca numa página que já era controlada;
   na primeira instalação (sem controlador antes) não aparece. */
const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync('app/index.html','utf8');
const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(j=>j.includes('controllerchange'));
let f=0;const t=(r,v)=>{console.log((v?'ok   ':'ERRO ')+r);if(!v)f++};
t('a página do app tem a faixa de versão nova',/id="novaVersao"[^>]*hidden/.test(html)&&!!js);
function montar(controlada){
  const ouv={},doc={},recarregou=[];let atualizou=0;
  const els={novaVersao:{hidden:true},atualizarAgora:{},atualizarDepois:{}};
  const ctx={navigator:{serviceWorker:{controller:controlada?{}:null,addEventListener:(k,fn)=>{ouv[k]=fn},getRegistration:()=>Promise.resolve({update:()=>{atualizou++}})}},
    document:{hidden:false,getElementById:id=>els[id],addEventListener:(k,fn)=>{doc[k]=fn}},location:{reload:()=>recarregou.push(1)},Date:{now:()=>ctx.agora},agora:1000,Promise};
  vm.createContext(ctx);vm.runInContext(js,ctx);return {ouv,doc,els,recarregou,ctx,atualizou:()=>atualizou};
}
let m=montar(true);m.ouv.controllerchange();t('página já controlada: mostra a faixa',m.els.novaVersao.hidden===false);
m.els.atualizarDepois.onclick();t('"Depois" esconde a faixa',m.els.novaVersao.hidden===true);
m.els.atualizarAgora.onclick();t('"Atualizar" recarrega a página',m.recarregou.length===1);
m=montar(false);m.ouv.controllerchange();t('primeira instalação: não mostra',m.els.novaVersao.hidden===true);
m.ouv.controllerchange();t('segunda troca na mesma página: mostra',m.els.novaVersao.hidden===false);
m=montar(true);m.doc.visibilitychange();t('voltou à tela antes de 1 h: não confere',m.atualizou()===0);
m.ctx.agora=1000+3600001;m.doc.visibilitychange();
setTimeout(()=>{t('voltou à tela depois de 1 h: confere se há versão nova',m.atualizou()===1);process.exit(f?1:0)},20);
