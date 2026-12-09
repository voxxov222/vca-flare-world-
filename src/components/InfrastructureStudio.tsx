import { useState } from 'react';

type Network='coston2'|'mainnet';
type Snapshot={network:Network;chainId:number;block:string;gasGwei:string;chainAgeSeconds:number;latencyMs:number;status:string;apiConfigured:boolean;checkedAt:string;contracts:{name:string;address:string|null;status:string}[]};
const services=[
  ['network','Chain ID, current block and gas price',''],
  ['price','FTSO price, raw value, timestamp and staleness','&symbol=FLR%2FUSD'],
  ['balance','Native token balance for an EVM address','&address=0xYOUR_ADDRESS'],
  ['receipt','Transaction receipt, not a settlement proof','&hash=0xYOUR_HASH'],
];
const docs=[
  ['RPC / Validator / Flare Entity','https://dev.flare.network/run-node','Node provisioning requires external hosting and operations.'],
  ['FAssets / FXRP','https://dev.flare.network/fassets','Asset integrations require separately reviewed transaction flows.'],
  ['Confidential Compute','https://dev.flare.network/fcc','Development integration; verify network availability.'],
  ['Flare developer tools','https://dev.flare.network/developers','Official API, SDK and developer resources.'],
  ['Flare MCP','https://dev.flare.network/network/guides/flare-mcp-server','External tooling; not connected by this dashboard.'],
];
export default function InfrastructureStudio(){
  const [network,setNetwork]=useState<Network>('coston2');
  const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const [endpoint,setEndpoint]=useState('network'),[query,setQuery]=useState(''),[key,setKey]=useState(''),[response,setResponse]=useState('');
  const [testing,setTesting]=useState(false);
  async function check(){
    setBusy(true);setError('');setSnapshot(null);
    try{const r=await fetch('/api/flare/infrastructure/status?network='+network);const data=await r.json();if(!r.ok)throw Error(data.error||'Unavailable');setSnapshot(data);}
    catch(e){setError(e instanceof Error?e.message:'Unavailable');}finally{setBusy(false);}
  }
  const param=endpoint==='price'?'symbol':endpoint==='balance'?'address':endpoint==='receipt'?'hash':'';
  const request='/api/v1/'+endpoint+'?network='+network+(param?'&'+param+'='+encodeURIComponent(query|| (endpoint==='price'?'FLR/USD':'')):'');
  async function test(){
    setTesting(true);setResponse('');
    try{const r=await fetch(request,{headers:{'X-API-Key':key}});const data=await r.json();setResponse('HTTP '+r.status+'\n'+JSON.stringify(data,null,2));}
    catch{setResponse('Request failed.');}finally{setTesting(false);}
  }
  return <div className="space-y-5 text-sm">
    <section className="rounded-2xl border border-sky-800 bg-[#0a1422] p-5 space-y-4">
      <h3 className="text-xl font-bold text-white">Flare Infrastructure Command Centre</h3>
      <p className="text-slate-400">Live chain identity, block freshness, latency and protocol discovery. Read-only; no node or validator is provisioned by this console.</p>
      <div className="flex flex-wrap gap-2"><select aria-label="Network" disabled={busy||testing} value={network} onChange={e=>{setNetwork(e.target.value as Network);setSnapshot(null);setResponse('');}} className="bg-slate-900 border border-slate-700 rounded p-2"><option value="coston2">Coston2 testnet</option><option value="mainnet">Flare mainnet</option></select><button disabled={busy} onClick={check} className="bg-blue-600 rounded px-4 py-2 disabled:opacity-50">{busy?'Checking…':'Check infrastructure'}</button></div>
      {error&&<p role="alert" className="text-red-300">{error}</p>}
      {snapshot&&<><div className="grid grid-cols-2 md:grid-cols-4 gap-2">{[['Chain',snapshot.chainId],['Block',snapshot.block],['Gas (gwei)',snapshot.gasGwei],['Round trip',snapshot.latencyMs+' ms'],['Block age',snapshot.chainAgeSeconds+' s'],['RPC status',snapshot.status],['Developer API',snapshot.apiConfigured?'Configured':'Disabled']].map(([label,value])=><div key={label} className="bg-slate-950 p-3 rounded"><div className="text-slate-400 text-xs">{label}</div><strong className="break-all">{value}</strong></div>)}</div>
      <div className="space-y-2">{snapshot.contracts.map(c=><div key={c.name} className="border border-slate-800 rounded p-3"><strong>{c.name}</strong><span className="ml-2 text-slate-400">{c.status}</span><div className="font-mono text-xs break-all">{c.address||'No verified address returned'}</div></div>)}</div><p className="text-xs text-slate-400">Registry resolution confirms deployed code, not operational readiness. Checked {snapshot.checkedAt}.</p></>}
    </section>
    <section className="rounded-2xl border border-slate-700 bg-[#0a1422] p-5 space-y-3">
      <h3 className="text-xl font-bold">VCA Developer API v1</h3><p className="text-slate-400">Server-configured access key, read-only Flare data, 30 requests per minute per IP. Single operator-managed key; project-specific billing and key issuance are not yet available.</p>
      {services.map(([name,desc])=><div key={name} className="border-b border-slate-800 pb-2"><code className="text-sky-300">GET /api/v1/{name}</code><p className="text-slate-400">{desc}</p></div>)}
      <a className="text-sky-300 underline" href="/api/openapi.json" target="_blank" rel="noreferrer">Open API specification</a>
      <h4 className="font-semibold">Request sandbox (uses selected real network)</h4>
      <select aria-label="API endpoint" value={endpoint} onChange={e=>{setEndpoint(e.target.value);setQuery('');setResponse('');}} className="w-full bg-slate-900 border border-slate-700 rounded p-2">{services.map(([name])=><option key={name}>{name}</option>)}</select>
      {param&&<input aria-label={param} placeholder={param==='symbol'?'FLR/USD':param==='address'?'0x wallet address':'0x transaction hash'} value={query} onChange={e=>setQuery(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded p-2"/>}
      <input aria-label="API key" type="password" autoComplete="off" placeholder="Operator-issued API key (not saved)" value={key} onChange={e=>setKey(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded p-2"/>
      <pre className="whitespace-pre-wrap break-all text-xs text-sky-300">{'curl -H "X-API-Key: $GENESIS_DEVELOPER_API_KEY" "'+location.origin+request+'"'}</pre>
      <button disabled={testing||!key} onClick={test} className="bg-blue-600 rounded px-4 py-2 disabled:opacity-50">{testing?'Requesting…':'Send request'}</button>
      {response&&<pre className="max-h-72 overflow-auto whitespace-pre-wrap bg-slate-950 rounded p-3 text-xs">{response}</pre>}
    </section>
    <div className="grid md:grid-cols-2 gap-3">{docs.map(([title,url,desc])=><a key={title} href={url} target="_blank" rel="noreferrer" className="block p-4 rounded-xl border border-slate-700 hover:border-sky-400"><strong>{title}</strong><p className="text-slate-400 text-xs">{desc}</p></a>)}</div>
  </div>;
}
