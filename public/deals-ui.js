(()=>{
'use strict';
const $=s=>document.querySelector(s), reduced=matchMedia('(prefers-reduced-motion: reduce)');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const photo=d=>esc(window.MERCHANT_PHOTOS[d.id].src);
const radius=$('#radius'),ruler=$('.ruler');
const ticks=Array.from({length:46},()=>$('#ticks').appendChild(document.createElement('i')));
function setDistance(){
 const value=+radius.value, at=Math.round(value*10)-5;
 ruler.style.setProperty('--ratio',at/45);
 $('#miles').textContent=value.toFixed(1)+' mi';
 radius.setAttribute('aria-valuetext',value+(value===1?' mile':' miles'));
 ticks.forEach((tick,i)=>{
  const t=Math.max(0,1-Math.abs(at-i)/9);
  tick.style.height=((i%5?8:14)+t*t*23)+'px';
  tick.style.background='rgba(0,0,0,'+(.18+t*.36)+')';
 });
}
let lastTouch;
const grid=$('#grid');
grid.addEventListener('pointerdown',e=>lastTouch=e.pointerType!=='mouse');
function preview(el){
 const open=el?.getAttribute('aria-expanded')==='false';
 grid.querySelector('[aria-expanded="true"]')?.setAttribute('aria-expanded','false');
 if(open)el.setAttribute('aria-expanded','true');
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-preview]');
 if(!el)preview(null);
 else if(lastTouch||matchMedia('(hover:none)').matches)preview(el);
 else el.closest('article').querySelector('.details-button').click();
});
grid.addEventListener('keydown',e=>{
 const el=e.target.closest('[data-preview]');
 if(e.key==='Escape'){preview(null);if(el)el.blur()}
 if(el&&['Enter',' '].includes(e.key)){e.preventDefault();el.closest('article').querySelector('.details-button').click()}
});

// Place the hooks along a projected oval. The rear half recedes behind the rail.
const rail=$('#rail'),hang=$('#hangers'),draw=$('#drawDeal'),details=$('#rackOpen');
let offers=[],cards=[],angle=0,anim=0,drag=null,signature=null,lastWinner='',front=0;
const colors=['#bcd4ff','#ffde8a','#fac4cf','#cbf0d1','#ffd1ab','#c7d0ff','#e9f593'];
const wire=`<svg viewBox="0 0 200 107" class="wire" aria-hidden="true">
 <defs><linearGradient id="steel-SLOT" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#343437"/><stop offset=".25" stop-color="#ddd"/><stop offset=".5" stop-color="#777"/><stop offset=".74" stop-color="#f8f8f8"/><stop offset="1" stop-color="#555"/></linearGradient></defs>
 <rect x="87" y="0" width="26" height="13" rx="2" fill="#19191b"/>
 <path d="M100 13v5M86 30a14 14 0 1 1 14 14v12L5 103H195L100 56" stroke="#25252a" stroke-width="4" stroke-linejoin="round" fill="none"/>
 <path d="M86 30a14 14 0 1 1 14 14v12L5 103H195L100 56" stroke="url(#steel-SLOT)" stroke-width="2.6" fill="none"/>
 </svg>`;
