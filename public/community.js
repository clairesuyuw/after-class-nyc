(()=>{'use strict';const $=s=>document.querySelector(s),esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));let token='',rows=[],mine=false,editing='',prepared=null,previewURL='',prepareVersion=0,currentImage='';try{token=localStorage.getItem('afterclass:contributionKey')||'';}catch{}if(!/^[a-f0-9]{64}$/.test(token)){token=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');try{localStorage.setItem('afterclass:contributionKey',token);}catch{}}
async function api(path,options={}){const form=options.body instanceof FormData;const r=await fetch('/api/submissions'+path,{...options,headers:{...(!form?{'Content-Type':'application/json'}:{}),'Authorization':'Bearer '+token,...options.headers}});let b;try{b=await r.json();}catch{throw Error('Student discoveries are temporarily unavailable. Please try again.');}if(!r.ok)throw Error(b.error||'Unable to save. Please try again.');return b;}
function preview(src){$('#tipPhotoPreview').hidden=!src;if(src)$('#tipPhotoPreviewImage').src=src;else $('#tipPhotoPreviewImage').removeAttribute('src');}
function resetPhoto(){prepareVersion++;prepared=null;if(previewURL)URL.revokeObjectURL(previewURL);previewURL='';$('#tipPhoto').value='';$('#tipPhoto').required=!currentImage;$('#tipPhotoStatus').textContent='';$('#submitTipBtn').disabled=false;preview(currentImage);$('#clearTipPhoto').hidden=!!currentImage;}
async function processPhoto(file){const version=++prepareVersion;prepared=null;if(!file){resetPhoto();return;}$('#submitTipBtn').disabled=true;$('#tipPhotoStatus').textContent='Preparing your photo…';try{if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)throw Error('Choose a JPG, PNG or WebP photo under 10 MB.');const image=await createImageBitmap(file);if(image.width*image.height>40000000){image.close();throw Error('Choose a photo under 40 megapixels.');}const scale=Math.min(1,1600/Math.max(image.width,image.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);image.close();const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.82));if(!blob||blob.size>3*1024*1024)throw Error('The photo is too large. Try a smaller image.');if(version!==prepareVersion)return;prepared=new File([blob],'discovery.jpg',{type:'image/jpeg'});if(previewURL)URL.revokeObjectURL(previewURL);previewURL=URL.createObjectURL(blob);preview(previewURL);$('#clearTipPhoto').hidden=false;$('#tipPhotoStatus').textContent='Photo ready. It will be shared publicly when you publish.';}catch(e){if(version!==prepareVersion)return;$('#tipPhoto').value='';preview(currentImage);$('#tipPhotoStatus').textContent=e.message;}finally{if(version===prepareVersion)$('#submitTipBtn').disabled=false;}}
$('#tipPhoto').onchange=()=>processPhoto($('#tipPhoto').files[0]);$('#clearTipPhoto').onclick=resetPhoto;
function open(row){const f=$('#submissionForm');f.reset();f.elements.mapUrl.value='';f.elements.id.value='';editing=row?.id||'';currentImage=row?.image||'';for(const el of f.elements)if(el.name&&el.type!=='file'&&row&&typeof row[el.name]==='string')el.value=row[el.name];if(row&&!row.description)f.elements.description.value=row.conditions||row.benefit||'';resetPhoto();resetMaps();$('#submitTitle').textContent=row?'Update your discovery.':'Share a student discovery.';$('#submitTipBtn').textContent=row?'Preview changes':'Preview note';$('#submissionStatus').textContent='';composeMode();$('#submitDialog').showModal();$('#submitDialog').scrollTop=0;document.body.style.overflow='hidden';}

