import { Router } from 'express';
export type NewsItem={title:string;url:string;source:string;date?:string};
const newsPage='https://flare.network/news';
function plain(html:string){return html.replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();}
export function parseFlareHeadlines(html:string):NewsItem[]{
 const rows:NewsItem[]=[],seen=new Set<string>();
 // Only use headings inside official article links, not page menus or article body.
 for(const match of html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)){
  let url:URL;try{url=new URL(match[1],newsPage);}catch{continue;}
  if(url.origin!=='https://flare.network'||!/^\/news\/[a-z0-9][a-z0-9-]+\/?$/i.test(url.pathname))continue;
  const h=match[2].match(/<h[1-4]\b[^>]*>([\s\S]*?)<\/h[1-4]>/i);
  const title=plain(h?.[1]||'');if(title.length<8||title.length>230||seen.has(url.pathname))continue;
  seen.add(url.pathname);rows.push({title,url:url.origin+url.pathname,source:'Flare official news'});
 }
 // Some layouts wrap the anchor inside the heading instead.
 for(const match of html.matchAll(/<h[1-4]\b[^>]*>\s*<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>\s*<\/h[1-4]>/gi)){
  let url:URL;try{url=new URL(match[1],newsPage);}catch{continue;}const title=plain(match[2]);
  if(url.origin!=='https://flare.network'||!/^\/news\/[a-z0-9][a-z0-9-]+\/?$/i.test(url.pathname)||title.length<8||title.length>230||seen.has(url.pathname))continue;
  seen.add(url.pathname);rows.push({title,url:url.origin+url.pathname,source:'Flare official news'});
 }
 return rows.slice(0,12);
}
type NewsPayload={items:NewsItem[];fetchedAt:string;officialStatus:string;socialStatus:string};
let cached:NewsPayload|null=null,expires=0,inflight:Promise<NewsPayload>|null=null;
async function refresh():Promise<NewsPayload>{
 const items:NewsItem[]=[];let officialStatus='unavailable',socialStatus='not configured';
 try{const response=await fetch(newsPage,{signal:AbortSignal.timeout(8000),redirect:'error',headers:{Accept:'text/html'}});if(!response.ok)throw Error('news unavailable');const html=await response.text();if(html.length>3_000_000)throw Error('oversize');const parsed=parseFlareHeadlines(html);if(!parsed.length)throw Error('no headlines parsed');items.push(...parsed);officialStatus='available';}catch{if(cached?.items.some(i=>i.source==='Flare official news')){items.push(...cached.items.filter(i=>i.source==='Flare official news'));officialStatus='cached, upstream unavailable';}}
 // Optional paid X API. Operator controls approved accounts and explicitly enables it.
 const token=process.env.GENESIS_X_BEARER_TOKEN;
 const handles=(process.env.GENESIS_X_HANDLES||'').split(',').map(s=>s.trim().replace(/^@/,'')).filter(s=>/^[A-Za-z0-9_]{1,15}$/.test(s)).slice(0,10);
 if(process.env.GENESIS_ENABLE_X_NEWS==='true'&&token&&handles.length){
  try{
   const url=new URL('https://api.x.com/2/tweets/search/recent');url.searchParams.set('query','('+handles.map(h=>'from:'+h).join(' OR ')+') -is:retweet');url.searchParams.set('max_results','10');url.searchParams.set('tweet.fields','created_at,author_id');url.searchParams.set('expansions','author_id');url.searchParams.set('user.fields','username');
   const res=await fetch(url,{signal:AbortSignal.timeout(8000),redirect:'error',headers:{Authorization:'Bearer '+token}});if(!res.ok)throw Error('X unavailable');const json=await res.json();
   const users=new Map<string,string>((Array.isArray(json.includes?.users)?json.includes.users:[]).map((u:any)=>[String(u.id),String(u.username)]));
   for(const row of (Array.isArray(json.data)?json.data:[]).slice(0,10)){const author=users.get(String(row.author_id));if(!author||!handles.some(h=>h.toLowerCase()===author.toLowerCase())||!/^\d+$/.test(String(row.id))||typeof row.text!=='string')continue;items.push({title:row.text.replace(/https?:\/\/\S+/g,'').trim().slice(0,240),source:'X @'+author,url:'https://x.com/'+author+'/status/'+row.id,date:typeof row.created_at==='string'?row.created_at:undefined});}
   socialStatus='available';
  }catch{socialStatus='unavailable';}
 }
 return {items,fetchedAt:new Date().toISOString(),officialStatus,socialStatus};
}
export const newsroomRouter=Router();
newsroomRouter.get('/headlines',async(_req,res)=>{
 try{
  if(!cached||Date.now()>=expires){inflight??=refresh().then(p=>{cached=p;expires=Date.now()+15*60_000;return p;}).finally(()=>{inflight=null;});await inflight;}
  res.setHeader('Cache-Control','public, max-age=120, s-maxage=900');res.json(cached);
 }catch{res.status(503).json({error:'News sources unavailable',items:[]});}
});
