(() => {
  'use strict';
  const $ = q => document.querySelector(q);
  const all = q => Array.from(document.querySelectorAll(q));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const move = (el, frames, ms, delay = 0) => {
    if (reduced.matches || !el.animate) return;
    el.getAnimations().filter(a=>!a.animationName).forEach(a=>a.cancel());
    el.animate(frames, { duration: ms, delay, easing:'cubic-bezier(.18,.73,.28,1)',fill:'backwards' });
  };
  const range = $('#amount');
  // app.js updates the quote first. Only decorate those values and their transitions.
  const previous = new WeakMap();
  function roll(el) {
    const value=el.textContent.replace(/^NT\$\s*/, '');
    const before=previous.get(el);
    previous.set(el,value);
    if (!before || before===value || reduced.matches) {
      el.textContent=value;
      return;
    }
    const direction=Number(value.replace(/,/g,'')) > Number(before.replace(/,/g,'')) ? 1 : -1;
    // Only the changing digits move. The readout itself always matches the slider.
    el.replaceChildren(...Array.from(value, (char, i) => {
      const digit = document.createElement('span');
      digit.textContent = char;
      if(before[before.length+i-value.length] !== char) {
        move(digit,[{opacity:.52,transform:'translateY('+direction*22+'%)'},{opacity:1,transform:'none'}],
          230, (value.length-1-i)*12);
      }
      return digit;
    }));
  }

  function decorateQuote(kind) {
    const level=(range.valueAsNumber-Number(range.min))/(Number(range.max)-Number(range.min));
    $('.track').style.setProperty('--fraction',level);
    range.setAttribute('aria-valuetext',$('#amount-value').textContent);
    $('#principal').textContent=$('#amount-value').textContent;
    $('#months').textContent=$('[data-term][aria-pressed="true"]').dataset.term+' 期';
    roll($('#amount-value'));
    roll($('#payment'));
    if(kind) pulse(kind);
  }
  const pulse = kind => window.dispatchEvent(new CustomEvent('city-pulse',{
    detail:{kind,level:(range.valueAsNumber - 50000)/2950000}
  }));

  decorateQuote();
  range.addEventListener('input',()=>decorateQuote('amount'));
  range.onchange = () => move($('.bead'),[{transform:'scale(1.28)'},{transform:'scale(.9)'},{transform:'none'}],330);

  for(const button of all('[data-term]')) button.addEventListener('click',()=>{
    decorateQuote('term');
    move(button,[{transform:'translateY(2px) scale(.92)'},{transform:'scale(1.06)'},{transform:'none'}],330);
    move($('#rate'),[{opacity:.4,transform:'translateY(5px)'},{opacity:1,transform:'none'}],350);
    move($('.plaque'),[{filter:'brightness(1.17)'},{filter:'none'}],600);
  });
  $('#purpose').onclick = () => $('#uses').showModal();
  $('#detail').onclick = () => $('#costs').showModal();
  const uses = all('.purposes button');
  for(const option of uses) option.onclick = () => {
    $('#purpose-value').textContent=option.textContent;
    $('#uses').close();
    move($('#purpose-value'),[{opacity:.3,transform:'translateY(8px)'},{opacity:1,transform:'none'}],280);
  };
  for(const dialog of all('#costs, #uses')){
    dialog.querySelector('.close').onclick=()=>dialog.close();
    dialog.onclick=e=>{
      if(e.target!==dialog)return;
      const b=dialog.getBoundingClientRect();
      if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();
    };
  }

  $('#apply').addEventListener('click',()=>{
    all('#lead-form > *').forEach((el,i)=>move(el,[{opacity:.5,transform:'translateY(12px)'},{opacity:1,transform:'none'}],340,i*32));
  });

  // All five fields are rendered together. app.js owns validation and submission.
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

  if (location.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    $('.preview-tip').hidden=false;
    new MutationObserver(() => {
      if (!$('#success').hidden) window.scrollTo(0,0);
    }).observe($('#success'),{attributeFilter:['hidden']});
    $('#result-label').textContent='本機預覽・尚未實際送出';
    $('.privacy').textContent='本機預覽，請使用測試資料，資料不會送出。';
    const lineInfo=$('#copy-line-name-status');
    lineInfo.textContent='本機預覽不會複製資料或開啟 LINE。';
    $('#line-add-button').addEventListener('click', e=>{
      e.preventDefault();
      e.stopImmediatePropagation();
      move(lineInfo,[{opacity:.3},{opacity:1}],300);
    },true);
    $('#restart').hidden=false;
    $('#restart').onclick=()=>{
      form.reset();
      form.querySelectorAll('.field-error, #form-status').forEach(el=>{ el.textContent=''; });
      $('#line-name-to-send').textContent='';
      $('#success').hidden=true;
      $('#calculator').hidden=false;
      window.scrollTo(0,0);
      range.dispatchEvent(new Event('input'));
    };
  }
  const art=$('.hero-art');
  art.onclick=()=>{
    pulse('tap');
    move(art,[{scale:'1'},{scale:'1.028',offset:.33},{scale:'1'}],830);
  };
  art.onpointermove=ev=>{
    if(reduced.matches||ev.pointerType!=='mouse')return;
    const {left,top,width,height}=$('.hero').getBoundingClientRect();
    art.style.setProperty('--dx',((ev.clientX-left)/width-.5)*3.4+'px');
    art.style.setProperty('--dy',((ev.clientY-top)/height-.5)*3+'px');
  };
  art.onpointerleave=()=>{art.style.removeProperty('--dx');art.style.removeProperty('--dy')};

  const pieces=(n,cb)=>Array.from({length:n},(_,i)=>cb(i)).join('');
  function engraving(){
   const waves=pieces(23,i=>'<path d="M-10 '+(124+i)+' C180 '+(47+i*3)+' 191 '+(170+i/2)+' 367 '+(70+i*1.5)+'" stroke="url(#metalLine)" stroke-width="'+(i?'.42':'1.1')+'" opacity="'+(i?.42:1)+'"/>');
   const etch='<defs><linearGradient id="metalLine" x1="0" y1="1" x2=".83" y2="0"><stop stop-color="#a56b2c"/><stop offset=".56" stop-color="#ffeda9"/><stop offset="1" stop-color="#d8a65a"/></linearGradient></defs>';
   const threads='<g transform="translate(0 7)"><defs><linearGradient id="threads"><stop stop-color="white" stop-opacity="0"/><stop offset=".2" stop-color="white" stop-opacity=".18"/><stop offset=".68" stop-color="white"/></linearGradient><mask id="t"><rect x="0" y="0" width="340" height="120" fill="url(#threads)"/></mask></defs><g mask="url(#t)">'+waves+'</g></g>';
   return etch+threads;
  }
  $('#ridges').innerHTML=engraving();
})();
