import express from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import { createPublicClient, http, formatUnits, isAddress, isHex } from 'viem';
import { FLARE_NETWORKS } from '../src/domain/flareCatalog.ts';

const registry = '0xaD67FE66660Fb8dFE9d6b1b4240d8650e30F6019' as const;
const registryAbi = [{type:'function', name:'getContractAddressByName', stateMutability:'view', inputs:[{name:'name',type:'string'}],outputs:[{name:'address',type:'address'}]}] as const;
const feedAbi = [{type:'function',name:'getFeedById',stateMutability:'payable',inputs:[{name:'id',type:'bytes21'}],outputs:[{name:'value',type:'uint256'},{name:'decimals',type:'int8'},{name:'timestamp',type:'uint64'}]}] as const;
const protocols = ['FtsoV2','FdcHub','RandomNumberV2','Relay','MasterAccountController'] as const;
const pairs = ['FLR/USD','BTC/USD','ETH/USD','XRP/USD'] as const;
type Network = 'mainnet'|'coston2';
function clientFor(network:Network){
  const cfg=FLARE_NETWORKS[network];
  const override=network==='mainnet'?process.env.FLARE_MAINNET_RPC:process.env.FLARE_COSTON2_RPC;
  return createPublicClient({transport:http(override||cfg.rpcUrl,{timeout:8000,retryCount:0})});
}
async function verifiedClient(network:Network){
  const client=clientFor(network);
  if(await client.getChainId()!==FLARE_NETWORKS[network].chainId) throw new Error('RPC chain mismatch');
  return client;
}
async function resolve(client:ReturnType<typeof clientFor>,name:string){
  const address=await client.readContract({address:registry,abi:registryAbi,functionName:'getContractAddressByName',args:[name]});
  if(/^0x0{40}$/i.test(address)||!(await client.getBytecode({address}))) throw new Error('Contract unavailable');
  return address;
}
function networkOf(value:unknown):Network|null {
  return value===undefined||value==='coston2'?'coston2':value==='mainnet'?'mainnet':null;
}
const hash=(s:string)=>createHash('sha256').update(s).digest();
const limits=new Map<string,{minute:number,count:number}>();
function throttle(req:express.Request,res:express.Response,next:express.NextFunction){
  const minute=Math.floor(Date.now()/60000), key=req.ip||'unknown';
  for(const [k,v] of limits) if(v.minute<minute)limits.delete(k);
  const entry=limits.get(key);
  if(!entry&&limits.size>=5000){res.status(503).json({error:'Temporarily busy'});return;}
  const v=entry||{minute,count:0};
  if(++v.count>30){res.setHeader('Retry-After','60');res.status(429).json({error:'Rate limit exceeded'});return;}
  limits.set(key,v);next();
}
function auth(req:express.Request,res:express.Response,next:express.NextFunction){
  const secret=process.env.GENESIS_DEVELOPER_API_KEY;
  if(!secret||secret.length<32){res.status(503).json({error:'Developer API not configured'});return;}
  const provided=req.get('x-api-key')||'';
  if(provided.length>512||!timingSafeEqual(hash(secret),hash(provided))){res.status(401).json({error:'Invalid API key'});return;}
  next();
}
export const infrastructureRouter=express.Router();
infrastructureRouter.use(throttle);
infrastructureRouter.get('/status',async(req,res)=>{
  const network=networkOf(req.query.network);
  if(!network){res.status(400).json({error:'Invalid network'});return;}
  const start=Date.now();
  try{
    const client=await verifiedClient(network);
    const [block,gas]=await Promise.all([client.getBlock(),client.getGasPrice()]);
    const chainAge=Date.now()/1000-Number(block.timestamp);
    const contracts=await Promise.all(protocols.map(async name=>{
      try{return {name,address:await resolve(client,name),status:'resolved'};}
      catch{return {name,address:null,status:'unavailable'};}
    }));
    res.json({network,chainId:FLARE_NETWORKS[network].chainId,block:block.number?.toString(),blockTimestamp:Number(block.timestamp),gasGwei:formatUnits(gas,9),chainAgeSeconds:Math.round(chainAge),status:chainAge>=-30&&chainAge<120?'reachable':'stale',latencyMs:Date.now()-start,contracts,apiConfigured:!!process.env.GENESIS_DEVELOPER_API_KEY&&process.env.GENESIS_DEVELOPER_API_KEY.length>=32,checkedAt:new Date().toISOString()});
  }catch{res.status(502).json({error:'Flare RPC unavailable or chain mismatch',network});}
});
export const developerRouter=express.Router();
developerRouter.use(throttle,auth);
developerRouter.use((_req,res,next)=>{res.setHeader('Cache-Control','no-store');next();});
developerRouter.get('/network',async(req,res)=>{
  const network=networkOf(req.query.network);if(!network){res.status(400).json({error:'Invalid network'});return;}
  try{const client=await verifiedClient(network);const [block,gas]=await Promise.all([client.getBlockNumber(),client.getGasPrice()]);res.json({network,chainId:FLARE_NETWORKS[network].chainId,block:block.toString(),gasGwei:formatUnits(gas,9),fetchedAt:new Date().toISOString()});}catch{res.status(502).json({error:'RPC unavailable or chain mismatch'});}
});
developerRouter.get('/price',async(req,res)=>{
  const network=networkOf(req.query.network);const symbol=String(req.query.symbol||'FLR/USD');
  if(!network||!pairs.some(p=>p===symbol)){res.status(400).json({error:'Unsupported network or symbol'});return;}
  try{
    const client=await verifiedClient(network);const address=await resolve(client,'FtsoV2');
    const feedId=('0x01'+Buffer.from(symbol,'ascii').toString('hex')).padEnd(44,'0') as `0x${string}`;
    const {result:[value,decimals,timestamp]}=await client.simulateContract({address,abi:feedAbi,functionName:'getFeedById',args:[feedId]});
    const age=Math.floor(Date.now()/1000)-Number(timestamp);
    res.json({network,symbol,feedId,contract:address,price:formatUnits(value,decimals),rawValue:value.toString(),decimals,timestamp:Number(timestamp),stale:age>300||age< -30,source:'Flare FTSOv2'});
  }catch{res.status(502).json({error:'Price feed unavailable'});}
});
developerRouter.get('/receipt',async(req,res)=>{
  const network=networkOf(req.query.network);const tx=String(req.query.hash||'');
  if(!network||!isHex(tx)||tx.length!==66){res.status(400).json({error:'Invalid network or transaction hash'});return;}
  try{const client=await verifiedClient(network);const r=await client.getTransactionReceipt({hash:tx});res.json({network,hash:tx,status:r.status,block:r.blockNumber.toString(),from:r.from,to:r.to,gasUsed:r.gasUsed.toString(),note:'Receipt only; not proof of invoice settlement or FDC attestation'});}catch{res.status(502).json({error:'Receipt unavailable on selected network'});}
});
developerRouter.get('/balance',async(req,res)=>{
  const network=networkOf(req.query.network);const address=String(req.query.address||'');
  if(!network||!isAddress(address)){res.status(400).json({error:'Invalid network or address'});return;}
  try{const client=await verifiedClient(network);const amount=await client.getBalance({address});res.json({network,address,balance:formatUnits(amount,18),raw:amount.toString(),currency:FLARE_NETWORKS[network].nativeCurrency});}catch{res.status(502).json({error:'Balance unavailable'});}
});
