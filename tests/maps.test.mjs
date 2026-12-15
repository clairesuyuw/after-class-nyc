import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
const {parse,urlFor}=globalThis.MapsImport;
const request=link=>worker.fetch(new Request('https://local.test/api/maps',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({link})}),{});
test('place links and known branches use the merchant, not the camera coordinates',()=>{
 const link='https://www.google.com/maps/place/MoMA/@40.76,-73.98,17z/data=!3d40.761!4d-73.978';
 const place=parse(link,[{name:'MoMA',address:'11 W 53rd Street, Manhattan, NY',borough:'Manhattan',neighborhood:'Midtown',offerId:'moma',lat:40.761,lng:-73.978}],[{id:'moma',category:'Culture'}]);
 assert.equal(place.merchant,'MoMA');assert.equal(place.area,'Midtown');assert.equal(place.category,'Culture');
 assert.equal(parse(link).address,undefined);
 assert.equal(parse('https://maps.google.com/?q=40.76,-73.98').merchant,undefined);
});
test('pasted search URL and multiline Maps text',()=>{
 const place=parse('https://www.google.com/maps/search/?api=1&query=Joe%27s+Pizza%2C+7+Carmine+St%2C+New+York%2C+NY+10014');
 assert.equal(place.merchant,"Joe's Pizza");assert.equal(place.address,'7 Carmine St, New York, NY 10014');assert.equal(place.borough,'Manhattan');assert.equal(place.category,'Food & drink');
 const other=parse('Brooklyn Books\n4.8 (430)\nBookstore\n34-10 Broadway, Astoria, NY 11106');
 assert.equal(other.borough,'Queens');assert.equal(other.category,'Shopping');assert.equal(other.merchant,'Brooklyn Books');
});
test('Maps links are restricted and every redirect is rechecked',async t=>{
 for(const bad of ['https://example.org','https://www.google.com/url?q=anything','https://maps.app.goo.gl.evil.com/x','https://maps.app.goo.gl:333/x','https://x@maps.app.goo.gl/x','http://maps.google.com/?q=X']){
  assert.ok(!urlFor(bad));assert.equal((await request(bad)).status,400);
 }
 const mock=t.mock.method(globalThis,'fetch',async()=>Response.redirect('https://example.org/',302));
 const result=await request('https://maps.app.goo.gl/123abc');assert.equal(mock.mock.callCount(),1);assert.deepEqual(await result.json(),{});
});
test('short link expands to public place and address without importing reviews',async t=>{
 t.mock.method(globalThis,'fetch',async url=>url.startsWith('https://maps.app')?Response.redirect('https://www.google.com/maps/place/City+Books/',302):new Response('<meta property="og:title" content="City Books · 44 Main St, Brooklyn, NY 11201"><meta property="og:description" content="⭐ 4.2 · Shop"></head>',{headers:{'Content-Type':'text/html'}}));
 const result=await request('https://maps.app.goo.gl/abc123');
 assert.deepEqual(await result.json(),{merchant:'City Books',address:'44 Main St, Brooklyn, NY 11201',borough:'Brooklyn'});
});

