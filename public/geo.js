/* Distances are approximate straight-line miles, not walking routes. */
(function(root){
'use strict';
function miles(a,b){const rad=x=>x*Math.PI/180,dlat=rad(b.lat-a.lat),dlon=rad(b.lng-a.lng);const h=Math.sin(dlat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dlon/2)**2;return 3958.7613*2*Math.atan2(Math.sqrt(Math.min(1,h)),Math.sqrt(Math.max(0,1-h)));}
function nearby(locations,offerId,{borough='',anchor=null,radius=1}={}){return locations.filter(l=>l.offerId===offerId&&(!borough||['Multiple locations','Online only'].includes(borough)||l.borough===borough)&&(!anchor||miles(anchor,l)<=radius)).map(l=>({...l,distance:anchor?miles(anchor,l):null})).sort((a,b)=>(a.distance??0)-(b.distance??0));}
root.NYCGeo={miles,nearby};
})(typeof window==='undefined'?globalThis:window);
