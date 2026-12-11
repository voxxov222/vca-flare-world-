import {useEffect,useRef,useState} from 'react';
import {getWalletModal,walletConnectConfigured} from '../services/walletModal';
import {formatEther,isAddress} from 'viem';
import {FLARE_NETWORKS} from '../domain/flareCatalog';

type Provider={request:(args:{method:string;params?:unknown[]})=>Promise<unknown>;on?:(event:string,fn:(value:unknown)=>void)=>void;removeListener?:(event:string,fn:(value:unknown)=>void)=>void};
type Choice={id:string;name:string;provider:Provider};
function isProvider(p:unknown):p is Provider{return !!p&&typeof (p as Provider).request==='function';}
function firstAccount(value:unknown){return Array.isArray(value)&&typeof value[0]==='string'&&isAddress(value[0])?value[0]:'';}
function chainNumber(value:unknown){return typeof value==='string'&&/^0x[0-9a-f]+$/i.test(value)?Number.parseInt(value,16):0;}
function InjectedWalletConnection(){
 const [choices,setChoices]=useState<Choice[]>([]),[choice,setChoice]=useState<Choice|null>(null),[address,setAddress]=useState(''),[chain,setChain]=useState(0),[balance,setBalance]=useState(''),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const current=useRef<Provider|null>(null),generation=useRef(0),operation=useRef(false);
 useEffect(()=>{
  const announce=(event:Event)=>{const d=(event as CustomEvent).detail;if(!d||!isProvider(d.provider)||typeof d.info?.uuid!=='string'||typeof d.info?.name!=='string')return;setChoices(old=>old.some(c=>c.provider===d.provider)?old: [...old.filter(c=>c.id!==d.info.uuid),{id:d.info.uuid,name:d.info.name.slice(0,80),provider:d.provider}]);};
  window.addEventListener('eip6963:announceProvider',announce);window.dispatchEvent(new Event('eip6963:requestProvider'));
  const injected=(window as Window&{ethereum?:Provider}).ethereum;
  if(isProvider(injected))setChoices(old=>old.some(c=>c.provider===injected)?old:[...old,{id:'injected',name:'Browser wallet',provider:injected}]);
  return()=>window.removeEventListener('eip6963:announceProvider',announce);
 },[]);
 useEffect(()=>{
  if(!choice)return;const p=choice.provider;
  const accounts=(v:unknown)=>{if(current.current!==p)return;generation.current++;setAddress(firstAccount(v));setBalance('');};
  const network=(v:unknown)=>{if(current.current!==p)return;generation.current++;setChain(chainNumber(v));setBalance('');};
  const disconnected=()=>{if(current.current===p){generation.current++;current.current=null;setChoice(null);setAddress('');setChain(0);setBalance('');}};
  p.on?.('accountsChanged',accounts);p.on?.('chainChanged',network);p.on?.('disconnect',disconnected);
  // Reconcile any event that happened before listeners were attached.
  const g=generation.current;
  void Promise.all([p.request({method:'eth_accounts'}),p.request({method:'eth_chainId'})]).then(([a,c])=>{if(current.current===p&&generation.current===g){setAddress(firstAccount(a));setChain(chainNumber(c));}}).catch(()=>{});
  return()=>{p.removeListener?.('accountsChanged',accounts);p.removeListener?.('chainChanged',network);p.removeListener?.('disconnect',disconnected);};
 },[choice]);
 useEffect(()=>{
  if(!choice||!address||(chain!==14&&chain!==114))return;
  const p=choice.provider,g=generation.current;let disposed=false;
  const refresh=async()=>{try{const value=await p.request({method:'eth_getBalance',params:[address,'latest']});if(typeof value!=='string'||!/^0x[0-9a-f]+$/i.test(value))throw Error('Invalid balance');if(!disposed&&current.current===p&&generation.current===g)setBalance(formatEther(BigInt(value)));}catch{if(!disposed&&generation.current===g)setBalance('Unavailable');}};
  void refresh();const interval=window.setInterval(refresh,30000);return()=>{disposed=true;window.clearInterval(interval);};
 },[choice,address,chain]);
 async function connect(c:Choice){
  if(operation.current)return;operation.current=true;setBusy(true);setError('');
  try{const a=firstAccount(await c.provider.request({method:'eth_requestAccounts'}));if(!a)throw Error('No account selected.');const n=chainNumber(await c.provider.request({method:'eth_chainId'}));generation.current++;current.current=c.provider;setChoice(c);setAddress(a);setChain(n);setBalance('');}catch(e){setError(e instanceof Error?e.message:'Wallet connection rejected or unavailable.');}finally{operation.current=false;setBusy(false);}
 }
 async function switchNetwork(id:'mainnet'|'coston2'){
  if(!choice||operation.current)return;const p=choice.provider,n=FLARE_NETWORKS[id],hex='0x'+n.chainId.toString(16);operation.current=true;setBusy(true);setError('');
  try{try{await p.request({method:'wallet_switchEthereumChain',params:[{chainId:hex}]});}catch(e){if((e as {code?:number})?.code!==4902)throw e;await p.request({method:'wallet_addEthereumChain',params:[{chainId:hex,chainName:n.name,nativeCurrency:{name:n.nativeCurrency,symbol:n.nativeCurrency,decimals:18},rpcUrls:[n.rpcUrl],blockExplorerUrls:[n.explorerUrl]}]});await p.request({method:'wallet_switchEthereumChain',params:[{chainId:hex}]});}
   const actual=chainNumber(await p.request({method:'eth_chainId'}));if(actual!==n.chainId)throw Error('Wallet did not switch to the requested network.');if(current.current===p){generation.current++;setChain(actual);setBalance('');}
  }catch(e){setError(e instanceof Error?e.message:'Network switch rejected.');}finally{operation.current=false;setBusy(false);}
 }
 const disconnect=()=>{generation.current++;current.current=null;setChoice(null);setAddress('');setChain(0);setBalance('');setError('');};
 const network=chain===14?FLARE_NETWORKS.mainnet:chain===114?FLARE_NETWORKS.coston2:null;
 return <div className="relative"><button type="button" aria-expanded={open} onClick={()=>setOpen(v=>!v)} className="rounded-lg border border-sky-500 bg-slate-950/95 px-3 py-2 text-xs font-bold">{address?address.slice(0,6)+'…'+address.slice(-4):'Connect Wallet'}</button>
 {open&&<section aria-label="Wallet connection" className="absolute right-0 mt-2 w-[min(310px,88vw)] max-h-[55dvh] overflow-y-auto rounded-xl border border-slate-600 bg-slate-950 p-4 text-xs space-y-3 select-text shadow-xl">
 <div className="flex justify-between"><strong className="text-sm">VCA Wallet</strong><button onClick={()=>setOpen(false)} aria-label="Close wallet">✕</button></div>
 {!address&&<><p>Connect an existing EVM wallet. No signature or payment is requested by connecting.</p>{choices.map(c=><button key={c.id} type="button" disabled={busy} className="block w-full rounded bg-blue-800 px-3 py-2" onClick={()=>void connect(c)}>{c.name}</button>)}{!choices.length&&<p className="text-slate-300">No injected wallet detected. Open this site in a compatible wallet's in-app browser or install a trusted browser wallet. QR pairing is not configured.</p>}</>}
 {choice&&address&&<><p>{choice.name}</p><p className="break-all font-mono">{address}</p><p>{network?.name||('Unsupported network '+chain)}</p><p className="text-lg font-semibold">{balance||'—'} {network?.nativeCurrency||''}</p>{network&&<a className="underline text-sky-300" target="_blank" rel="noopener noreferrer" href={network.explorerUrl+'/address/'+address}>View address on explorer</a>}<div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={()=>void switchNetwork('coston2')} className="rounded bg-slate-800 px-2 py-2">Coston2 testnet</button><button type="button" disabled={busy} onClick={()=>void switchNetwork('mainnet')} className="rounded bg-slate-800 px-2 py-2">Flare Mainnet</button></div><button type="button" disabled={busy} onClick={disconnect} className="underline">Disconnect from VCA</button><p className="text-slate-400">Disconnect clears this app's session; revoke site permissions in your wallet if desired. Connected is not a verified corporate credential.</p></>}
 {error&&<p role="alert" className="text-amber-300 break-words">{error}</p>}<p className="text-slate-500">Non-custodial. VCA never requests your recovery phrase or private key.</p></section>}</div>;
}

export default function WalletConnection(){
 const [address,setAddress]=useState(''),[chain,setChain]=useState<number|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[fallback,setFallback]=useState(false);
 const modalRef=useRef<Awaited<ReturnType<typeof getWalletModal>>|null>(null),unsubRef=useRef<(()=>void)[]>([]),alive=useRef(false),pending=useRef(false);
 function attach(modal:Awaited<ReturnType<typeof getWalletModal>>){
  if(modalRef.current===modal)return;
  unsubRef.current.forEach(fn=>fn());unsubRef.current=[];
  modalRef.current=modal;
  const onAccount=(s:{address?:string;isConnected?:boolean})=>{
   if(!alive.current)return;
   const connected=s.isConnected===true&&typeof s.address==='string'&&isAddress(s.address);
   setAddress(connected?s.address!:'');
   try{if(connected)localStorage.setItem('vca_wallet_restore','1');else localStorage.removeItem('vca_wallet_restore');}catch{}
  };
  const onNetwork=(s:{chainId?:number|string})=>{
   if(!alive.current)return;
   const id=typeof s.chainId==='string'?Number(s.chainId.split(':').pop()):s.chainId;
   setChain(Number.isSafeInteger(id)?Number(id):null);
  };
  unsubRef.current=[modal.subscribeAccount(onAccount),modal.subscribeNetwork(onNetwork)].filter(fn=>typeof fn==='function');
  onAccount({address:modal.getAddress(),isConnected:modal.getIsConnectedState()});onNetwork({chainId:modal.getChainId()});
 }
 useEffect(()=>{
  alive.current=true;
  let restore=false;try{restore=localStorage.getItem('vca_wallet_restore')==='1';}catch{}
  if(walletConnectConfigured&&restore)void getWalletModal().then(m=>{if(alive.current)attach(m);}).catch(()=>{if(alive.current)setError('Wallet session could not be restored. Select Connect Wallet to retry.');});
  return()=>{alive.current=false;unsubRef.current.forEach(fn=>fn());unsubRef.current=[];modalRef.current=null;};
 },[]);
 async function openWallet(){
  if(pending.current)return;pending.current=true;setBusy(true);setError('');
  try{const m=await getWalletModal();if(!alive.current)return;attach(m);await m.open({view:m.getIsConnectedState()?'Account':'Connect'});}
  catch{if(alive.current)setError('Wallet directory unavailable. Retry, or use an installed browser wallet.');}
  finally{pending.current=false;if(alive.current)setBusy(false);}
 }
 if(!walletConnectConfigured||fallback)return <InjectedWalletConnection/>;
 return <div className="relative">
  <button type="button" disabled={busy} onClick={()=>void openWallet()} className="rounded-lg border border-sky-500 bg-slate-950/95 px-3 py-2 text-xs font-bold disabled:opacity-60">{busy?'Opening wallets…':address?address.slice(0,6)+'…'+address.slice(-4):'Connect Wallet'}{address&&chain!==null?<span className="ml-2 text-sky-300">{chain===14?'FLR':chain===114?'C2FLR':'Switch network'}</span>:null}</button>
  {error&&<div role="alert" className="absolute right-0 mt-2 w-[min(280px,85vw)] bg-slate-950 rounded-xl border border-amber-600 p-3 text-xs space-y-2"><p>{error}</p><button onClick={()=>{setFallback(true);setError('');}} className="underline text-sky-300">Use installed wallet</button><button onClick={()=>setError('')} className="ml-3 underline">Dismiss</button></div>}
 </div>;
}
