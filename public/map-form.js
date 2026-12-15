(()=>{
'use strict';
const form=document.querySelector('#submissionForm'),field=form.elements,input=document.querySelector('#mapsPaste');
const status=document.querySelector('#mapsStatus'),clear=document.querySelector('#clearMaps');
let seq=0,timer,controller;
const apply=document.querySelector('#useMaps');
const names={merchant:'name',address:'address',borough:'borough',area:'neighborhood',category:'category'};
const manual=new Set(),auto=new Map();
function cancel(){clearTimeout(timer);controller?.abort();seq++;apply.hidden=true;apply.onclick=null}
function reset(){
 cancel();manual.clear();auto.clear();
 for(const k in names)if(field.id.value&&field[k].value)manual.add(k);
 input.value=field.mapUrl.value;clear.hidden=!input.value;
 status.textContent=input.value?'Google Maps link attached.':'We’ll fill in the details we can find. You can edit them below.';
}
window.resetMaps=reset;
function fill(data){
 for(const k in names){
  if(!data[k]||manual.has(k))continue;
  field[k].value=data[k];if(field[k].value)auto.set(k,data[k]);
 }
}
function remove(){
 cancel();input.value=field.mapUrl.value='';clear.hidden=true;
 status.textContent='Paste a Google Maps link or place details to get started.';
}
clear.onclick=()=>{remove();input.focus()};
function parse(text){return MapsImport.parse(text,window.NYC_PLACES.locations,window.DEALS)}
async function read(){
 const raw=input.value.trim(),version=seq;
 if(!raw){remove();return}
 const link=MapsImport.extract(raw);
 if(!link&&/https?:\/\//i.test(raw)){status.textContent='Use a Google Maps place link or paste the place name and address.';return}
 for(const [k,v] of auto)if(field[k].value===v&&!manual.has(k))field[k].value=field[k].tagName==='SELECT'?field[k].options[0].value:'';
 auto.clear();
 const data=parse(raw);let suggested=data;
 field.mapUrl.value=link?.href||'';clear.hidden=!link;
 fill(data);
 if(link&&(!data.address||!data.merchant)){
  status.textContent='Looking up this Google Maps place…';
  controller=new AbortController();
  try{
   const response=await fetch('/api/maps',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({link:link.href}),signal:controller.signal});
   if(version!==seq)return;
   if(response.ok){
    const info=await response.json();if(version!==seq)return;
    const extra=parse([info.merchant||data.merchant,info.address||data.address].filter(Boolean).join('\n'));
    const merged={...extra};
    for(const k in names)merged[k]=data[k]||info[k]||extra[k];
    suggested=merged;fill(merged);
   }
  }catch{}
 }
 if(version!==seq)return;
 const clashes=Object.keys(names).filter(k=>manual.has(k)&&suggested[k]&&suggested[k]!==field[k].value);
 if(clashes.length){
  apply.hidden=false;
  apply.onclick=()=>{
   for(const k of clashes)manual.delete(k);
   fill(suggested);apply.hidden=true;
   status.textContent='Updated '+clashes.map(k=>names[k]).join(', ')+'. Check the details below.';
  };
 }
 const done=[...auto.keys()].map(k=>names[k]);
 const missing=['merchant','address'].filter(k=>!field[k].value).map(k=>names[k]);
 const summary=[suggested.merchant,suggested.address].filter(Boolean).join(' · ');
 status.textContent=(summary?summary+' — ':'')+(done.length?'Filled '+done.join(', ')+'. ':link?'Map link attached. ':'')+
  (missing.length?'Please paste or enter the '+missing.join(' and ')+' below.':done.length?'Check the details below.':'Your existing entries are unchanged. Edit them below.');
}
input.oninput=()=>{
 cancel();field.mapUrl.value='';clear.hidden=true;
 timer=setTimeout(read,180);
};
for(const k of Object.keys(names)){
 field[k].addEventListener('input',()=>{manual.add(k);auto.delete(k);apply.hidden=true});
}
for(const k of ['merchant','address','source']){
 field[k].addEventListener('paste',e=>{
  const text=e.clipboardData?.getData('text/plain')||'';
  const place=parse(text);
  if(!MapsImport.extract(text)&&!(k!=='source'&&place.address&&(place.merchant||text.includes('\n'))))return;
  e.preventDefault();cancel();input.value=text.slice(0,5000);read();input.scrollIntoView({block:'center'});
 });
}
document.querySelector('#submitDialog').addEventListener('close',cancel);
form.addEventListener('submit',cancel,true);
})();

