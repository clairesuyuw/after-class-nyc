(()=>{
'use strict';
const $=s=>document.querySelector(s);const deals=window.DEALS, original=deals.slice(), discoveries=new Map();
const findOffer=id=>discoveries.get(id)||deals.find(d=>d.id===id);let saved=[];let type='All deals';let savedMode=false;let lastFocus=null;let activeId=null;
try{saved=JSON.parse(localStorage.getItem('afterclass:saved')||'[]').filter(id=>deals.some(d=>d.id===id)||/^tip-[a-f0-9-]{36}$/.test(id));const palette=localStorage.getItem('afterclass:palette');if(['blue','yellow'].includes(palette))document.body.classList.add('palette-'+palette);}catch{saved=[];}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const reviewedDate=d=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date((d.lastVerified||'2026-12-10')+'T12:00:00Z'));
const sourceBadge=d=>d.discovery?'Community · reviewed':d.sourceType==='Third-party listing'?'5PM.NYC · needs confirmation':d.sourceType==='University listing'?'University source checked':'Official source checked';
const sourceLabel=d=>d.sourceLabel||new URL(d.source).hostname.replace(/^www\./,'')+' · official policy';
const places=window.NYC_PLACES;
function nearbyState(){const campus=places.campuses.find(c=>c.id===$('#nearCampus').value),area=places.areas.find(a=>a.id===$('#nearArea').value);return {anchor:campus?{...campus,kind:'campus'}:area?{...area,kind:'area'}:null,radius:Number($('#radius').value),borough:$('#borough').value};}
function offerLocations(d,state=nearbyState()){return window.NYCGeo.nearby(places.locations,d.id,state);}
function offerDistance(d,state){const ls=offerLocations(d,state);return ls.length?ls[0].distance??Infinity:Infinity;}
function locationButton(d,state){const l=offerLocations(d,state)[0];return l?`<button class="map-card-button" data-map-location="${l.id}">View on map</button>`:'';}
for(const c of places.campuses){const o=document.createElement('option');o.value=c.id;o.textContent=c.name;$('#nearCampus').append(o);}for(const a of places.areas){const o=document.createElement('option');o.value=a.id;o.textContent=a.name;$('#nearArea').append(o);}
function art(d,clickable=false,state){
 const photo=window.MERCHANT_PHOTOS[d.id];
 const dist=state?.anchor?offerDistance(d,state):Infinity;
 const location=[d.area,Number.isFinite(dist)?dist.toFixed(1)+' mi':'',d.channel].filter(Boolean).join(' · ');
 const overlay=clickable?`<span class="merchant-hover">
  <span class="hover-category">${esc(d.category)} · ${esc(d.type)}</span>
  <strong>${esc(d.benefit)}</strong>
  <span>${esc(d.summary)}</span>
  <small>${esc(d.scopeLabel||d.ages||'Check eligibility')}<br>${esc(d.schedule)}${activeHappy(d)?' · Happening now':''}</small>
  <small class="hover-location">${esc(location)}<br>${sourceBadge(d)}</small>
 </span>`:'';
 return `<div class="card-art photo-art" ${clickable?`data-preview="${d.id}" role="button" tabindex="0" aria-label="${esc(d.name)} · ${esc(d.benefit)} · ${esc(d.summary)}" aria-expanded="false"`:''}>
  <img src="${esc(photo.src)}" alt="${esc(photo.alt)}" loading="lazy" decoding="async">${overlay}
  <span class="photo-missing">${esc(d.name)} · photo unavailable</span></div>`;
}
function photoCredit(d){const p=window.MERCHANT_PHOTOS?.[d.id];return p?`<p class="photo-credit">${esc(p.credit)} · <a href="${esc(p.source)}" target="_blank" rel="noopener noreferrer">Photo source</a><br>${esc(p.scope)}</p>`:'';}
document.addEventListener('error',e=>{if(e.target.matches?.('.photo-art img'))e.target.closest('.photo-art').classList.add('image-failed');},true);

function saveButton(d){return `<button class="save-button" data-save="${d.id}" aria-label="${saved.includes(d.id)?'Unsave':'Save'} ${esc(d.name)}" aria-pressed="${saved.includes(d.id)}">${saved.includes(d.id)?'♥':'♡'}</button>`;}
function nycParts(){return Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(new Date()).map(x=>[x.type,x.value]));}
function activeHappy(d){if(d.sourceType==='Third-party listing')return false;if(d.sessions){const p=nycParts();const day=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(p.weekday),h=Number(p.hour)+Number(p.minute)/60;return d.sessions.some(s=>s.days.includes(day)&&h>=s.start&&h<s.end);}if(!d.hours)return false;const p=nycParts();const day=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(p.weekday);const hour=Number(p.hour)+Number(p.minute)/60;return d.days.includes(day)&&hour>=d.hours[0]&&hour<d.hours[1];}
window.matchesActivity=(d,key)=>{
  if(d.category===key)return true;
  if(d.category!=='Food & drink')return false;
  if(key==='Drinks')return d.type==='Happy hour' && d.id!=='mermaid';
  if(key==='Food')return d.type!=='Happy hour'||['mermaid','sipsteria','nobodytoldme','citycoffee','calaveras','amityhall'].includes(d.id);
  return false;
};
function render(){
const state=nearbyState();
const q=$('#search').value.trim().toLowerCase(),borough=$('#borough').value,category=$('#category').value,school=$('#school').value,student=$('#onlyStudent').checked;
let filtered=deals.filter(d=>{
if(type==='Student perks'&&!d.student)return false;if(type==='Free things'&&!d.free)return false;if(type==='Happy hour'&&d.type!=='Happy hour')return false;
if(q&&!`${d.name} ${d.area} ${d.borough} ${d.benefit} ${d.summary} ${d.category} ${d.location} ${places.locations.filter(l=>l.offerId===d.id).map(l=>l.name+' '+l.address+' '+l.neighborhood).join(' ')}`.toLowerCase().includes(q))return false;
if(borough){const ls=places.locations.filter(l=>l.offerId===d.id);if(borough==='Online only'){if(d.channel!=='Online only')return false;}else if(borough==='Multiple locations'){if(d.area!=='Multiple locations')return false;}else if(ls.length?!ls.some(l=>l.borough===borough):d.borough!==borough)return false;}
if(state.anchor&&!offerLocations(d,state).length)return false;if(category && d.category!==category && !window.matchesActivity(d,category))return false;
if(school&&d.school.length&&!d.school.includes(school)&&!(school==='BMCC'&&d.school.includes('CUNY')))return false;if(student&&!d.student)return false;return true;
});
$('#nearestSort').disabled=!state.anchor;if(!state.anchor&&$('#sort').value==='nearest')$('#sort').value='featured';
if($('#sort').value==='nearest')filtered.sort((a,b)=>offerDistance(a,state)-offerDistance(b,state));else if($('#sort').value==='az')filtered.sort((a,b)=>a.name.localeCompare(b.name));else if($('#sort').value==='free')filtered.sort((a,b)=>Number(b.free)-Number(a.free)||a.featured-b.featured);else filtered.sort((a,b)=>a.featured-b.featured);
$('#grid').innerHTML=filtered.map(d=>`<article class="deal-card" data-deal="${d.id}">${art(d,true,state)}${saveButton(d)}
 <div class="card-body"><h3>${esc(d.name)}</h3><div class="card-link-group">${locationButton(d,state)}<button class="details-button" data-open="${d.id}">View details</button></div></div></article>`).join('');
window.DealUI.setOffers(filtered);
window.DealUI.setDistance();
$('#allDealsCount').textContent=deals.length;$('#directoryTotal').textContent=deals.length;
$('#resultsCount').textContent=`${filtered.length} ${filtered.length===1?'offer':'offers'} ${type==='All deals'?'to explore':type==='Happy hour'?'for happy hour':type==='Free things'?'with free admission':'for students'}`;
$('#clearNearby').hidden=!state.anchor;
$('#nearbyExplanation').textContent=state.anchor?`Within ${state.radius} ${state.radius===1?'mile':'miles'} of ${state.anchor.name}. Distances are straight-line estimates, not walking routes. Nearby location does not change offer eligibility.`:'Distances use approximate reference points, not walking routes. Use “My school” above to filter offer eligibility separately.';
$('#empty p').textContent=state.anchor?'No checked branches match this distance and these filters. Try a wider radius or clear the nearby search. Online-only and unmapped offers are excluded from nearby results.':'Try another neighborhood or remove a filter. Our directory is growing, so some boroughs have no listings yet.';
window.AfterClassMap.update(filtered,state);
$('#empty').hidden=filtered.length>0;$('#reset').hidden=!(q||borough||category||school||student||type!=='All deals'||state.anchor);updateCount();
}
function updateCount(){$('#savedCount').textContent=saved.length;}
function toast(msg){$('#toast').textContent=msg;$('#toast').classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').classList.remove('show'),2200);}
function toggleSaved(id){if(!findOffer(id))return;const existed=saved.includes(id);saved=existed?saved.filter(x=>x!==id):[...saved,id];try{localStorage.setItem('afterclass:saved',JSON.stringify(saved));}catch{toast('Storage unavailable. Saved for this visit only.');}updateCount();
 const heart=document.querySelector('.save-button[data-save="'+id+'"]');
 if(heart){heart.setAttribute('aria-pressed',String(!existed));heart.setAttribute('aria-label',(existed?'Save ':'Unsave ')+findOffer(id).name);heart.textContent=existed?'♡':'♥'}
 window.dispatchEvent(new Event('wallet-change'));if(savedMode)renderSaved();if(activeId===id){const b=$('#detailSave');if(b)b.textContent=existed?'♡ Save this offer':'♥ Saved to your wallet';}toast(existed?'Removed from your wallet':'Saved to your wallet');}
function openDetail(id){const d=findOffer(id);if(d?.discovery){if(!savedMode)lastFocus=document.activeElement;window.showDiscovery(id);return;}if(!d)return;if(!savedMode)lastFocus=document.activeElement;activeId=id;const maps='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(d.name+' '+(d.area==='Multiple locations'?'New York City':d.location));
$('#detailContent').innerHTML=`${art(d)}<div class="detail-inner">${photoCredit(d)}<span class="type-label">${esc(d.type)} · ${esc(d.category)}</span><h2 id="detailTitle">${esc(d.name)}</h2><div class="detail-benefit">${esc(d.benefit)}</div><p>${esc(d.label)}</p><dl class="detail-fields"><div><dt>Who qualifies</dt><dd>${esc(d.eligibility)}</dd></div><div><dt>How to redeem</dt><dd>${esc(d.redeem)}</dd></div><div><dt>When & where</dt><dd>${esc(d.schedule)}<br>${esc(d.location)}${d.channel==='Online only'?'':`<br><a href="${maps}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;text-underline-offset:3px">Find locations on Google Maps</a>`}</dd></div>${places.locations.some(l=>l.offerId===d.id)?`<div><dt>Mapped branches</dt><dd class="detail-branches">${places.locations.filter(l=>l.offerId===d.id).map(l=>`<div><strong>${esc(l.name)}</strong><br>${esc(l.address)}<br><a href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(l.address)}" target="_blank" rel="noopener noreferrer">Directions</a> · <a href="${esc(l.source)}" target="_blank" rel="noopener noreferrer">Address source</a></div>`).join('')}</dd></div>`:''}<div><dt>The fine print</dt><dd>${esc(d.terms)}</dd></div>${d.validity?`<div><dt>Validity & availability</dt><dd>${esc(d.validity)}</dd></div>`:''}<div class="source-detail"><dt>Source & review date</dt><dd><a href="${esc(d.source)}" target="_blank" rel="noopener noreferrer">${esc(sourceLabel(d))}</a><br>${esc(new URL(d.source).hostname)}${d.sourceType==='Third-party listing'?'<br><strong>Third-party lead. Merchant confirmation pending.</strong>':''}<br>Source reviewed ${reviewedDate(d)}${d.sourceType==='University listing'?'<br>University-published partner listing; confirm with the venue before ordering.':''}${(d.secondarySources||[]).map(x=>`<br><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.label)}</a>`).join('')}</dd></div></dl><div class="detail-actions"><a class="primary" href="${d.source}" target="_blank" rel="noopener noreferrer">View source</a><button class="secondary" id="detailSave" data-save="${d.id}">${saved.includes(id)?'♥ Saved to your wallet':'♡ Save this offer'}</button></div><p class="verify-note">SOURCE REVIEWED ${reviewedDate(d).toUpperCase()}<br>Offers may change. Confirm eligibility, pricing and availability with the merchant before redeeming. This directory does not issue discounts or verify student IDs.</p></div>`;
$('#detailDialog').showModal();$('#detailDialog').scrollTop=0;document.body.style.overflow='hidden';}
function renderSaved(){window.DealUI.wallet(saved.slice().reverse().map(findOffer).filter(Boolean));}
window.noteDirectory={
 isSaved:id=>saved.includes(id),
 update(rows){
  discoveries.clear();
  for(const x of rows){
   const id='tip-'+x.id;
   const d={id,discovery:true,name:x.merchant,category:x.category,type:x.type,area:x.area||x.borough,borough:x.borough,location:x.address,
    benefit:x.benefit||x.type,summary:(x.description||x.conditions||'').slice(0,96),schedule:x.schedule?.slice(0,42)||'Check with the merchant',scopeLabel:x.conditions?.slice(0,40)||'Check eligibility',
    channel:x.borough==='Online only'?'Online only':'',school:[],student:x.type==='Student perk',free:x.type==='Free things',featured:0};
   discoveries.set(id,d);
   window.MERCHANT_PHOTOS[id]={src:x.image?x.image+'?v='+encodeURIComponent(x.revision):'note-placeholder.svg',alt:'Discovery from '+x.merchant};
  }
  deals.splice(0,deals.length,...rows.filter(x=>x.approved).map(x=>discoveries.get('tip-'+x.id)),...original);
  saved=saved.filter(findOffer);try{localStorage.setItem('afterclass:saved',JSON.stringify(saved))}catch{}
  if(savedMode)renderSaved();
  render();window.dispatchEvent(new Event('directory-updated'));
 }
};
function closeDialog(dialog){dialog.close();}
function reset(category=""){type='All deals';$('#search').value='';for(const id of ['borough','category','school','nearCampus','nearArea'])$('#'+id).value='';$('#onlyStudent').checked=false;$('#radius').value='1';$('#sort').value='featured';$('#category').value=category;updateTabs();render();}
function updateTabs(){document.querySelectorAll('.tab[data-type]').forEach(b=>{const active=b.dataset.type===type;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});}
document.addEventListener('click',e=>{const save=e.target.closest('[data-save]');if(save){toggleSaved(save.dataset.save);return;}const open=e.target.closest('[data-open]');if(open){openDetail(open.dataset.open);return;}const savedOpen=e.target.closest('[data-saved-open]');if(savedOpen){openDetail(savedOpen.dataset.savedOpen);return;}const tab=e.target.closest('[data-type]');if(tab){type=tab.dataset.type;updateTabs();render();return;}const close=e.target.closest('.dialog-close');if(close)closeDialog(close.closest('dialog'));});
document.addEventListener('keydown',e=>{if(e.key==='/'&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)&&!document.querySelector('dialog[open]')){e.preventDefault();$('#search').focus();}const open=e.target.closest('[data-open]');if(open&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openDetail(open.dataset.open);}});
$('#searchForm').addEventListener('submit',e=>{e.preventDefault();render();$('#resultsCount').scrollIntoView({block:'nearest'});});$('#search').addEventListener('input',render);for(const id of ['borough','category','school','onlyStudent','sort'])$('#'+id).addEventListener('change',render);
function selectNearby(changed){if(changed==='nearCampus'&&$('#nearCampus').value)$('#nearArea').value='';if(changed==='nearArea'&&$('#nearArea').value)$('#nearCampus').value='';if(nearbyState().anchor)$('#sort').value='nearest';else if($('#sort').value==='nearest')$('#sort').value='featured';render();}
let sliding;
$('#radius').oninput=()=>{
 window.DealUI.setDistance();
 clearTimeout(sliding);
 if(nearbyState().anchor)sliding=setTimeout(()=>selectNearby('radius'),90);
};
$('#radius').onchange=()=>{clearTimeout(sliding);selectNearby('radius')};
for(const id of ['nearCampus','nearArea'])$('#'+id).addEventListener('change',()=>selectNearby(id));
$('#clearNearby').onclick=()=>{$('#nearCampus').value='';$('#nearArea').value='';if($('#sort').value==='nearest')$('#sort').value='featured';render();};
$('#reset').onclick=()=>reset();$('#emptyReset').onclick=()=>reset();
window.addEventListener('activity-chosen',e=>{reset(e.detail);});$('#savedBtn').onclick=()=>{lastFocus=document.activeElement;savedMode=true;renderSaved();$('#savedDialog').showModal();document.body.style.overflow='hidden';};
for(const dialog of document.querySelectorAll('dialog')){dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});dialog.addEventListener('close',()=>{if(dialog.id==='savedDialog')savedMode=false;if(dialog.id==='detailDialog')activeId=null;if(!document.querySelector('dialog[open]')){document.body.style.overflow='';if(dialog.id!=='studentDialog'&&lastFocus&&lastFocus.isConnected)lastFocus.focus();}});}
$('#rackReset').onclick=()=>reset();
function themeLabel(){const p=document.body.classList.contains('palette-blue')?'sky blue':document.body.classList.contains('palette-yellow')?'sunny yellow':'white';$('#themeBtn').setAttribute('aria-label','Change page color, currently '+p);}$('#themeBtn').onclick=()=>{let next=document.body.classList.contains('palette-blue')?'yellow':document.body.classList.contains('palette-yellow')?'white':'blue';document.body.classList.remove('palette-blue','palette-yellow');if(next!=='white')document.body.classList.add('palette-'+next);themeLabel();try{localStorage.setItem('afterclass:palette',next);}catch{}};
function clock(){const clockNode=$('#nycTime');if(!clockNode)return;clockNode.textContent=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit'}).format(new Date())+' IN NEW YORK';}clock();setInterval(clock,60000);themeLabel();render();
})();
