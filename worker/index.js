const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const limits=new Map();const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
function fail(message,status=400){const e=Error(message);e.status=status;throw e;}
function fields(x){const lengths={merchant:100,benefit:120,address:200,area:80,description:1200,conditions:1000,schedule:200,mapUrl:4096,source:700,category:30,borough:30,type:30};const y={};for(const [k,n] of Object.entries(lengths)){const v=x[k]??'';if(typeof v!=='string'||v.trim().length>n)fail('Please check '+k+'.');y[k]=v.trim();}for(const k of ['merchant','address','description','category'])if(!y[k])fail('Please complete '+k+'.');if(!['Culture','Shopping','Food & drink','Entertainment','Study spots','Other'].includes(y.category)||!['Manhattan','Brooklyn','Queens','Bronx','Staten Island','Online only','Multiple locations'].includes(y.borough)||!['Student discovery','Student perk','Happy hour','Free things'].includes(y.type))fail('Choose valid categories.');if(y.mapUrl&&!MapsImport.urlFor(y.mapUrl))fail("Invalid Google Maps link.");if(y.source){let url;try{url=new URL(y.source);}catch{fail('Use a valid HTTPS source link.');}if(url.protocol!=='https:'||url.username||url.password)fail('Use a public HTTPS source link.');}return y;}
async function bounded(request,limit){if(Number(request.headers.get('Content-Length'))>limit)fail('The upload is too large.',413);const reader=request.body?.getReader();if(!reader)return new Uint8Array();const chunks=[];let size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();fail('The upload is too large.',413);}chunks.push(value);}const all=new Uint8Array(size);let i=0;for(const a of chunks){all.set(a,i);i+=a.length;}return all;}
function imageType(b){if(b.length>=32&&b[0]===255&&b[1]===216&&b[2]===255&&b.at(-2)===255&&b.at(-1)===217)return 'image/jpeg';if(b.length>=32&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v))return 'image/png';if(b.length>=32&&String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP')return 'image/webp';return null;}
async function payload(request,old){const content=request.headers.get('Content-Type')||'';const bytes=await bounded(request,content.startsWith('multipart/form-data')?3500000:14000);let x,image=null;if(content.startsWith('multipart/form-data')){let f;try{f=await new Response(bytes,{headers:{'Content-Type':content}}).formData();}catch{fail('Unable to read this form. Please try again.');}x=Object.fromEntries(f);const file=f.get('image');delete x.image;if(file&&typeof file!=='string'&&file.size){if(file.size>3*1024*1024)fail('Photo must be under 3 MB after resizing.',413);const b=new Uint8Array(await file.arrayBuffer()),type=imageType(b);if(!type||type!==file.type)fail('Upload a real JPG, PNG or WebP photo.');image={bytes:b,type};}}else{try{x=JSON.parse(new TextDecoder().decode(bytes));}catch{fail('Unable to read this form.');}}if(!x||typeof x!=='object'||Array.isArray(x))fail('Invalid form.');if(x.website)fail('Unable to submit.');const value=fields(x);if(!image&&!old?.image)fail('Please add a discovery photo.');return {value,image};}
// Approval is tied to the exact submission revision. Only the key digest ships.
const REVIEWER='REVIEW_DISABLED';
const threshold=5;
const samples=['moma','supernice','converse','whitney','bondi','filmforum'];
async function keys(bucket,prefix){
 const out=[];let cursor;
 do{const page=await bucket.list({prefix,limit:1000,cursor});out.push(...page.objects.map(o=>o.key));cursor=page.truncated?page.cursor:null}while(cursor);
 return out;
}
const revision=x=>x.revision||x.id;
const readRow=async(bucket,id)=>(await bucket.get('submissions/'+id))?.json();
async function community(request,bucket,owner,url){
 const {pathname:path}=url,method=request.method;
 const review=path==='/api/reviews'||path.startsWith('/api/reviews/');
 if(review&&owner!==REVIEWER)fail('Reviewer key required.',403);
 if(method==='GET'&&(path==='/api/submissions'||path==='/api/reviews')){
  const mine=url.searchParams.get('mine')==='1';
  if(mine&&!owner)fail('Your browser key is missing.',401);
  const [ids,votes,reviewKeys]=await Promise.all([keys(bucket,'submissions/'),keys(bucket,'votes/'),keys(bucket,'reviews/')]);
  const counts=new Map(),voters=new Set(votes),decisions=new Map();
  for(const k of votes){const prefix=k.slice(0,k.lastIndexOf('/')+1);counts.set(prefix,(counts.get(prefix)||0)+1)}
  const info=async x=>{
   const prefix='votes/'+x.id+'/'+revision(x)+'/';
   return {likes:counts.get(prefix)||0,liked:!!owner&&voters.has(prefix+await hash(prefix+owner))};
  };
  for(const k of reviewKeys){const r=await (await bucket.get(k))?.json();if(r)decisions.set(r.id,r)}
  const submissions=[];
  for(let i=0;i<ids.length;i+=20){
   const rows=await Promise.all(ids.slice(i,i+20).map(async k=>(await bucket.get(k))?.json()));
   for(const x of rows){
    if(!x||x.removed||(mine&&x.owner!==owner))continue;
    const {owner:author,imageType,...tip}=x;
    const r=decisions.get(x.id),decision=r?.revision===revision(x)?r:null;
    const activity=await info(x);
    const approved=decision?.action==='approve';
    submissions.push({...tip,revision:revision(x),...activity,own:author===owner,approved,
     status:approved?'In All deals':decision?'Reviewed · not listed':activity.likes>=threshold?'Ready for review':'Not verified',
     ...(approved?{reviewSource:decision.source,reviewDate:decision.date}:{}),...(review?{decision:decision?.action||''}:{})});
   }
  }
  submissions.sort((a,b)=>b.created.localeCompare(a.created));
  const picks=await Promise.all(samples.map(async id=>({id,...await info({id})})));
  return json({submissions,threshold,picks});
 }
 const vote=path.match(/^\/api\/submissions\/([a-z0-9-]+)\/like$/);
 if(!review&&!vote)return null;
 if(!owner)fail('A browser key is required.',401);
 if(request.headers.get('Origin')!==url.origin)fail('Use this website to submit.',403);
 if(!['PUT','DELETE'].includes(method))fail('Method not allowed.',405);
 const id=vote?vote[1]:path.slice('/api/reviews/'.length);
 const row=uuid.test(id)?await readRow(bucket,id):vote&&samples.includes(id)?{id}:null;
 if(!row)fail('Discovery not found.',404);
 const rev=revision(row),prefix='votes/'+id+'/'+rev+'/';
 if(vote){
  const key=prefix+await hash(prefix+owner);
  if(method==='PUT')await bucket.put(key,'1');else await bucket.delete(key);
  return json({liked:method==='PUT',likes:(await keys(bucket,prefix)).length});
 }
 let data;
 try{data=JSON.parse(new TextDecoder().decode(await bounded(request,3000)))}catch{fail('Invalid decision.')}
 if(data?.revision!==rev)fail('The author changed this discovery. Refresh before reviewing.',409);
 if(method!=='PUT'||!['approve','decline'].includes(data.action))fail('Choose a review action.');
 let source='';
 if(data.action==='approve'){
  if((await keys(bucket,prefix)).length<threshold)fail('This note needs more likes.',409);
  if(!row.image||!row.description)fail('A complete discovery with a photo is required.');
  let u;try{u=new URL(data.source)}catch{fail('Add a verified HTTPS source.')}
  if(u.protocol!=='https:'||u.username||u.password||u.href.length>700)fail('Use a public HTTPS source.');
  source=u.href;
 }
 await bucket.put('reviews/'+id,JSON.stringify({id,revision:rev,action:data.action,source,date:new Date().toISOString()}));
 return json({ok:true});
}

async function api(request,env){const url=new URL(request.url),path=url.pathname;if(!env.BUCKET)return json({error:'Student discoveries are temporarily unavailable. Please try again later.'},503);const auth=request.headers.get('Authorization')||'',token=auth.startsWith('Bearer ')?auth.slice(7):'',owner=/^[a-zA-Z0-9_-]{32,100}$/.test(token)?await hash(token):null;
const photoId=path.startsWith('/api/submission-images/')?path.slice('/api/submission-images/'.length):null;if(photoId!==null){if(!['GET','HEAD'].includes(request.method)||!uuid.test(photoId))return json({error:'Not found.'},404);const obj=await env.BUCKET.get('submissions/'+photoId),row=obj?await obj.json():null;if(!row?.image)return json({error:'Not found.'},404);const photo=await env.BUCKET.get('images/'+photoId);if(!photo)return json({error:'Not found.'},404);return new Response(request.method==='HEAD'?null:photo.body,{headers:{'Content-Type':row.imageType,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}});}
const feedback=await community(request,env.BUCKET,owner,url);if(feedback)return feedback;
if(!['POST','PUT','DELETE'].includes(request.method))return json({error:'Not found.'},404);if(request.headers.get('Origin')!==url.origin)return json({error:'Please submit from this website.'},403);if(!owner)return json({error:'Your browser key is missing. Reload and try again.'},401);
const id=path.startsWith('/api/submissions/')?path.slice('/api/submissions/'.length):null;if(id!==null){if(!uuid.test(id))return json({error:'Not found.'},404);const key='submissions/'+id,obj=await env.BUCKET.get(key),old=obj?await obj.json():null;if(!old)return json({error:'Discovery not found.'},404);if(old.owner!==owner)return json({error:'You can only edit your own discoveries.'},403);if(request.method==='DELETE'){await env.BUCKET.delete(key);await env.BUCKET.delete('images/'+id);
await env.BUCKET.delete('reviews/'+id);
for(const key of await keys(env.BUCKET,'votes/'+id+'/'))await env.BUCKET.delete(key);
return json({ok:true});}if(request.method!=='PUT')return json({error:'Method not allowed.'},405);const {value,image}=await payload(request,old);if(image)await env.BUCKET.put('images/'+id,image.bytes,{httpMetadata:{contentType:image.type}});const updated={...old,...value,revision:crypto.randomUUID(),...(image?{image:'/api/submission-images/'+id,imageType:image.type}:{}),updated:new Date().toISOString(),status:'Community · not verified'};await env.BUCKET.put(key,JSON.stringify(updated));return json({id});}
if(path!=='/api/submissions'||request.method!=='POST')return json({error:'Not found.'},404);const ip=request.headers.get('CF-Connecting-IP')||owner,now=Date.now(),recent=(limits.get(ip)||[]).filter(t=>now-t<3600000);if(recent.length>=5)return json({error:'Please wait before sharing more discoveries (5 per hour).'},429);if(limits.size>10000)limits.clear();const {value,image}=await payload(request);recent.push(now);limits.set(ip,recent);const newId=crypto.randomUUID(),imageKey='images/'+newId;await env.BUCKET.put(imageKey,image.bytes,{httpMetadata:{contentType:image.type}});try{await env.BUCKET.put('submissions/'+newId,JSON.stringify({...value,id:newId,owner,image:'/api/submission-images/'+newId,imageType:image.type,created:new Date().toISOString(),status:'Community · not verified'}));}catch(e){await env.BUCKET.delete(imageKey);throw e;}return json({id:newId},201);}
export default{async fetch(request,env){try{const url=new URL(request.url);if(url.pathname==='/api/maps')return await importMap(request);if(url.pathname.startsWith('/api/'))return await api(request,env);if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});const asset=ASSETS[url.pathname==='/'?'/index.html':url.pathname];if(!asset)return new Response('Not found',{status:404});const body=asset.base64?Uint8Array.from(atob(asset.body),c=>c.charCodeAt(0)):asset.body;return new Response(request.method==='HEAD'?null:body,{headers:{'Content-Type':asset.type,'Cache-Control':asset.type.startsWith('text/html')?'no-cache':'public, max-age=120','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'}});}catch(e){return json({error:e.status?e.message:'Unable to save right now. Your form is still available; please try again.'},e.status||503);}}};
