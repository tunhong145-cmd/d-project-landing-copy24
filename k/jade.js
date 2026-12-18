(() => {
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const minimal = matchMedia('(prefers-reduced-motion: reduce)');
const icons = {
 mark: '<path fill="currentColor" stroke="none" d="M1 18 7 6h5l-6 12zm8 0 6-12h5l-6 12zM17 18l4-8 2 4-2 4z"/>',
 wallet: '<path d="M20 8V6.5H5a2 2 0 0 1-.4-4L16 1v5M3 5v13a3 3 0 0 0 3 3h14v-4m1-6h-5a3 3 0 1 0 0 6h5z"/><path d="M16 14h.2"/>',
 date: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M7 15l3 3 6-5"/>',
 purpose: '<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
 down: '<path d="m5 9 7 7 7-7"/>',
 right: '<path d="m9 5 7 7-7 7"/>',
 signal:'<path d="M2 13h5l3-8 4 14 3-8 2 2h3"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>'
};
for(const node of $$('[data-icon]')){
 node.setAttribute('aria-hidden','true');
 node.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[node.dataset.icon]+'</svg>';
}

// Fine line screen prints on the monthly quote.
function decorate(){
 const lines=[];
 for(let i=0;i<33;i++){
  const p=i/32;
  const curve='M0 '+(119+24*p)+' Q40 '+(89+50*p)+' 110 '+(99+44*p)+' T239 '+(77+38*p)+' Q268 '+(67+35*p)+' 316 '+(72-i)+' T369 '+(16-i);
  lines.push('<path d="'+curve+'"/>');
 }
 $('.engraving').innerHTML='<svg viewBox="0 0 340 110" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width=".62">'+lines.join('')+'</svg>';
}
decorate();
// app.js owns amounts, rates and submission. Only format the rendered quote here.
const range=$('#amount');
let frame, current;
function setCurrency(node,value){
 const currency=document.createElement('small');
 currency.textContent='NT$';
 node.replaceChildren(currency,document.createTextNode(' '+value));
}
function update(first){
 const progress=(range.valueAsNumber-Number(range.min))/(Number(range.max)-Number(range.min));
 range.style.setProperty('--progress',progress*100+'%');
 document.body.style.setProperty('--position',progress);
 range.setAttribute('aria-valuetext','新台幣 '+range.valueAsNumber.toLocaleString('zh-TW')+' 元');
 setCurrency($('#amount-value'),range.valueAsNumber.toLocaleString('zh-TW'));
 const dst=$('#payment');
 const value=Number(dst.textContent.replace(/[^0-9]/g,''));
 cancelAnimationFrame(frame);
 const start=current??value, time=performance.now();
 function roll(now){
   const t=first||minimal.matches?1:Math.min(1,Math.max(0,(now-time)/240));
   current=start+(value-start)*(1-Math.pow(1-t,3));
   setCurrency(dst,Math.round(current).toLocaleString('zh-TW'));
   if(t<1)frame=requestAnimationFrame(roll);
 }
 roll(time);
 if(!first)document.dispatchEvent(new CustomEvent('reprice',{detail:{progress}}));
}
range.addEventListener('input',()=>update(false));
for(const b of $$('[data-term]'))b.addEventListener('click',()=>{
 update(false);
 if(!minimal.matches&&b.animate){
  b.animate([{transform:'scale(.92)'},{transform:'scale(1.04)'},{transform:'none'}],{duration:290});
  $('.engraving').animate([{translate:'0 0'},{translate:'-2% -8%'},{translate:'0 0'}],{duration:550});
 }
});
update(true);
for(const [id,selector] of [['#costs','#detail'],['#uses','#purpose']]){
 const modal=$(id);
 const close=()=>modal.close?modal.close():modal.removeAttribute('open');
 $(selector).onclick=()=>modal.showModal?modal.showModal():modal.setAttribute('open','');
 modal.querySelector('.dialog-head button').onclick=close;
 modal.addEventListener('click',e=>{
  if(e.target!==modal)return;
  const box=modal.getBoundingClientRect();
  if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)close();
 });
 for(const choice of modal.querySelectorAll('.purposes button')){
  choice.addEventListener('click',()=>{$('#purpose-value').textContent=choice.textContent;close()});
 }
}
const sparkles=[[86,12],[74,31],[92,46],[55,70],[74,62]];
for(const [i,[x,y]] of sparkles.entries()){
 const a=document.createElement('i');
 a.style.cssText='left:'+x+'%;top:'+y+'%;width:'+(i%2?12:18)+'px;animation-delay:'+(-.63*i)+'s;animation-duration:'+(3.3+i*.42)+'s';
 $('.motes').append(a);
}
const hero=$('.intro-module'), art=$('.art');
hero.addEventListener('pointermove',e=>{
 if(minimal.matches)return;
 const b=hero.getBoundingClientRect();
 art.style.setProperty('--parallax-x',3.5*((e.clientX-b.left)/b.width-.5)+'px');
 art.style.setProperty('--parallax-y',3*((e.clientY-b.top)/b.height-.5)+'px');
});
hero.addEventListener('pointerleave',()=>{art.style.removeProperty('--parallax-x');art.style.removeProperty('--parallax-y')});
let light;
document.addEventListener('reprice',()=>{
 if(minimal.matches||!art.animate)return;
 light?.cancel();
 light=$('.lustre').animate([{translate:'-110% 0'},{translate:'120% 0'}],{duration:830,easing:'ease-out'});
});
// All five fields are rendered together. K's app.js owns validation and submission.
const form=$('#lead-form'), submit=$('#next');
const selectedWarning=()=>form.querySelector('[name="warning_account"]:checked');
$('.warning-fieldset').addEventListener('change',()=>{
 if(selectedWarning()) $('[data-error-for="warning_account"]').textContent='';
});
form.addEventListener('submit',()=>{
 if(!selectedWarning() && !form.querySelector('input.invalid')) {
  form.querySelector('[name="warning_account"]').focus();
 }
});
new MutationObserver(()=>{
 const pending=submit.disabled && selectedWarning()?.value!=='警示戶';
 form.inert=pending;
 form.setAttribute('aria-busy',String(pending));
 $('#back').disabled=pending;
}).observe(submit,{attributes:true,attributeFilter:['disabled']});

if (location.protocol==='file:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)){
 $('#line-add-button').addEventListener('click', e=>{e.preventDefault();e.stopImmediatePropagation();$('#copy-line-name-status').textContent='本機預覽，不會開啟 LINE。'},true);
 $('#success .check').insertAdjacentHTML('afterend','<p style="font-size:.9rem;margin:.5em 0;color:var(--accent)">本機模擬・未送出資料</p>');
 $('.preview-tip').hidden=false;
}
})();
