(()=>{
'use strict';
const $=q=>document.querySelector(q);
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const categories=[
  ['Food','supernice','Food','Pizza • Bagels • BBQ','#ff5127'],
  ['Drinks','citycoffee','Drinks','Happy hour • 21+ for alcohol','#bb9eff'],
  ['Culture','whitney','Culture','Museums • Galleries','#e6ff53'],
  ['Entertainment','bam','Shows','Film • Music • Theater','#73eaa3'],
  ['Shopping','converse','Shopping','Sneakers • Style • Art supplies','#ffe999']
].map(([key,photo,title,tag,color])=>({key,photo,title,tag,color,count:window.DEALS.filter(d=>window.matchesActivity(d,key)).length}));
const reel=$('.reel'),count=categories.length;
const mod=n=>(n%count+count)%count;
const cards=categories.map(({key,photo,title,tag,color,count:n},i)=>{
 const b=document.createElement('button');
 b.type='button'; b.tabIndex=-1;b.ariaLabel=key+', '+n+' offers'; b.className='poster cat-'+i;
 b.style.setProperty('--paper',color);
 b.innerHTML='<span class="print"><span class="poster-top"><span>AFTER CLASS</span><span>NYC</span></span><b>'+title+'</b><span class="poster-image"><img draggable="false" alt="" src="photos/'+photo+'.jpg"></span><span class="poster-tag">'+tag+'</span><span class="bar-code"></span></span>';
 $('#posters').append(b);
 b.addEventListener('click',e=>{if(e.detail===0)pick(i)});
 return b;
});
window.addEventListener('directory-updated',()=>{
 categories.forEach((c,i)=>{c.count=window.DEALS.filter(d=>window.matchesActivity(d,c.key)).length;cards[i].ariaLabel=c.key+', '+c.count+' offers'});
 paint(performance.now());
});
let position=0,goal=0,step=0,raf=0,maskTime=-Infinity,drag=null,wheelTimer;
const dist=i=>mod(i-position+count/2)-count/2;
const frame=$('.selection-frame');
function outline(moving){
 const jitter=(x,y)=>[x+(Math.random()-.5)*7,y+(Math.random()-.5)*7].join(',');
 [...frame.children].forEach((el,i)=>{
  const c=i?7:4;
  el.setAttribute('d','M'+[[c,8],[72,c],[152,6],[252,c],[255,71],[253,172],[256,285],[253,354],[178,355],[78,354],[5,353],[6,245],[4,156],[6,80]].map(p=>jitter(...p)).join('L')+'Z');
 });
 cards.forEach((card,i)=>{
   const k=Math.min(1,Math.abs(dist(i))),j=(x,y)=>[x+(Math.random()-.5)*3,y+(Math.random()-.5)*3].map(v=>v+'%').join(' ');
   const crop=2+k*5;
   card.style.clipPath='polygon('+[[crop,3],[29,2],[63,3],[94,1],[99,18],[97,47],[99,64],[96,97],[62,99],[24,97],[3,99],[crop,80],[2,56],[crop,32]].map(p=>j(...p)).join(',')+')';
 });
}
function paint(time,force=false){
 const active=mod(Math.round(position));
 cards.forEach((b,i)=>{
   const d=dist(i),a=Math.abs(d),k=Math.min(a,1);
   b.style.transform='translate(-50%,-50%) translateX('+(d*step)+'px) scale('+(1-.18*k-.084*Math.max(0,a-1))+') rotate('+(Math.sign(d)*k*(i%2?3:-3))+'deg)';
   b.style.opacity=Math.max(0,Math.min(1,(2.5-a)*3.4));
   b.setAttribute('aria-pressed',String(i===active));
 });
 if(force||(!reduce.matches&&time-maskTime>92)){outline();maskTime=time}
 const c=categories[active],label=c.key+' · '+c.count+' offers';
 if($('#choice').textContent!==label)$('#choice').textContent=label;
}
function measure(){step=Math.min(reel.clientWidth*.677,cards[0].offsetWidth*1.14+reel.clientWidth*.022);paint(performance.now(),true)}
new ResizeObserver(measure).observe(reel);measure();
function settle(){
 cancelAnimationFrame(raf);
 function tick(time){
  position+=(goal-position)*.19;
  if(reduce.matches||Math.abs(goal-position)<.002){position=goal=mod(goal);paint(time,true);return;}
  paint(time);raf=requestAnimationFrame(tick);
 }
 raf=requestAnimationFrame(tick);
}
function moveTo(n){if(busy)return;goal=Math.round(n);settle()}
function shift(n){moveTo(Math.round(goal)+n)}
$('#prevCat').onclick=()=>shift(-1);$('#nextCat').onclick=()=>shift(1);
reel.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(mod(Math.round(position)));return}if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();shift(e.key==='ArrowLeft'?-1:1)}};
reel.onpointerdown=e=>{
 if(busy||!e.isPrimary||e.button!==0)return;
 clearTimeout(wheelTimer);cancelAnimationFrame(raf);
 drag={x:e.clientX,start:position,card:cards.indexOf(e.target.closest('.poster')),id:e.pointerId};
 reel.setPointerCapture(e.pointerId);reel.classList.add('grabbing');
};
reel.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return;
 position=goal=drag.start+(drag.x-e.clientX)/step;paint(performance.now());
};
function release(e){
 if(!drag||drag.id!==e.pointerId)return;
 const {x,start,card}=drag;drag=null;reel.classList.remove('grabbing');
 const delta=x-e.clientX;
 if(e.type==='pointerup'&&Math.abs(delta)<6&&card>=0)pick(card);
 else if(e.type==='pointerup'&&Math.abs(delta)>step*.14&&Math.round(position)===Math.round(start))moveTo(Math.round(start)+Math.sign(delta));
 else moveTo(position);
}
reel.onpointerup=reel.onpointercancel=reel.onlostpointercapture=release;
reel.addEventListener('wheel',e=>{
 if(busy||drag||Math.abs(e.deltaX)<=Math.abs(e.deltaY))return;
 e.preventDefault();cancelAnimationFrame(raf);position=goal=position+e.deltaX/step;paint(performance.now());
 clearTimeout(wheelTimer);wheelTimer=setTimeout(()=>moveTo(position),130);
},{passive:false});
let busy=false;
async function pick(i){
 if(busy)return;
 if(i!==mod(Math.round(position))){moveTo(position+dist(i));return}
 busy=true;clearTimeout(wheelTimer);cancelAnimationFrame(raf);
 position=goal=i;paint(performance.now(),true);
 const target=$('#explore');
 window.dispatchEvent(new CustomEvent('activity-chosen',{detail:categories[i].key}));
 try{
  if(!reduce.matches)await window.throwPoster(cards[i],reel,target);
 }finally{
  busy=false;reel.classList.remove('tossing');
  target.focus({preventScroll:true});target.scrollIntoView({block:'start',behavior:'instant'});
 }
}
})();
