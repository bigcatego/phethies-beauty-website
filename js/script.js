'use strict';
const menuToggle=document.getElementById('menuToggle');
const navLinks=document.getElementById('navLinks');
menuToggle.addEventListener('click',()=>{const open=navLinks.classList.toggle('open');menuToggle.setAttribute('aria-expanded',String(open));menuToggle.textContent=open?'✕':'☰';});
navLinks.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{navLinks.classList.remove('open');menuToggle.setAttribute('aria-expanded','false');menuToggle.textContent='☰';}));
document.getElementById('year').textContent=new Date().getFullYear();
const dateField=document.getElementById('date');
const today=new Date();const localToday=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');dateField.min=localToday;
const rm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const fmt=(lo,hi)=>lo===hi?'R'+lo:'R'+lo+' – R'+hi;
const picks=[...document.querySelectorAll('.pick')];
const tabsEl=document.getElementById('treatTabs'),panelsEl=document.getElementById('treatPanels'),tabs=[];
function addTab(name,panel){const b=document.createElement('button');b.type='button';b.className='ttab';b.setAttribute('role','tab');b.innerHTML=name+'<span class="cnt" hidden></span>';const i=tabs.length;b.onclick=()=>showTab(i);tabsEl.appendChild(b);tabs.push({b,panel});}
function showTab(i){tabs.forEach((x,j)=>{x.panel.hidden=i!==j;x.b.setAttribute('aria-selected',String(i===j));});}
document.querySelectorAll('.price-item').forEach(d=>{const name=d.querySelector('.price-name').firstChild.textContent.trim();const panel=document.createElement('div');panel.className='treat-grid';panel.setAttribute('role','tabpanel');
 d.querySelectorAll('.pick').forEach(p=>{const l=document.createElement('label');l.className='chip';l.innerHTML='<input class="svc" type="checkbox"><span class="ct"><span class="cn"></span><em></em></span>';
  l.querySelector('input').value=p.value;l.querySelector('.cn').textContent=p.closest('label').querySelector('.pn').textContent;l.querySelector('em').textContent=p.dataset.label;panel.appendChild(l);});
 panelsEl.appendChild(panel);addTab(name,panel);});
const otherPanel=document.getElementById('panelOther');panelsEl.appendChild(otherPanel);addTab('Other',otherPanel);showTab(0);
const svcs=[...document.querySelectorAll('.svc')];
const selCount=document.getElementById('selCount'),selTotal=document.getElementById('selTotal'),selBar=document.getElementById('selectBar'),selClear=document.getElementById('selClear'),formTotal=document.getElementById('formTotal'),svcError=document.getElementById('svcError');
function chosen(){return svcs.filter(c=>c.checked).map(c=>c.value);}
function totals(){let lo=0,hi=0,n=0,from=false;picks.forEach(p=>{if(p.checked){lo+=+p.dataset.min;hi+=+p.dataset.max;n++;if(p.dataset.from)from=true;}});return{lo,hi,n,from};}
function tl(t){return (t.from?'from ':'')+fmt(t.lo,t.hi);}
function tween(el,t){const pre='Estimated total: '+(t.from?'from ':'');const s=el._s||{lo:0,hi:0};el._s={lo:t.lo,hi:t.hi};cancelAnimationFrame(el._r);if(rm){el.textContent=pre+fmt(t.lo,t.hi);return;}const t0=performance.now();(function f(n){const p=Math.min((n-t0)/450,1),e=1-Math.pow(1-p,3);el.textContent=pre+fmt(Math.round(s.lo+(t.lo-s.lo)*e),Math.round(s.hi+(t.hi-s.hi)*e));if(p<1)el._r=requestAnimationFrame(f);})(t0);}
function render(){
 const t=totals(),all=chosen(),k=all.length;
 selBar.classList.toggle('empty',k===0);selClear.hidden=k===0;
 selCount.textContent=k===0?"Tick the services you'd like":k+(k===1?' service selected':' services selected');
 if(k===0){selTotal.textContent='You can choose as many as you want.';selTotal._s=null;}else if(t.n){tween(selTotal,t);}else{selTotal.textContent='Prices confirmed on WhatsApp';selTotal._s=null;}
 formTotal.hidden=!t.n;if(t.n)tween(formTotal,t);else formTotal._s=null;
 document.querySelectorAll('.price-item').forEach(d=>{const c=d.querySelectorAll('.pick:checked').length,b=d.querySelector('.price-count');b.hidden=!c;b.textContent=c+' selected';});
 tabs.forEach(x=>{const c=x.panel.querySelectorAll('.svc:checked').length,e=x.b.querySelector('.cnt');e.hidden=!c;e.textContent=c;});
 if(k)svcError.hidden=true;
}
function setChecked(v,on){picks.concat(svcs).forEach(c=>{if(c.value===v)c.checked=on;});}
picks.forEach(p=>p.addEventListener('change',()=>{setChecked(p.value,p.checked);render();}));
svcs.forEach(c=>c.addEventListener('change',()=>{setChecked(c.value,c.checked);render();}));
selClear.addEventListener('click',()=>{picks.concat(svcs).forEach(c=>c.checked=false);render();});
document.querySelectorAll('[data-service]').forEach(a=>a.addEventListener('click',()=>{setChecked(a.dataset.service,true);const sv=svcs.find(c=>c.value===a.dataset.service);if(sv){const i=tabs.findIndex(x=>x.panel.contains(sv));if(i>-1)showTab(i);}render();}));
render();
document.getElementById('bookingForm').addEventListener('submit',event=>{
 event.preventDefault();const form=event.currentTarget;if(!form.reportValidity())return;
 const name=document.getElementById('clientName').value.trim();const list=chosen();
 const date=dateField.value;const time=document.getElementById('time').value;const notes=document.getElementById('notes').value.trim();
 if(!list.length){svcError.hidden=false;svcError.scrollIntoView({block:'center',behavior:'smooth'});return;}
 if(!name||!date||!time)return;
 if(date<localToday){alert('Please choose today or a future date.');return;}
 const t=totals();
 const lines=list.map(v=>{const p=picks.find(x=>x.value===v);return '• '+v+(p?' ('+p.dataset.label+')':'');}).join('\n');
 const message=`Hello Phethie's Beauty and Glamour! ✨\n\nI'd like to enquire about an appointment.\nName: ${name}\nServices:\n${lines}${t.n?'\nEstimated total: '+tl(t):''}${shade?'\nFavourite shade: '+shade:''}\nPreferred date: ${date}\nPreferred time: ${time}${notes?'\nAdditional details: '+notes:''}\n\nPlease confirm availability and pricing. Thank you!`;
 const url='https://wa.me/27743434539?text='+encodeURIComponent(message);
 const tab=window.open(url,'_blank','noopener,noreferrer');if(!tab)window.location.href=url;
});