const mod=(x,n)=>(x%n+n)%n;
function ticket(d,i){
 return `<button type="button" class="hanger" aria-label="${esc(d.name)}, ${esc(d.benefit)}" tabindex="-1" style="--stock:${colors[i%colors.length]}">
 <span class="swing">${wire.replaceAll('SLOT',i)}<span class="ticket">
 <span class="stub"><b>AFTER CLASS</b><b>NYC</b></span>
 <span class="rack-name">${esc(d.name)}</span>
 <img alt="" draggable="false" src="${photo(d)}" loading="lazy">
 <strong>${esc(d.benefit)}</strong>
 <span class="perforation"><i></i>${esc(d.type)}</span>
 </span></span></button>`;
}
function paint(speed=0){
 const n=cards.length;
 cards.forEach((b,i)=>{
  // Each physical hook receives the next pass while crossing the back of the rack.
  const index=mod(i+n*Math.floor((angle-i+n/2)/n),offers.length);
  if(b.dealIndex!==index){
   if(b.dealIndex!==undefined||index!==i){
    b.outerHTML=ticket(offers[index],i);
    cards[i]=b=hang.children[i];
   }
   b.dealIndex=index;
  }
  const t=(i-angle)*Math.PI*2/n,depth=(1+Math.cos(t))/2;
  const scale=.56+.44*depth;
  const yaw=Math.sin(t)*69;
  b.style.left=(50+Math.sin(t)*46)+'%';
  b.style.top=(2+depth*24)+'%';
  b.style.zIndex=String(Math.round(depth*100)+1);
  b.style.transform='translateX(-50%) scale('+scale+') perspective(640px) rotateY('+yaw+'deg)';
  b.style.setProperty('--sway',Math.max(-13,Math.min(13,speed*(.4+depth)))+'deg');
  b.style.filter='brightness('+(.82+.18*depth)+')';
 });
}
function announce(picked=false){
 if(!cards.length)return;
 front=mod(Math.round(angle),cards.length);
 const d=offers[mod(Math.round(angle),offers.length)];
 details.dataset.open=d.id;
 cards.forEach((b,i)=>{b.tabIndex=i===front?0:-1;b.setAttribute('aria-current',String(i===front))});
 $('#rackStatus').textContent=(picked?'Your pick · ':'')+d.name+' · '+d.benefit;
}
function spin(to,random=false){
 cancelAnimationFrame(anim);drag=null;
 const start=angle, duration=reduced.matches?0:random?1650:450;
 if(random){
  const rect=$('#rack').getBoundingClientRect();
  if(rect.top< -30||rect.bottom>innerHeight+30)rail.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'center'});
 }
 const t0=performance.now();
 draw.disabled=details.disabled=true;rail.classList.add('turning');
 function step(t){
  const p=duration?Math.min(1,Math.max(0,(t-t0)/duration)):1;
  const k=random?1-(1-p)**4*(1+4*p):1-(1-p)**3;
  const prev=angle;angle=start+(to-start)*k;
  paint((angle-prev)*32);
  if(p<1){anim=requestAnimationFrame(step);return}
  angle=to;paint();announce(random);
  draw.disabled=details.disabled=false;rail.classList.remove('turning');
  if(random){
   draw.textContent='Pick again';
   const b=cards[front].querySelector('.swing');
   if(!reduced.matches)b.animate([{transform:'rotate(-6deg)'},{transform:'rotate(4deg) scale(1.05)'},{transform:'rotate(-2deg)'},{transform:'none'}],{duration:610});
  }
 }
 anim=requestAnimationFrame(step);
}
function setOffers(list){
 const key=list.map(d=>d.id).join('|');
 if(key===signature)return;
 signature=key;offers=list.slice();lastWinner='';angle=front=0;drag=null;
 cancelAnimationFrame(anim);rail.classList.remove('turning');
 const empty=!list.length;
 rail.hidden=draw.hidden=details.hidden=empty;$('#rackReset').hidden=!empty;
 draw.disabled=details.disabled=false;
 $('#rackHelp').textContent=empty?'No deals match your filters.':list.length===1?'One deal matches your filters.':'Drag the rack or draw from '+list.length+' matching deals.';
 draw.textContent='Pick a random deal';draw.hidden=list.length<2;
 hang.innerHTML=offers.slice(0,12).map(ticket).join('');
 cards=[...hang.children];$('#rackStatus').textContent='';
 if(!empty){paint();announce()}
}
draw.onclick=()=>{
 if(offers.length<2||drag)return;
 const current=mod(Math.round(angle),offers.length);
 const pool=offers.filter((d,i)=>i!==current&&(d.id!==lastWinner||offers.length===2));
 const winner=pool[Math.floor(Math.random()*pool.length)];lastWinner=winner.id;
 const forward=mod(offers.indexOf(winner)-current,offers.length);
 const back=forward-offers.length;
 let travel=forward;
 if(offers.length<=12)travel+=Math.ceil(9/offers.length)*offers.length;
 else if(forward<7||(-back>=7&&-back<forward))travel=back;
 spin(Math.round(angle)+travel,true);
};
rail.onpointerdown=e=>{
 if(e.button!==0||!e.isPrimary||draw.disabled||!cards.length)return;
 drag={id:e.pointerId,x:e.clientX,at:angle,index:cards.indexOf(e.target.closest('.hanger'))};
 rail.setPointerCapture(e.pointerId);
};
rail.onpointermove=e=>{
 if(!drag||e.pointerId!==drag.id||cards.length<2)return;
 const prev=angle;angle=drag.at+(drag.x-e.clientX)/Math.min(150,rail.clientWidth*.27);paint((angle-prev)*42);
};
function endDrag(e){
 if(!drag||e.pointerId!==drag.id)return;
 const {index,x}=drag;drag=null;
 if(e.type==='pointerup'&&Math.abs(x-e.clientX)<6&&index>=0){
  if(index===front){angle=Math.round(angle);paint();details.click();return}
  const n=cards.length;spin(Math.round(angle)+mod(index-front+n/2,n)-n/2);
 }else spin(Math.round(angle));
}
rail.onpointerup=rail.onpointercancel=rail.onlostpointercapture=endDrag;
rail.onkeydown=e=>{
 if(draw.disabled||drag)return;
 if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();rail.focus({preventScroll:true});spin(angle+(e.key==='ArrowRight'?1:-1))}
 else if(e.key==='Enter'||e.key===' '){e.preventDefault();details.click()}
};
hang.onclick=e=>{if(e.detail===0&&!draw.disabled)details.click()};


