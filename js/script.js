'use strict';
const menuToggle=document.getElementById('menuToggle');
const navLinks=document.getElementById('navLinks');
menuToggle.addEventListener('click',()=>{const open=navLinks.classList.toggle('open');menuToggle.setAttribute('aria-expanded',String(open));menuToggle.textContent=open?'✕':'☰';});
navLinks.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{navLinks.classList.remove('open');menuToggle.setAttribute('aria-expanded','false');menuToggle.textContent='☰';}));
document.getElementById('year').textContent=new Date().getFullYear();
const dateField=document.getElementById('date');
const today=new Date();const localToday=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');dateField.min=localToday;
document.querySelectorAll('[data-service]').forEach(a=>a.addEventListener('click',()=>{document.getElementById('service').value=a.dataset.service;}));
document.getElementById('bookingForm').addEventListener('submit',event=>{
 event.preventDefault();const form=event.currentTarget;if(!form.reportValidity())return;
 const name=document.getElementById('clientName').value.trim();const service=document.getElementById('service').value;
 const date=dateField.value;const time=document.getElementById('time').value;const notes=document.getElementById('notes').value.trim();
 if(!name||!service||!date||!time)return;
 if(date<localToday){alert('Please choose today or a future date.');return;}
 const message=`Hello Phethie's Beauty and Glamour! ✨\n\nI'd like to enquire about an appointment.\nName: ${name}\nService: ${service}\nPreferred date: ${date}\nPreferred time: ${time}${notes?'\nAdditional details: '+notes:''}\n\nPlease confirm availability and pricing. Thank you!`;
 const url='https://wa.me/27743434539?text='+encodeURIComponent(message);
 const tab=window.open(url,'_blank','noopener,noreferrer');if(!tab)window.location.href=url;
});
