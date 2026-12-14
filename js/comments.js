(function(){
const API=(window.PHETHIE_API||'').replace(/\/+$/,'');
const list=document.getElementById('reviewList'),form=document.getElementById('reviewForm'),sum=document.getElementById('reviewSummary'),msg=document.getElementById('rvMsg'),btn=document.getElementById('rvSubmit');
if(!list||!form)return;
const stars=n=>'★'.repeat(n)+'☆'.repeat(5-n);
function say(t,err){msg.textContent=t;msg.classList.toggle('err',!!err);}
function render(data){
 list.innerHTML='';
 if(!data.comments.length){const p=document.createElement('p');p.className='review-empty';p.textContent='No comments yet. Be the first to share your experience!';list.appendChild(p);sum.textContent='Share your experience with us.';return;}
 sum.textContent=data.average.toFixed(1)+' ★ average from '+data.count+(data.count===1?' comment':' comments');
 data.comments.forEach(c=>{
  const card=document.createElement('article');card.className='review-card';
  const top=document.createElement('div');top.className='rv-top';
  const n=document.createElement('strong');n.textContent=c.name;
  const t=document.createElement('time');t.dateTime=c.createdAt;t.textContent=new Date(c.createdAt).toLocaleDateString('en-ZA',{year:'numeric',month:'short',day:'numeric'});
  top.append(n,t);
  const st=document.createElement('div');st.className='rv-stars';st.setAttribute('aria-label',c.rating+' out of 5 stars');st.textContent=stars(c.rating);
  const p=document.createElement('p');p.textContent=c.text;
  card.append(top,st,p);list.appendChild(card);
 });
}
async function load(){
 try{const r=await fetch(API+'/comments');if(!r.ok)throw 0;render(await r.json());}
 catch(e){list.innerHTML='';const p=document.createElement('p');p.className='review-empty';p.textContent='Comments could not be loaded right now. Please try again later.';list.appendChild(p);}
}
if(!API){
 list.innerHTML='<p class="review-empty">Comments are coming soon.</p>';
 form.hidden=true;sum.textContent='Share your experience with us.';return;
}
form.addEventListener('submit',async e=>{
 e.preventDefault();say('');
 const f=new FormData(form),rating=+f.get('rating'),name=String(f.get('name')||'').trim(),text=String(f.get('text')||'').trim();
 if(!rating)return say('Please choose a star rating.',true);
 if(!name)return say('Please enter your name.',true);
 if(text.length<3)return say('Please write a short comment.',true);
 btn.disabled=true;
 try{
  const r=await fetch(API+'/comments',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name,text,rating,website:f.get('website')||''})});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)return say(d.error||(r.status===429?'Too many tries. Please wait a moment.':'Something went wrong. Please try again.'),true);
  form.reset();say('Thank you! Your comment will appear once we have read it.');
 }catch(err){say('Could not send. Please check your connection and try again.',true);}
 finally{btn.disabled=false;}
});
load();
})();
