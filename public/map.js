(function(){
'use strict';
const $=s=>document.querySelector(s),places=window.NYC_PLACES;
let map,markers,reference,circle,initialized=false,visible=true,lastOffers=[],lastState={},lastPins=[],signature='';
const markerById=new Map();
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const color=d=>d.category==='Food & drink'?'food':d.category==='Shopping'?'shopping':d.category==='Entertainment'?'entertainment':'culture';
const letter=d=>d.category==='Food & drink'?'F':d.category==='Shopping'?'S':d.category==='Entertainment'?'E':'C';
const directions=l=>'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(l.address);
function init(){
if(initialized)return true;if(!window.L){$('#dealMap').innerHTML='<p class="map-unavailable">The interactive map could not load. Nearby filters and the offer list are still available.</p>';return false;}
map=L.map('dealMap',{scrollWheelZoom:true,zoomSnap:0.25,zoomDelta:0.5,wheelPxPerZoomLevel:105,wheelDebounceTime:35,touchZoom:true,zoomControl:true}).setView([40.755,-73.975],11);
const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'}).addTo(map);
let errors=0,loaded=0;tiles.on('tileload',()=>{loaded++;$('#mapNetwork').hidden=true;});tiles.on('tileerror',()=>{errors++;if(errors>=4&&!loaded)$('#mapNetwork').hidden=false;});
markers=L.layerGroup().addTo(map);reference=L.layerGroup().addTo(map);initialized=true;return true;
}
function fit(){if(!initialized)return;map.invalidateSize();const a=lastState.anchor;if(a&&circle){map.fitBounds(circle.getBounds(),{padding:[35,35],maxZoom:15,animate:false});}else if(lastPins.length){map.fitBounds(L.latLngBounds(lastPins.map(l=>[l.lat,l.lng])),{padding:[35,35],maxZoom:14,animate:false});}else{map.setView([40.755,-73.975],11,{animate:false});}}
function setVisible(next){visible=next;$('#mapSection').hidden=!next;$('#fitMapBtn').hidden=!next;$('#mapViewBtn').setAttribute('aria-pressed',String(next));$('#listViewBtn').setAttribute('aria-pressed',String(!next));if(next){update(lastOffers,lastState);requestAnimationFrame(fit);}}
function update(offers,state){
lastOffers=offers;lastState=state;
const pins=offers.flatMap(d=>window.NYCGeo.nearby(places.locations,d.id,state).map(l=>({...l,deal:d})));lastPins=pins;
const mapped=new Set(pins.map(l=>l.offerId)).size;
$('#mapCount').textContent=`${mapped} ${mapped===1?'offer':'offers'} at ${pins.length} mapped ${pins.length===1?'location':'locations'}${state.anchor?' near '+state.anchor.name:''}.`;
const online=offers.filter(d=>d.channel==='Online only').length;const pending=offers.filter(d=>d.channel!=='Online only'&&!places.locations.some(l=>l.offerId===d.id)).length;
$('#mapCoverage').textContent=`Selected branches; third-party leads remain unverified. Not every store in NYC is mapped. ${online?online+' online-only '+(online===1?'offer is':'offers are')+' not pinned. ':''}${pending?pending+' '+(pending===1?'offer has':'offers have')+' no checked branch location yet. ':''}Pins are approximate address points. Directions and opening hours should be checked with the venue.`;
if(!visible||!init())return;
markers.clearLayers();reference.clearLayers();markerById.clear();circle=null;
for(const l of pins){const d=l.deal;const icon=L.divIcon({className:'offer-map-icon',html:`<span class="map-pin ${color(d)}">${letter(d)}</span>`,iconSize:[31,36],iconAnchor:[15,34],popupAnchor:[0,-32]});const m=L.marker([l.lat,l.lng],{icon,title:l.name+' · '+d.benefit,alt:l.name+' location',keyboard:true}).addTo(markers);m.getElement().setAttribute('aria-label',l.name+' · '+d.benefit);
const popup=document.createElement('div');popup.className='offer-popup';popup.innerHTML=`<span class="popup-category">${esc(d.category)}</span><h3>${esc(l.name)}</h3><p class="popup-benefit">${esc(d.benefit)}</p><p>${esc(l.address)}</p>${state.anchor?`<p class="popup-distance">${l.distance.toFixed(1)} mi straight-line from ${esc(state.anchor.name)}</p>`:''}<p class="popup-condition">${esc(d.scopeLabel||d.ages||'See offer eligibility')}</p><div class="popup-actions"><button type="button" class="details-button" data-open="${d.id}">View offer</button><a href="${directions(l)}" target="_blank" rel="noopener noreferrer">Directions</a></div><a class="popup-source" href="${esc(l.source)}" target="_blank" rel="noopener noreferrer">Address source</a>`;
m.bindPopup(popup,{maxWidth:290,minWidth:220});markerById.set(l.id,m);}
if(state.anchor){const a=state.anchor;circle=L.circle([a.lat,a.lng],{radius:state.radius*1609.344,color:'#4f7890',fillColor:'#a4d8f6',fillOpacity:.13,weight:1.5,dashArray:'5 5',interactive:false}).addTo(reference);const icon=L.divIcon({className:'reference-map-icon',html:`<span>${a.kind==='campus'?'C':'◎'}</span>`,iconSize:[30,30],iconAnchor:[15,15]});L.marker([a.lat,a.lng],{icon,title:'Search center: '+a.name,alt:'Search center '+a.name}).bindPopup(`<strong>${esc(a.name)}</strong><p>Approximate search reference point.</p>${a.source?`<a href="${esc(a.source)}" target="_blank" rel="noopener noreferrer">Campus address source</a>`:''}`).addTo(reference);}
const next=JSON.stringify([pins.map(l=>l.id),state.anchor?.id,state.radius]);if(next!==signature){signature=next;fit();}}
function show(id){if(!visible)setVisible(true);if(!initialized)return;const m=markerById.get(id);if(!m)return;$('#mapSection').scrollIntoView({behavior:'smooth',block:'center'});map.setView(m.getLatLng(),16,{animate:false});m.openPopup();}
$('#mapViewBtn').onclick=()=>setVisible(true);$('#listViewBtn').onclick=()=>setVisible(false);$('#fitMapBtn').onclick=fit;
document.addEventListener('click',e=>{const b=e.target.closest('[data-map-location]');if(b)show(b.dataset.mapLocation);});
window.AfterClassMap={update,show};
})();