/* Open price group from service cards */
document.querySelectorAll('[data-open]').forEach(a=>a.addEventListener('click',()=>{const d=document.querySelector('.price-item[data-group="'+a.dataset.open+'"]');if(d)d.open=true;}));
/* Sparkle burst on Book selected */
document.getElementById('selBook').addEventListener('click',e=>{if(rm||e.currentTarget.closest('.empty'))return;const b=e.currentTarget,k=['#d0457a','#b68d65','#e8a5b8','#743c50'];
for(let i=0;i<22;i++){const p=document.createElement('i');p.className='pt';const a=Math.random()*6.28,d=40+Math.random()*60;p.style.cssText='--x:'+Math.cos(a)*d+'px;--y:'+Math.sin(a)*d+'px;--k:'+k[i%4];b.appendChild(p);setTimeout(()=>p.remove(),800);}});
/* Hero butterflies */
const hb=document.getElementById('heroBf');
if(hb&&!rm){const cols=['#c24a78','#e07aa0','#b68d65','#a94f9a','#d0457a'];
for(let i=0;i<5;i++){const d=document.createElement('div');d.className='bf';d.style.cssText='--y:'+(8+i*16)+'%;--d:'+(17+i*3)+'s;--l:-'+(i*4.5)+'s;--c:'+cols[i]+';--z:'+(30+(i%3)*9)+'px';
d.innerHTML='<div class="bf-in" style="animation-delay:-'+i*.7+'s"><svg viewBox="0 0 40 40"><path class="wl" d="M20 20C2 0-2 18 8 24C0 30 10 38 20 24Z"/><path class="wr" d="M20 20C38 0 42 18 32 24C40 30 30 38 20 24Z"/></svg></div>';hb.appendChild(d);}}
/* Pick your polish */
let shade='';
const shades=[['#d0457a','Hot pink'],['#e8a5b8','Ballet pink'],['#8e1f2f','Cherry red'],['#b68d65','Gold shimmer'],['#f6efe9','French white'],['#5b2a6e','Midnight plum']];
const pn=document.getElementById('polishNails'),ps=document.getElementById('polishSw'),pname=document.getElementById('polishName');
[58,70,78,70,50].forEach(h=>{pn.insertAdjacentHTML('beforeend','<svg viewBox="0 0 40 64" style="height:'+h*1.1+'px" aria-hidden="true"><path class="n" d="M2 64C2 26 12 2 20 2C28 2 38 26 38 64Z"/><path d="M11 50C10 32 14 16 18 9" stroke="#fff" stroke-opacity=".6" stroke-width="3" fill="none" stroke-linecap="round"/></svg>');});
shades.forEach(x=>{const b=document.createElement('button');b.type='button';b.style.setProperty('--k',x[0]);b.setAttribute('aria-label',x[1]);b.setAttribute('aria-pressed','false');
b.onclick=()=>{pn.style.setProperty('--nail',x[0]);shade=x[1];pname.textContent=x[1];ps.querySelectorAll('button').forEach(y=>y.setAttribute('aria-pressed','false'));b.setAttribute('aria-pressed','true');};ps.appendChild(b);});