const wheel=$('#wheel'),toggle=$('#wheelToggle'),items=$('#wheelItems');
let closeTimer;
function menu(on){
 clearTimeout(closeTimer);
 toggle.setAttribute('aria-expanded',String(on));
 wheel.classList.toggle('spread',on);items.inert=!on;
}
toggle.onpointerenter=e=>{if(e.pointerType==='mouse')menu(true)};
wheel.onpointerenter=()=>clearTimeout(closeTimer);
wheel.onpointerleave=e=>{if(e.pointerType==='mouse')closeTimer=setTimeout(()=>menu(false),180)};
toggle.onclick=e=>menu(e.pointerType==='mouse'||!wheel.classList.contains('spread'));
document.addEventListener('pointerdown',e=>{if(!wheel.contains(e.target))menu(false)});
wheel.onfocusout=e=>{if(!wheel.contains(e.relatedTarget))menu(false)};
wheel.onkeydown=e=>{if(e.key==='Escape'){toggle.focus();menu(false)}};
items.onclick=e=>{
 const b=e.target.closest('[data-wheel]');if(!b)return;
 const target=$('#'+b.dataset.wheel);toggle.focus({preventScroll:true});menu(false);
 if(target.tagName==='BUTTON')target.click();
 else{if(target.id==='explore')$('#reset').click();target.scrollIntoView({block:'start',behavior:reduce.matches?'instant':'smooth'})}
};

