(()=>{
'use strict';
function urlFor(s){
 try{
  const u=new URL(s);
  if(u.searchParams.has('origin')||u.searchParams.has('saddr')||u.href.length>4096||s.length>4096||u.protocol!=='https:'||u.username||u.password||u.port)return null;
  const host=u.hostname,p=u.pathname;
  if(host==='maps.app.goo.gl'&&/^\/[\w-]+\/?$/.test(p)||host==='goo.gl'&&/^\/maps\/[\w-]+\/?$/.test(p)
     ||['www.google.com','google.com','maps.google.com'].includes(host)&&(/^\/maps(?:\/(?:place|search|preview)(?:\/.*)?|\/)?$/.test(p)||host==='maps.google.com'&&p==='/'))return u;
 }catch{}
 return null;
}
function extract(text){
 const link=text.match(/https:\/\/[^\s<>"，。]+/i)?.[0].replace(/[.,;，。]+$/,'');
 return link&&urlFor(link);
}
function decode(s){try{return decodeURIComponent(s.replaceAll('+',' '))}catch{return ''}}
const nameKey=s=>s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g,'');
const addressStart=/(?:^|[,·|，]\s*|\s+[–-]\s+)(\d{1,6}(?:-\d+)?[A-Za-z]?\s+(?:(?:[NESW]|West|East|North|South)\s+)?(?:\d+(?:th|st|rd|nd)\s+)?[^\n]+)/i;
const street=/\b(?:st(?:reet)?|ave(?:nue)?|pl(?:ace)?|broadway|boulevard|blvd|rd|road|plaza|way|pkwy|parkway|sq(?:uare)?|ln|lane|drive|dr|hwy|highway|court|ct|terrace|park|cir|circle|bowery)\b/i;
function boroughFor(s){
 const zip=s.match(/\b(1\d{4})\b/)?.[1]||'';
 if(/^(112)/.test(zip))return 'Brooklyn';
 if(/^(111|113|114|116)|^1100[45]/.test(zip))return 'Queens';
 if(/^104/.test(zip))return 'Bronx';
 if(/^103/.test(zip))return 'Staten Island';
 if(/^(100|101|102)/.test(zip))return 'Manhattan';
 for(const b of ['Brooklyn','Queens','Bronx','Staten Island','Manhattan'])if(new RegExp('\\b'+b+'\\b','i').test(s))return b;
 if(/,\s*New York,\s*NY\b/i.test(s))return 'Manhattan';
}
function parse(input,locations=[],deals=[]){
 const url=extract(input);
 const result={};
 let text=input.replace(/https?:\/\/\S+/gi,'\n');
 if(url){
  result.mapUrl=url.href;
  const slug=url.pathname.match(/\/maps\/(?:place|search)\/([^/]+)/)?.[1];
  const query=['query','q','destination','daddr'].map(k=>url.searchParams.get(k)).find(Boolean);
  const place=slug?decode(slug):query||'';
  if(!/^(?:@|data=|place_id:|loc:|[-\d.]+\s*,\s*[-\d.]+$)/i.test(place))text+='\n'+place;
 }
 let lines=text.split(/\r?\n/).map(x=>x.replace(/[\uE000-\uF8FF\u200e\u200f]/g,'').replace(/^(?:address|地址|name|名称|地点)[:：]\s*/i,'').replace(/\s+[-–] Google Maps$/i,'').trim()).filter(Boolean);
 for(const line of lines){
  const m=line.match(addressStart);
  if(!m||(!street.test(m[1])&&!/,\s*(?:NY|New York|Queens|Brooklyn|Bronx|Staten Island)\b/i.test(m[1])))continue;
  result.address=m[1].split(/\s+[·|]\s+/)[0].trim().slice(0,200);
  if(m.index>0)result.merchant=line.slice(0,m.index).trim();
  break;
 }
 const name=lines.find(x=>x!==result.address&&!x.startsWith(result.address||'\0')&&x.length<=100&&!/^(?:\d[.,]\d|[$+⭐★(]|open\b|closed\b|directions|overview|save|share|reviews?|website|Google Maps|view (?:on|in) Google Maps|地图|营业)/i.test(x));
 if(!result.merchant&&name)result.merchant=name.split(/\s+[·|]\s+/)[0];
 const aliases={themuseumofmodernart:'moma',museumofmodernart:'moma',whitneymuseumofamericanart:'whitneymuseum'};
 const rawKey=nameKey(result.merchant||'');
 const key=aliases[rawKey]||rawKey;
 const candidates=locations.filter(l=>key&&[l.name,deals.find(d=>d.id===l.offerId)?.name].some(n=>n&&nameKey(n)===key));
 const coords=url?.href.match(/!3d(-?[\d.]+)!4d(-?[\d.]+)/);
 const exact=coords&&candidates.filter(l=>Math.abs(l.lat-Number(coords[1]))<.00065&&Math.abs(l.lng-Number(coords[2]))<.00075);
 const match=coords?(exact.length===1?exact[0]:null):candidates.length===1?candidates[0]:null;
 const same=match&&(!result.address||nameKey(result.address.split(',')[0]).replace(/street$/,'st').replace(/avenue$/,'ave')===nameKey(match.address.split(',')[0]).replace(/street$/,'st').replace(/avenue$/,'ave'));
 if(same){
  result.address||=match.address;result.borough=match.borough;result.area=match.neighborhood;
  result.category=deals.find(d=>d.id===match.offerId)?.category;
 }
 result.borough||=boroughFor(result.address||'');
 const area=locations.find(l=>l.neighborhood&&l.borough===result.borough&&(result.address||'').toLowerCase().split(/,\s*/).includes(l.neighborhood.toLowerCase()));
 if(area)result.area=area.neighborhood;
 const hint=(result.merchant||'')+' '+lines.filter(l=>!l.includes(result.address||'\0')).join(' ');
 const types=[['Culture',/museum|gallery|galleries|博物馆|美术馆/i],['Study spots',/library|study space|图书馆/i],['Entertainment',/cinema|theat(?:er|re)|comedy club|concert hall|影院|剧场/i],['Food & drink',/\b(?:pizza|pizzeria|coffees?|cafe|tea|bar|restaurant|ramen|bakery|bagels?|deli|sushi|tacos?|bistro|grill|diner)\b|café|餐厅|咖啡|奶茶|酒吧/i],['Shopping',/\b(store|shop|mall|boutique|clothing|bookstore)\b|商店|服装/i]];
 result.category||=types.find(([,re])=>re.test(hint))?.[0];
 if(result.merchant?.length>100)delete result.merchant;
 return result;
}
globalThis.MapsImport={urlFor,extract,parse};
})();

