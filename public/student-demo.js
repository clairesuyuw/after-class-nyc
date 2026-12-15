(()=>{
'use strict';
const $=s=>document.querySelector(s), dialog=$('#studentDialog'), form=$('#studentDemoForm'), field=$('#demoSchool');
const schools=window.NYC_SCHOOLS, photos=window.CAMPUS_PHOTOS;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let method='email',loaded=false;
const lanes=[];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function campusArt(i){
 const pic=photos[schools[i]?.name];
 return pic?'<img src="'+pic.src+'" alt="" draggable="false" decoding="async">':'';
}
function init(){
 if(loaded)return;loaded=true;
 const first=[20,75,7,99,17,81,35,43,15,100,22,13,8,36,101,77,88,83].map(n=>schools.findIndex(s=>photos[s.name]?.src==='campus/'+n+'.jpg')).filter(i=>i>=0);
 const order=[...first,...schools.map((_,i)=>i).filter(i=>!first.includes(i))];
 for(let r=0;r<2;r++){
  const lane=document.createElement('div');lane.className='campus-lane';
  const indexes=order.filter((_,i)=>i%2===r);
  if(r===0)indexes.reverse();
  const row=indexes.map(i=>'<button class="campus" type="button" data-school="'+i+'" tabindex="-1">'+campusArt(i)+'<span>'+esc(schools[i].name)+'</span></button>').join('');
  lane.innerHTML='<div class="campus-belt">'+row+row+'</div>';
  $('#campusRows').append(lane);lanes.push(lane);
  const half=lane.firstChild.offsetWidth/2;
  const offset=(lane.clientWidth-lane.firstChild.firstElementChild.offsetWidth)/2;
  lane.scrollLeft=r?half-offset:half-lane.clientWidth+offset;
  lane.onscroll=()=>{const w=lane.firstChild.offsetWidth/2;if(lane.scrollLeft<=0)lane.scrollLeft+=w;else if(lane.scrollLeft>w)lane.scrollLeft-=w};
 }
}
let frame,prev,paused=reduced.matches;
function play(t){
 if(!dialog.open||$('#browseCampus').hidden)return;
 const dt=Math.min(48,t-prev||0);prev=t;
 if(!paused&&!$('#campusRows').matches(':hover')&&!document.hidden)lanes.forEach((l,i)=>{
   l.rem=(l.rem||0)+dt*.033;
   if(l.rem>=1){l.scrollLeft+=(i?1:-1)*Math.floor(l.rem);l.rem%=1}
 });
 frame=requestAnimationFrame(play);
}
function toggle(v){paused=v;$('#pauseSchools').textContent=paused?'Play photos':'Pause photos'}
toggle(paused);$('#pauseSchools').onclick=()=>toggle(!paused);
$('#campusRows').addEventListener('touchstart',()=>toggle(true),{passive:true});
function browse(){
 form.reset();select('email');$('#demoFileNote').textContent='Choose a sample ID only. The image stays on this device.';
 $('#browseCampus').hidden=false;$('#confirmCampus').hidden=true;dialog.setAttribute('aria-labelledby','studentTitle');
 $('#schoolFind').reset();$('#schoolMatchStatus').textContent='Choose a photo below or search by school name.';
 dialog.scrollTop=0;init();cancelAnimationFrame(frame);frame=requestAnimationFrame(play);
}
function choose(s,from){
 const i=schools.indexOf(s),info=photos[s.name],rect=from?.getBoundingClientRect();
 const target=$('#selectedCampus');
 target.innerHTML='<div class="chosen-shot">'+campusArt(i)+'<h2 id="chosenName">'+esc(s.name)+'</h2></div>'+(info?'<a target="_blank" rel="noopener noreferrer" href="'+esc(info.source)+'">'+esc(info.credit)+' · Image source</a>':'');
 $('#browseCampus').hidden=true;$('#confirmCampus').hidden=false;dialog.setAttribute('aria-labelledby','chosenName');dialog.scrollTop=0;
 const shot=target.firstElementChild,b=shot.getBoundingClientRect();
 if(!reduced.matches){
  const dx=rect?rect.left+rect.width/2-b.left-b.width/2:0,dy=rect?rect.top+rect.height/2-b.top-b.height/2:20;
  shot.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+(rect?rect.width/b.width:.75)+')',opacity:.65},{transform:'none',opacity:1}],{duration:480,easing:'cubic-bezier(.2,.8,.24,1)'});
 }
 $('#demoEmail').focus({preventScroll:true});
}
$('#campusRows').onclick=e=>{const b=e.target.closest('[data-school]');if(b)choose(schools[b.dataset.school],b)};
field.addEventListener('campus-pick',e=>choose(e.detail));
$('#schoolFind').onsubmit=e=>{e.preventDefault();if(field.value.trim())choose(window.findNYCSchools(field.value)[0]||{name:field.value.trim()})};
$('#changeSchool').onclick=browse;
function select(m){
 method=m;$('#emailDemoFields').hidden=m!=='email';$('#cardDemoFields').hidden=m!=='card';
 $('#demoEmail').disabled=m!=='email';$('#demoCard').disabled=m!=='card';
 $('#emailDemoTab').setAttribute('aria-pressed',String(m==='email'));$('#cardDemoTab').setAttribute('aria-pressed',String(m==='card'));$('#demoStatus').textContent='';
}
$('#emailDemoTab').onclick=()=>select('email');$('#cardDemoTab').onclick=()=>select('card');
$('#demoCard').onchange=()=>{$('#demoFileNote').textContent=$('#demoCard').files[0]?'Sample selected locally. It will not be uploaded.':'Use a sample, not your real ID. No upload.'};
$('#studentBtn').onclick=()=>{if(!dialog.open){dialog.showModal();document.body.style.overflow='hidden';browse()}};
$('.student-close').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>{cancelAnimationFrame(frame);form.reset();$('#schoolFind').reset();$('#selectedCampus').replaceChildren();});
form.onsubmit=e=>{
 e.preventDefault();
 if(method==='email'&&!/^[^\s@]+@(?:[a-z0-9-]+\.)+edu$/i.test($('#demoEmail').value.trim())){$('#demoStatus').textContent='Enter a fictional school email ending in .edu for the demo.';return}
 if(method==='card'){const file=$('#demoCard').files[0];if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024){$('#demoStatus').textContent='Choose a sample PNG, JPG or WebP image under 5 MB.';return}}
 try{sessionStorage.setItem('afterclass:demoAccess','1')}catch{}
 $('#studentBtn').textContent='Demo access active';dialog.close();document.body.style.overflow='';
 window.scrollTo({top:0,behavior:reduced.matches?'instant':'smooth'});$('.reel').focus({preventScroll:true});
};
try{if(sessionStorage.getItem('afterclass:demoAccess')==='1')$('#studentBtn').textContent='Demo access active'}catch{}
})();