const reduce=matchMedia('(prefers-reduced-motion: reduce)'),strip=$('#communityList'),status=$('#communityStatus'),form=$('#submissionForm'),dialog=$('#submitDialog');
const directory=window.noteDirectory;
let samples=[],threshold=5,loadVersion=0,busy=false,selected='',raf=0,still=false;
const ownerId=x=>x.guide?x.id:'tip-'+x.id;
const image=x=>x.image||'note-placeholder.svg';
const pendingLikes=new Set();
const likeIcon='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 10h4v11H3zM7 10l5-8c3 0 3 2 2 7h6q2 0 1 4l-2 7q0 1-2 1H7Z"/></svg>';
function actions(x){
 const id=ownerId(x),saved=directory.isSaved(id);
 return `<button class="note-save" data-save="${id}" aria-label="${saved?'Unsave':'Save'} ${esc(x.merchant)}" aria-pressed="${saved}">${saved?'♥':'♡'}</button>
 <button class="note-like" data-like="${x.id}" aria-label="Like ${esc(x.merchant)}" aria-pressed="${x.liked}">${likeIcon}<span>Like · ${x.likes}</span></button>`;
}
function note(x,i){
 const label=x.guide?'Guide pick':x.approved?'Reviewed':x.likes>=threshold&&x.status!=='Reviewed · not listed'?'In review':'Student note';
 return `<article class="paper shade-${i%5}" data-note="${x.id}">
 <button class="paper-open" data-open="${ownerId(x)}" aria-label="Open ${esc(x.merchant)}">
 <span class="note-head"><b>${label}</b><span>${esc(x.category)}</span></span>
 <img src="${esc(image(x))}" loading="lazy" draggable="false" alt="">
 <span class="paper-name">${esc(x.merchant)}</span>
 <span class="paper-copy">${esc(x.benefit||x.description||x.conditions)}</span>
 <span class="paper-place">${esc(x.area||x.address)} · ${esc(x.borough)}</span></button>
 <div class="note-actions">${actions(x)}${x.own?`<button class="edit-tip" data-edit-tip="${x.id}">Edit</button><button class="edit-tip" data-delete-tip="${x.id}">Delete</button>`:''}</div></article>`;
}
function syncHearts(){
 document.querySelectorAll('.note-save').forEach(b=>{
  const saved=directory.isSaved(b.dataset.save);b.textContent=saved?'♥':'♡';
  b.setAttribute('aria-pressed',String(saved));b.setAttribute('aria-label',b.getAttribute('aria-label').replace(/^(Unsave|Save) /,saved?'Unsave ':'Save '));
 });
}
window.addEventListener('wallet-change',syncHearts);
// The untransformed slots keep scroll measurements independent of the moving notes.
const showNotes=$('#showNotes');
function reveal(){
 raf=0;
 const slots=[...strip.children],vh=innerHeight;
 const bounds=strip.getBoundingClientRect();
 if(bounds.top>vh||bounds.bottom<0)return;
 const boxes=slots.map(el=>el.getBoundingClientRect());
 const bottom=scrollY+vh>=document.documentElement.scrollHeight-2;
 slots.forEach((el,i)=>{
  const b=boxes[i];if(b.bottom<0||b.top>vh+100)return;
  const offset=(b.left+b.width/2-bounds.left)/bounds.width-.5;
  const lag=(i%3)*.045;
  const p=still||reduce.matches||bottom||el.contains(document.activeElement)?1:Math.max(0,Math.min(1,((vh-b.top)/Math.min(435,vh*.56)-lag)*1.12));
  const t=1-p,s=t*t*(3-2*t);
  el.style.setProperty('--dx',(-offset*bounds.width*.78*s)+'px');
  el.style.setProperty('--dy',(s*Math.min(130,b.height*.33))+'px');
  el.style.setProperty('--angle',(-offset*62*s+(i%2?8:-8)*s)+'deg');
  el.style.setProperty('--flip',(s*47)+'deg');
  el.style.setProperty('--growth',1-.82*s+.04*Math.sin(p*Math.PI*2)*-1);
  el.style.setProperty('--opacity',Math.min(1,p*3.5));
  el.style.pointerEvents=p<.2?'none':'';
 });
}
function schedule(){if(!raf&&!strip.hidden)raf=requestAnimationFrame(reveal)}
addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);
new ResizeObserver(schedule).observe(strip);
strip.addEventListener('focusin',schedule);strip.addEventListener('focusout',schedule);
reduce.addEventListener('change',()=>{showNotes.hidden=reduce.matches||strip.hidden;schedule()});
showNotes.onclick=()=>{
 still=!still;showNotes.setAttribute('aria-pressed',String(still));
 showNotes.textContent=still?'Reveal on scroll':'Show all at once';schedule();
};
function draw(){
 const q=$('#tipSearch').value.trim().toLowerCase(),borough=$('#tipBorough').value,category=$('#tipCategory').value;
 const source=mine?rows.filter(x=>x.own):[...rows,...samples.slice(0,Math.max(0,6-rows.length))];
 const list=source.filter(x=>(!borough||x.borough===borough)&&(!category||x.category===category)&&(!q||[x.merchant,x.area,x.address,x.benefit,x.description,x.conditions].join(' ').toLowerCase().includes(q)));
 const preview=!mine&&!rows.length, studentCount=list.filter(x=>!x.guide).length;
 status.textContent=list.length?(preview?'Guide picks · Be the first to share a student note.':studentCount+(studentCount===1?' student discovery':' student discoveries')+(list.length>studentCount?' · Plus guide picks':' · Select a note for details.')):mine?'No matching posts from this browser.':'No matching notes. Try another filter.';
 showNotes.hidden=reduce.matches||!list.length;
 strip.hidden=!list.length;
 if(!list.length){strip.replaceChildren();return}
 strip.innerHTML=list.map((x,i)=>'<div class="note-slot"><div class="unfold">'+note(x,i)+'</div></div>').join('');
 reveal();
}
async function load(){
 const seq=++loadVersion;
 status.textContent='Loading notes…';$('#refreshTipsBtn').disabled=true;
 try{
  const data=await api('');
  if(seq!==loadVersion)return;
  rows=data.submissions;threshold=data.threshold;
  samples=data.picks.map(p=>{const d=window.DEALS.find(a=>a.id===p.id);return {...p,merchant:d.name,guide:true,image:window.MERCHANT_PHOTOS[d.id].src,description:d.summary,address:d.location,category:d.category,area:d.area,borough:d.borough,benefit:d.benefit}});
  directory.update(rows);draw();
 }catch(e){status.textContent=e.message}finally{if(seq===loadVersion)$('#refreshTipsBtn').disabled=false}
}
function tab(own){
 mine=own;
 for(const b of [$('#allTipsBtn'),$('#myTipsBtn')]){
  const active=mine===(b.id==='myTipsBtn');b.setAttribute('aria-pressed',String(active));b.classList.toggle('active',active)
 }
 draw();
}
$('#allTipsBtn').onclick=()=>tab(false);$('#myTipsBtn').onclick=()=>tab(true);$('#refreshTipsBtn').onclick=load;
$('#tipSearch').oninput=$('#tipBorough').onchange=$('#tipCategory').onchange=draw;
$('#shareDealBtn').onclick=()=>open();
window.showDiscovery=id=>{
 const x=rows.find(r=>ownerId(r)===id);if(!x)return;
 selected=x.id;
 const src=x.reviewSource||x.source;
 $('#detailContent').innerHTML=`<img class="note-detail-photo" src="${esc(image(x))}" alt=""><div class="detail-inner note-info">
 <span class="eyebrow">${esc(x.status)} · ${esc(x.category)}</span><h2 id="detailTitle">${esc(x.merchant)}</h2>
 <h3>${esc(x.benefit||x.type)}</h3><p>${esc(x.description)}</p>
 <p>${esc(x.conditions)}<br>${esc(x.schedule)}</p><p>${esc(x.address)} · ${esc(x.borough)}</p>
 ${x.borough!=='Online only'?`<a href="${esc(x.mapUrl||'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(x.merchant+' '+x.address))}" target="_blank" rel="noopener noreferrer">View location on Google Maps</a>`:''}
 ${src&&/^https:\/\//i.test(src)?`<p><a href="${esc(src)}" target="_blank" rel="noopener noreferrer">${x.approved?'Reviewed source':'Contributor’s source'}</a>${x.approved?' · '+esc(x.reviewDate.slice(0,10)):''}</p>`:''}
 <div class="note-actions">${actions(x)}${x.own?`<button class="edit-tip" data-edit-tip="${x.id}">Edit</button><button class="edit-tip" data-delete-tip="${x.id}">Delete</button>`:''}</div>
 <p role="status" id="tipMessage"></p><p class="saved-note">Shared ${esc(x.created.slice(0,10))} · Confirm with the merchant before visiting.</p></div>`;
 const d=$('#detailDialog');d.showModal();d.scrollTop=0;document.body.style.overflow='hidden';
};
function feedback(msg){($('#detailDialog').open&&$('#tipMessage')||status).textContent=msg}
async function like(id){
 const x=[...rows,...samples].find(r=>r.id===id);if(!x||pendingLikes.has(id))return;
 pendingLikes.add(id);
 try{
  const result=await api('/'+id+'/like',{method:x.liked?'DELETE':'PUT'});
  Object.assign(x,result);
  document.querySelectorAll('[data-like="'+id+'"]').forEach(b=>{
   b.setAttribute('aria-pressed',String(x.liked));b.querySelector('span').textContent='Like · '+x.likes;
   if(!x.guide&&!x.approved&&x.status!=='Reviewed · not listed'){
    const label=b.closest('article')?.querySelector('.note-head b');if(label)label.textContent=x.likes>=threshold?'In review':'Student note';
   }
  });
  if(!x.approved&&!x.guide&&x.status!=='Reviewed · not listed'){
   x.status=x.likes>=threshold?'Ready for review':'Not verified';
   if($('#detailDialog').open&&selected===id)$('#detailContent .eyebrow').textContent=x.status+' · '+x.category;
   if(x.likes===threshold&&x.liked)feedback('This discovery is ready for review.');
  }
 }catch(e){feedback(e.message)}finally{pendingLikes.delete(id)}
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-like],[data-edit-tip],[data-delete-tip]');if(!b)return;
 if(b.dataset.like){like(b.dataset.like);return}
 if(b.dataset.editTip){if($('#detailDialog').open)$('#detailDialog').close();open(rows.find(r=>r.id===b.dataset.editTip));return}
 const id=b.dataset.deleteTip;
 if(!b.dataset.confirm){
  b.dataset.confirm='1';b.textContent='Confirm?';
  setTimeout(()=>{delete b.dataset.confirm;b.textContent='Delete'},5000);return
 }
 b.disabled=true;
 try{await api('/'+id,{method:'DELETE'});if($('#detailDialog').open)$('#detailDialog').close();await load();status.textContent='Discovery deleted. '+status.textContent}catch(e){feedback(e.message);b.disabled=false}
});


