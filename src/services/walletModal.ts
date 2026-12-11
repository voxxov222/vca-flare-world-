import {FLARE_NETWORKS} from '../domain/flareCatalog';

type ChainId=14|114;
type NetworkConfig={id:ChainId;chainNamespace:'eip155';caipNetworkId:`eip155:${ChainId}`;name:string;nativeCurrency:{name:string;symbol:string;decimals:18};rpcUrls:{default:{http:string[]}};blockExplorers:{default:{name:string;url:string}};testnet:boolean};
type Account={address?:string;isConnected?:boolean};
type NetState={chainId?:number|string};
type Modal={open:(opts?:{view:'Connect'|'Account'|'Networks'})=>Promise<void>;close:()=>Promise<void>;disconnect:()=>Promise<void>;switchNetwork:(n:NetworkConfig)=>Promise<void>;subscribeAccount:(fn:(s:Account)=>void)=>()=>void;subscribeNetwork:(fn:(s:NetState)=>void)=>()=>void;getAddress:()=>string|undefined;getIsConnectedState:()=>boolean;getChainId:()=>number|string|undefined};
type Sdk={WagmiAdapter:new (options:{projectId:string;networks:NetworkConfig[]})=>unknown;createAppKit:(options:Record<string,unknown>)=>Modal};
export const walletProjectId=String(import.meta.env.VITE_WALLETCONNECT_PROJECT_ID||'').trim();
export const walletConnectConfigured=/^[a-f0-9]{32}$/i.test(walletProjectId);
export const walletNetworks:NetworkConfig[]=(['mainnet','coston2'] as const).map(key=>{const n=FLARE_NETWORKS[key];return {id:n.chainId as ChainId,chainNamespace:'eip155',caipNetworkId:('eip155:'+n.chainId) as `eip155:${ChainId}`,name:n.name,nativeCurrency:{name:n.nativeCurrency,symbol:n.nativeCurrency,decimals:18},rpcUrls:{default:{http:[n.rpcUrl]}},blockExplorers:{default:{name:'Flare Explorer',url:n.explorerUrl}},testnet:key==='coston2'};});
let singleton:Promise<Modal>|null=null;
// Official Reown CDN distribution, pinned to the version in its published example.
// Lazy-load only on an explicit wallet action; existing injected wallet path remains available.
const SDK_URL='https://cdn.jsdelivr.net/npm/@reown/appkit-cdn@1.8.24/dist/appkit.js';
export function getWalletModal(){
 if(!walletConnectConfigured)return Promise.reject(new Error('WalletConnect project is not configured.'));
 if(singleton)return singleton;
 singleton=(async()=>{
  const sdk=await import(/* @vite-ignore */ SDK_URL) as Sdk;
  const adapter=new sdk.WagmiAdapter({networks:walletNetworks,projectId:walletProjectId});
  return sdk.createAppKit({adapters:[adapter],networks:walletNetworks,defaultNetwork:walletNetworks[1],projectId:walletProjectId,
   metadata:{name:'VCA Genesis',description:'Verified Card Authority — Flare World',url:window.location.origin,icons:[window.location.origin+'/vca-wallet-icon.svg']},
   themeMode:'dark',themeVariables:{'--w3m-accent':'#4da4f7','--w3m-border-radius-master':'3px','--w3m-z-index':10000},
   features:{analytics:false,email:false,socials:false,onramp:false,swaps:false,send:false},
   enableWalletConnect:true,enableInjected:true,enableEIP6963:true,enableCoinbase:false});
 })().catch(e=>{singleton=null;throw e;});
 return singleton;
}
