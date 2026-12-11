import { Router } from 'express';

const MCP='https://mcp.flare.network';
const TOOLS=['chain_get_status','network_get_info','ftso_get_feeds','ftso_list_feeds'] as const;
type Tool=typeof TOOLS[number];
type Network='flare'|'coston2';
type Rpc={jsonrpc?:string;id?:number;result?:any;error?:{message?:string}};
async function responseBody(res:Response){
 if(!res.body)throw Error('Empty MCP response');
 const reader=res.body.getReader();const decoder=new TextDecoder();let size=0,raw='';
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>512_000)throw Error('MCP response exceeds limit');raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();return raw;}finally{await reader.cancel().catch(()=>{});}
}
async function send(method:string,params:object,id:number|undefined,headers:Record<string,string>){
 const res=await fetch(MCP,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream',...headers},redirect:'error',signal:AbortSignal.timeout(10000),body:JSON.stringify({jsonrpc:'2.0',...(id===undefined?{}:{id}),method,params})});
 if(!res.ok)throw Error('MCP HTTP '+res.status);
 if(id===undefined){await res.body?.cancel();return {message:null,session:null};}
 const raw=await responseBody(res);
 let message:Rpc|undefined;
 if((res.headers.get('content-type')||'').includes('text/event-stream')){
  for(const event of raw.split(/\r?\n\r?\n/)){const data=event.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart()).join('\n');if(data){try{const x=JSON.parse(data);if(x.id===id)message=x;}catch{}}}
 }else message=JSON.parse(raw);
 if(!message||message.id!==id||message.error)throw Error('MCP request did not return a successful matching response');
 return {message,session:res.headers.get('mcp-session-id')};
}
export async function readFlareMcp(tool:Tool,network:Network){
 const init=await send('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'vca-genesis-node-studio',version:'1.0.0'}},1,{});
 const version=init.message?.result?.protocolVersion;
 if(typeof version!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(version))throw Error('MCP negotiation failed');
 const headers:Record<string,string>={'MCP-Protocol-Version':version};if(init.session)headers['Mcp-Session-Id']=init.session;
 await send('notifications/initialized',{},undefined,headers);
 const args=tool==='ftso_get_feeds'?{network,feeds:['FLR/USD','BTC/USD','ETH/USD','XRP/USD']}:tool==='ftso_list_feeds'?{network,category:'crypto'}:{network};
 const result=(await send('tools/call',{name:tool,arguments:args},2,headers)).message?.result;
 if(!result||result.isError)throw Error('Flare MCP tool returned an error');
 if(result.structuredContent!==undefined)return result.structuredContent;
 const part=Array.isArray(result.content)?result.content.find((p:any)=>p?.type==='text'&&typeof p.text==='string'):null;
 if(!part)throw Error('MCP response missing data');
 try{return JSON.parse(part.text);}catch{return {text:part.text};}
}
export const nodeMcpRouter=Router();
const cache=new Map<string,{at:number;data:unknown}>();
const pending=new Map<string,Promise<unknown>>();
let windowStart=0,requests=0;
nodeMcpRouter.get('/mcp',async(req,res)=>{
 const network=req.query.network,tool=req.query.tool;
 if((network!=='flare'&&network!=='coston2')||typeof tool!=='string'||!TOOLS.includes(tool as Tool))return res.status(400).json({error:'Choose an approved read-only tool and network'});
 const now=Date.now(),key=network+':'+tool;const prior=cache.get(key);
 res.setHeader('Cache-Control','no-store');
 if(prior&&now-prior.at<15000)return res.json({source:MCP,tool,network,observedAt:new Date(prior.at).toISOString(),data:prior.data});
 if(now-windowStart>60000){windowStart=now;requests=0;}
 if(++requests>30)return res.status(429).json({error:'MCP request budget reached; retry later'});
 try{
  if(!pending.has(key))pending.set(key,readFlareMcp(tool as Tool,network).then(data=>{cache.set(key,{at:Date.now(),data});return data;}).finally(()=>pending.delete(key)));
  const data=await pending.get(key);return res.json({source:MCP,tool,network,observedAt:new Date(cache.get(key)!.at).toISOString(),data});
 }catch{return res.status(502).json({error:'Official Flare MCP unavailable or returned an invalid response. No simulated values supplied.'});}
});
