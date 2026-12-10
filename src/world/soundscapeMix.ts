// Original audio policy. Values are linear gain, not decibels.
export const AUDIO_MIX={ambience:.6,traffic:.15,train:.55,crowd:.45} as const;
export function clampGain(value:number){return Number.isFinite(value)?Math.max(0,Math.min(1,value)):0;}
export function soundTargets(input:{enabled:boolean;volume:number;speed:number;riding:boolean;cab:boolean;night:boolean;rain:boolean;duck:number;ambience:number;traffic:number;train:number}){
 const master=input.enabled?clampGain(input.volume):0;
 const motion=input.riding?clampGain(input.speed/12):0;
 const duck=clampGain(input.duck),outside=input.riding?(input.cab?.22:.60):1;
 const ambience=clampGain(input.ambience)*outside*duck;
 return {master,wind:ambience*(input.rain?.09:input.night?.043:.06),city:ambience*(input.night?.012:.025),traffic:clampGain(input.traffic)*outside*duck*.038,rolling:input.riding?motion*clampGain(input.train)*duck*(input.cab?.13:.09):0};
}
// Crossfade the end into the beginning and shorten the buffer by the overlap.
// The loop starts with the end of the source and joins its beginning smoothly.
export function seamlessChannel(source:Float32Array,overlap:number){
 const n=source.length,k=Math.min(Math.max(0,Math.floor(overlap)),Math.floor(n/4));
 if(k<2)return source.slice();
 const out=source.slice(0,n-k);
 for(let i=0;i<k;i++){const t=i/(k-1),w=t*t*(3-2*t);out[i]=source[n-k+i]*(1-w)+source[i]*w;}
 return out;
}
