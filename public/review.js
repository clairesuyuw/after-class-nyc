'use strict';
const $=s=>document.querySelector(s);
let key='',generation=0;
const statusText=t=>$('#reviewStatus').textContent=t;
async function api(path='',data){
 const r=await fetch('/api/reviews'+path,{method:data?'PUT':'GET',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});
 const body=await r.json();
 if(!r.ok)throw Error(body.error||'Could not load the review queue.');
 return body;
}
function item(x,limit){
 const card=document.createElement('article');
 card.innerHTML='<img alt="Submitted photo"><div><b></b><h2></h2><p></p><a target="_blank" rel="noopener noreferrer">Submitted source</a><label>Verified merchant or school URL <input type="url" placeholder="https://"></label><button class="approve">Approve for All deals</button> <button class="decline">Keep in community</button><p role="status"></p></div>';
 const q=s=>card.querySelector(s);
 if(x.image)q('img').src=x.image;else q('img').remove();
 q('b').textContent=x.likes+' likes · '+x.status;
 q('h2').textContent=x.merchant;
 q('p').textContent=[x.type,x.category,x.benefit,x.description,x.address,x.area,x.borough,x.schedule,x.conditions].filter(Boolean).join('\n');
 if(x.source&&/^https:\/\//i.test(x.source))q('a').href=x.source;else q('a').remove();
 q('input').value=x.reviewSource||x.source||'';
 q('.approve').disabled=x.likes<limit||x.approved||!x.image;
 q('.decline').disabled=x.decision==='decline';
 if(x.approved)q('.decline').textContent='Remove from All deals';
 async function decide(action){
  const message=q('[role=status]');
  message.textContent='Saving…';
  try{await api('/'+x.id,{action,revision:x.revision,source:q('input').value});await refresh()}
  catch(e){message.textContent=e.message}
 }
 q('.approve').onclick=()=>decide('approve');
 q('.decline').onclick=()=>decide('decline');
 return card;
}
async function refresh(){
 const task=++generation;
 try{
  const {submissions,threshold}=await api();
  if(task!==generation)return;
  $('#unlock').hidden=true;$('#deskActions').hidden=false;
  const ready=submissions.filter(x=>!x.decision&&x.likes>=threshold);
  statusText(ready.length+' ready for review · '+submissions.length+' submissions. Check the photo, dates, location and eligibility against a reliable source before approving. Minimum '+threshold+' likes.');
  $('#queue').replaceChildren(...submissions.sort((a,b)=>Number(!!a.decision)-Number(!!b.decision)||b.likes-a.likes).map(x=>item(x,threshold)));
 }catch(e){if(task===generation)statusText(e.message)}
}
$('#unlock').onsubmit=async e=>{e.preventDefault();const file=$('#key').files[0];if(file.size>150)return statusText('Choose a reviewer .key file.');key=(await file.text()).trim();$('#unlock').reset();if(!/^[a-f0-9]{64}$/.test(key))return statusText('Invalid reviewer key.');await refresh()};
$('#reloadQueue').onclick=refresh;
$('#lock').onclick=()=>{key='';generation++;$('#queue').replaceChildren();$('#unlock').hidden=false;$('#deskActions').hidden=true;statusText('Locked.')};
window.addEventListener('pagehide',()=>$('#lock').click());