const stage=$('#postStage'),draft=$('#draftNote'),target=$('#dropRail');
let drag=null;
function composeMode(){
 stage.hidden=true;$('#compose').hidden=false;dialog.classList.remove('staging');
 dialog.setAttribute('aria-labelledby','submitTitle');
}
function review(){
 const x=Object.fromEntries(new FormData(form));
 const source=[...rows,...samples];
 const thumbs=source.slice(0,6).map(x=>`<span class="mini-note"><img alt="" src="${esc(image(x))}" draggable="false"><b>${esc(x.merchant)}</b></span>`).join('');
 $('#dropPreview').innerHTML=(thumbs||'<span>AFTER CLASS NYC</span>').repeat(4);
 draft.innerHTML=`<img draggable="false" src="${esc(previewURL||currentImage)}" alt=""><div><small>${esc(x.category)} · ${esc(x.borough)}</small><b>${esc(x.merchant)}</b><strong>${esc(x.benefit)}</strong><span>${esc(x.description)}</span><small>${esc(x.address)}</small></div>`;
 $('#compose').hidden=true;stage.hidden=false;dialog.classList.add('staging');dialog.scrollTop=0;dialog.setAttribute('aria-labelledby','postTitle');
 $('#postStatus').textContent=editing?'Publishing changes resets likes and review status.':'';
 $('#postHint').textContent=editing?'Drag up to publish your changes publicly.':'Drag your note up to the strip to publish it publicly.';
 $('#postNow').textContent=editing?'Update without dragging':'Publish without dragging';
 $('#backToForm').focus({preventScroll:true});
}
form.onsubmit=e=>{
 e.preventDefault();if(busy)return;
 if(!prepared&&!currentImage){$('#submissionStatus').textContent='Please add a discovery photo.';return}
 for(const name of ['merchant','address','description'])if(!form.elements[name].value.trim()){$('#submissionStatus').textContent='Please complete '+name+'.';form.elements[name].focus();return}
 if(form.elements.source.value&&!/^https:\/\//i.test(form.elements.source.value)){$('#submissionStatus').textContent='Use a public HTTPS source.';return}
 review();
};
$('#backToForm').onclick=()=>{composeMode();$('#submitTipBtn').focus()};
async function publish(){
 if(busy||stage.hidden||!dialog.open||!$('#publishConsent').checked)return;
 busy=true;const body=new FormData(form);
 body.delete('image');if(prepared)body.set('image',prepared);
 const controls=dialog.querySelectorAll('button');controls.forEach(b=>b.disabled=true);
 $('#postStatus').textContent='Publishing your note…';stage.classList.add('sending');
 try{
  const result=await api(editing?'/'+editing:'',{method:editing?'PUT':'POST',body});
  dialog.close();form.reset();$('#tipSearch').value=$('#tipBorough').value=$('#tipCategory').value='';
  tab(false);await load();
  const fresh=rows.find(x=>x.id===result.id);
  if(fresh){
   status.textContent='Published · Your note is in Student discoveries.';
   const paper=strip.querySelector('[data-note="'+fresh.id+'"]');
   if(paper)paper.closest('.note-slot').scrollIntoView({block:'center',behavior:reduce.matches?'instant':'smooth'});
  }
 }catch(e){$('#postStatus').textContent=e.message}finally{busy=false;stage.classList.remove('sending');controls.forEach(b=>b.disabled=false)}
}
$('#postNow').onclick=publish;
draft.onpointerdown=e=>{
 if(!e.isPrimary||busy||e.button!==0)return;
 drag={id:e.pointerId,x:e.clientX,y:e.clientY};draft.setPointerCapture(e.pointerId);
 stage.classList.add('moving');
};
function inside(e){
 const r=target.getBoundingClientRect(),b=draft.getBoundingClientRect();
 const y=(b.top+b.bottom)/2,x=(b.left+b.right)/2;
 return (e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom)||(x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom);
}
draft.onpointermove=e=>{
 if(drag?.id!==e.pointerId)return;
 draft.style.transform='translate('+(e.clientX-drag.x)+'px,'+(e.clientY-drag.y)+'px) rotate(3deg) scale(.86)';
 target.classList.toggle('over',inside(e));
};
function release(e){
 if(!drag||e&&e.pointerId!==drag.id)return;
 const ok=e?.type==='pointerup'&&inside(e)&&drag.y-e.clientY>18;
 drag=null;stage.classList.remove('moving');target.classList.remove('over');draft.style.transform='';
 if(ok)publish();
}
draft.onpointerup=draft.onpointercancel=draft.onlostpointercapture=release;
dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
dialog.addEventListener('click',e=>{if(busy)e.stopImmediatePropagation()},true);
dialog.addEventListener('close',()=>{release();prepareVersion++;if(previewURL)URL.revokeObjectURL(previewURL);previewURL='';prepared=null;draft.replaceChildren()});
load();
})();