// Passes rise out of a stitched pocket and stay individually selectable.
const walletRoot=$('#savedList');
let page=0;
function wallet(list){
 const size=4,pages=Math.ceil(list.length/size);
 const opening=!$('#savedDialog').open;
 if(opening)page=0;
 walletRoot.classList.toggle('opening',opening);
 page=Math.max(0,Math.min(page,pages-1));
 const slice=list.slice(page*size,(page+1)*size);
 const passes=slice.map((d,i)=>`<div class="pass" style="--i:${i};--blue:${['#193da5','#2452c9','#3165e4','#427afe'][i+size-slice.length]}">
  <button class="pass-open" data-saved-open="${d.id}" aria-label="View details for ${esc(d.name)}">
   <span class="pass-line"><img alt="" src="${photo(d)}"><span>${esc(d.name)}</span></span>
   <span class="pass-value">${esc(d.benefit)}</span>
   <span class="pass-type">${esc(d.type)} · ${esc(d.area)}</span>
  </button>
  <button class="pass-remove" data-save="${d.id}" aria-label="Remove ${esc(d.name)} from wallet">♥</button>
 </div>`).join('');
 walletRoot.innerHTML=`<p class="wallet-guide">${list.length?'Choose a pass to view the deal.':'Tap the heart on a deal to add it here.'}</p>
 <div class="wallet ${list.length?'':'unfilled'}" style="--count:${slice.length}">
  <div class="wallet-back"></div>
  ${passes}
  <div class="pocket"><span>AFTER CLASS <em>NYC</em></span><span>${list.length} ${list.length===1?'pass':'passes'}</span></div>
 </div>
 ${pages>1?`<div class="wallet-pages"><button id="prevPass" ${page===0?'disabled':''}>Previous</button><span>${page+1} / ${pages}</span><button id="nextPass" ${page+1===pages?'disabled':''}>Next</button></div>`:''}
 ${!list.length?'<button class="browse-wallet" type="button">Explore deals</button>':''}`;
 if(pages>1){
  $('#prevPass').onclick=()=>{page--;wallet(list);$('#prevPass:not(:disabled),#nextPass:not(:disabled)').focus()};
  $('#nextPass').onclick=()=>{page++;wallet(list);($('#nextPass:not(:disabled)')||$('#prevPass')).focus()};
 }
 if(!list.length)$('.browse-wallet').onclick=()=>{$('#savedDialog').close();$('#explore').scrollIntoView()};
}
window.DealUI={setOffers,setDistance,wallet};
})();
