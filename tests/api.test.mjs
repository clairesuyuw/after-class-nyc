import test from 'node:test';import assert from 'node:assert/strict';import worker from '../dist/server/index.js';
function env(){const data=new Map();return {BUCKET:{async put(k,v){data.set(k,typeof v==='string'?Buffer.from(v):Buffer.from(v))},async get(k){return data.has(k)?{body:data.get(k),json:async()=>JSON.parse(data.get(k).toString())}:null},async delete(k){data.delete(k)},async list({prefix}){return {objects:[...data.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key})),truncated:false}}}};}
const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6VJcAAAAASUVORK5CYII=','base64');
const tip={merchant:'Test sample',benefit:'10% off',address:'123 Example Street, Manhattan',area:'Midtown',description:'A public student discovery.',conditions:'Valid student ID',schedule:'Weekdays',source:'https://example.com/menu',category:'Food & drink',borough:'Manhattan',type:'Student discovery'};
const form=(value=tip,file=new File([bytes],'test.png',{type:'image/png'}))=>{const f=new FormData();for(const [k,v] of Object.entries(value))f.set(k,v);if(file)f.set('image',file);return f;};
function call(e,method,path='',body,token='a'.repeat(64),origin='https://example.test'){const multipart=body instanceof FormData;return worker.fetch(new Request('https://example.test/api/submissions'+path,{method,headers:{Origin:origin,Authorization:'Bearer '+token,...(!multipart?{'Content-Type':'application/json'}:{})},...(body?{body:multipart?body:JSON.stringify(body)}:{})}),e);}
test('photo discovery survives create/read/update; ownership and removal protect image',async()=>{const e=env();let r=await call(e,'POST','',form());assert.equal(r.status,201);const {id}=await r.json();let b=await (await call(e,'GET')).json();assert.equal(b.submissions[0].image,'/api/submission-images/'+id);assert.equal(b.submissions[0].owner,undefined);assert.equal(b.submissions[0].imageType,undefined);let img=await worker.fetch(new Request('https://example.test'+b.submissions[0].image),e);assert.equal(img.status,200);assert.equal(img.headers.get('Content-Type'),'image/png');assert.deepEqual(Buffer.from(await img.arrayBuffer()),bytes);assert.equal((await (await call(e,'GET','?mine=1',null,'b'.repeat(64))).json()).submissions.length,0);assert.equal((await call(e,'PUT','/'+id,form(tip,null),'b'.repeat(64))).status,403);assert.equal((await call(e,'PUT','/'+id,form({...tip,description:'Updated description'},null))).status,200);assert.equal((await (await call(e,'GET')).json()).submissions[0].description,'Updated description');assert.equal((await call(e,'DELETE','/'+id,null,'b'.repeat(64))).status,403);assert.equal((await call(e,'DELETE','/'+id)).status,200);assert.equal((await (await call(e,'GET')).json()).submissions.length,0);assert.equal((await worker.fetch(new Request('https://example.test/api/submission-images/'+id),e)).status,404);});
test('reject unauthorized, cross-origin, missing image, spoofed image, invalid source, missing description',async()=>{const e=env();assert.equal((await call(e,'POST','',form(),'')).status,401);assert.equal((await call(e,'POST','',form(),'c'.repeat(64),'https://elsewhere.test')).status,403);assert.equal((await call(e,'POST','',form(tip,null),'d'.repeat(64))).status,400);assert.equal((await call(e,'POST','',form(tip,new File(['<svg onload=alert(1)>'],'fake.png',{type:'image/png'})),'e'.repeat(64))).status,400);assert.equal((await call(e,'POST','',form({...tip,source:'javascript:alert(1)'}),'f'.repeat(64))).status,400);assert.equal((await call(e,'POST','',form({...tip,description:''}),'g'.repeat(64))).status,400);assert.equal((await call(e,'POST','',form({...tip,website:'spam'}),'h'.repeat(64))).status,400);});
test('optional source and offer; images cannot be injected through JSON; byte limit enforced',async()=>{const e=env();assert.equal((await call(e,'POST','',form({...tip,source:'',benefit:'',conditions:''}),'i'.repeat(64))).status,201);assert.equal((await call(e,'POST','',{...tip,image:'/api/submission-images/fake'},'j'.repeat(64))).status,400);assert.equal((await call(e,'POST','',form(tip,new File([Buffer.alloc(3500001)],'large.jpg',{type:'image/jpeg'})),'k'.repeat(64))).status,413);});
test('storage errors, static binary assets, and invalid paths',async()=>{assert.equal((await call({},'GET')).status,503);assert.equal((await worker.fetch(new Request('https://example.test/'),{})).status,200);const r=await worker.fetch(new Request('https://example.test/photos/supernice.jpg'),{});assert.equal(r.status,200);assert.equal(r.headers.get('Content-Type'),'image/jpeg');assert.equal(new Uint8Array(await r.arrayBuffer())[0],255);assert.equal((await worker.fetch(new Request('https://example.test/missing'),{})).status,404);});
test('votes are shared, idempotent and reversible, with a separate reviewer and revision gate',async()=>{
 const e=env();
 const row=await (await call(e,'POST','',form(), 'z'.repeat(64))).json();
 const {id}=row, vote='/'+id+'/like';
 const fetchTip=async()=> (await (await call(e,'GET')).json()).submissions[0];
 assert.equal((await call(e,'PUT',vote,null,'')).status,401);
 assert.equal((await call(e,'PUT',vote,null,'g'.repeat(64),'https://elsewhere.test')).status,403);
 await call(e,'PUT',vote);await call(e,'PUT',vote);
 assert.equal((await fetchTip()).likes,1);assert.equal((await fetchTip()).liked,true);
 await call(e,'DELETE',vote);assert.equal((await fetchTip()).likes,0);
 const {readFile}=await import('node:fs/promises');
 const {createHash}=await import('node:crypto');
 const admin='review-key-for-isolated-unit-tests'.repeat(2);
 const code=(await readFile(new URL('../worker/index.js',import.meta.url),'utf8')).replace(/const REVIEWER='REVIEW_DISABLED'/,"const REVIEWER='"+createHash('sha256').update(admin).digest('hex')+"'");
 const mod=(await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))).default;
 const review=(action,token=admin,revision=id,source=tip.source)=>mod.fetch(new Request('https://example.test/api/reviews/'+id,{method:'PUT',headers:{Origin:'https://example.test',Authorization:'Bearer '+token},body:JSON.stringify({action,revision,source})}),e);
 assert.equal((await review('approve','z'.repeat(64))).status,403);
 for(const k of ['a','b','c','d'])await call(e,'PUT',vote,null,k.repeat(64));
 assert.equal((await review('approve')).status,409);
 await call(e,'PUT',vote,null,'e'.repeat(64));
 assert.equal((await fetchTip()).approved,false);
 assert.equal((await fetchTip()).status,'Ready for review');
 assert.equal((await review('approve',admin,id,'javascript:alert(1)')).status,400);
 assert.equal((await review('approve')).status,200);
 assert.equal((await fetchTip()).reviewSource,tip.source);
 assert.equal((await fetchTip()).approved,true);
 assert.equal((await review('decline')).status,200);
 assert.equal((await fetchTip()).approved,false);
 await review('approve');
 await call(e,'PUT','/'+id,form({...tip,description:'Changed'},null),'z'.repeat(64));
 const updated=await fetchTip();
 assert.equal(updated.likes,0);assert.equal(updated.approved,false);
 assert.equal((await review('approve')).status,409);
 assert.equal((await call(e,'DELETE','/'+id,null,'z'.repeat(64))).status,200);
 assert.equal((await call(e,'PUT',vote)).status,404);
});
test('starter picks are distinct from student submissions',async()=>{
 const e=env();
 const result=await (await call(e,'GET')).json();
 assert.equal(result.submissions.length,0);assert.equal(result.threshold,5);
 assert.equal((await call(e,'PUT','/moma/like')).status,200);
 assert.equal((await call(e,'GET').then(r=>r.json())).picks.find(x=>x.id==='moma').likes,1);
 assert.equal((await call(e,'PUT','/invented/like')).status,404);
});

test('a discovery stores its Maps reference, rejects unrelated addresses and allows unlinking',async()=>{
 const e=env(),mapUrl='https://maps.app.goo.gl/example';
 const {id}=await (await call(e,'POST','',form({...tip,mapUrl}))).json();
 const first=async()=> (await (await call(e,'GET')).json()).submissions[0];
 assert.equal((await first()).mapUrl,mapUrl);
 assert.equal((await call(e,'PUT','/'+id,{...tip,mapUrl:'https://example.com/maps/place/123'})).status,400);
 assert.equal((await call(e,'PUT','/'+id,{...tip,mapUrl:''})).status,200);
 assert.equal((await first()).mapUrl,'');
});

