// Only follow Maps share links, and re-check every redirect. Never forward browser cookies.
function mapMeta(html){
 const clean=s=>s.replace(/&(?:amp|quot|#39|apos|#x27|nbsp);/gi,x=>({'&amp;':'&','&quot;':'"','&#39;':"'",'&apos;':"'",'&#x27;':"'",'&nbsp;':' '})[x.toLowerCase()]).trim();
 const items=[];
 for(const tag of html.match(/<meta\s[^>]{1,2500}>/gi)||[]){
  if(!/(?:property|name)=["']og:(?:description|title)["']/i.test(tag))continue;
  const content=tag.match(/content=(["'])(.*?)\1/i)?.[2];
  if(content&&content.length<360&&!/^(?:Google Maps|Find local businesses|Explore nearby|https?:|[⭐★])/i.test(content))items.push(clean(content));
 }
 return items.join('\n');
}
async function importMap(request){
 if(request.method!=='POST')return json({error:'Use POST.'},405);
 if(request.headers.get('origin')&&request.headers.get('origin')!==new URL(request.url).origin)return json({error:'Origin mismatch.'},403);
 if(!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'Use JSON.'},400);
 const body=await bounded(request,5100);
 let u;try{u=MapsImport.urlFor(JSON.parse(new TextDecoder().decode(body)).link)}catch{}
 if(!u)return json({error:'Use a Google Maps place link.'},400);
 const limit=AbortSignal.timeout(5300);
 let best=MapsImport.parse(u.href);
 try{
  for(let i=0;i<5;i++){
   const r=await fetch(u.href,{redirect:'manual',signal:limit,headers:{Accept:'text/html','Accept-Language':'en-US,en;q=0.8'}});
   if([301,302,303,307,308].includes(r.status)){
    r.body?.cancel().catch(()=>{});
    const redirect=r.headers.get('location');
    if(!redirect)break;
    const next=MapsImport.urlFor(new URL(redirect,u.href).href);
    if(!next||next.href===u.href)break;
    u=next;const candidate=MapsImport.parse(u.href);
    if(candidate.merchant||candidate.address)best=candidate;
    continue;
   }
   if(!r.ok||!r.body||!r.headers.get('content-type')?.includes('text/html'))break;
   const reader=r.body.getReader(),decoder=new TextDecoder();
   let html='';
   try{
    while(html.length<120000&&!html.includes('</head>')){
     const {done,value}=await reader.read();if(done)break;
     html+=decoder.decode(value,{stream:true});
    }
   }finally{reader.cancel().catch(()=>{})}
   const meta=mapMeta(html);
   if(meta)best=MapsImport.parse(meta+'\n'+u.href);
   break;
  }
 }catch{/* Some share links need a signed-in Maps session. Keep any URL-derived fields. */}
 const {merchant,address,category,borough}=best;
 return json({merchant,address,category,borough});
}

