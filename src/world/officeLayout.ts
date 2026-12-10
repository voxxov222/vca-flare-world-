export const OFFICE_ITEMS=['empty','desk','sofa','conference','plant','server','display'] as const;
export type OfficeItem=typeof OFFICE_ITEMS[number];
export type OfficeTheme='marble'|'walnut'|'slate';
export type OfficeLayout={theme:OfficeTheme;wall:string;floor:string;slots:OfficeItem[]};
export const OFFICE_SLOTS=[{x:-7,z:-5},{x:7,z:-5},{x:-7,z:0},{x:7,z:0},{x:-7,z:5},{x:7,z:5}] as const;
export const ITEM_LABELS:Record<OfficeItem,string>={empty:'Empty',desk:'Workstation',sofa:'Lounge sofa',conference:'Meeting table',plant:'Indoor tree',server:'Server cabinet',display:'Display wall'};
export const ITEM_RADIUS:Record<OfficeItem,number>={empty:0,desk:1.75,sofa:1.65,conference:2.1,plant:.65,server:.7,display:1.25};
export function defaultLayout(floor:number):OfficeLayout{
 return floor===0?{theme:'marble',wall:'#e4e9ed',floor:'#b5bfc4',slots:['sofa','plant','desk','display','plant','sofa']}:
 floor===1?{theme:'walnut',wall:'#dce5ed',floor:'#8b7461',slots:['desk','desk','conference','sofa','plant','display']}:
 {theme:'slate',wall:'#9aaab6',floor:'#657382',slots:['server','server','desk','desk','conference','display']};
}
export function normalizeLayout(value:unknown,floor:number):OfficeLayout{
 const base=defaultLayout(floor),v=(value&&typeof value==='object'?value:{}) as Partial<OfficeLayout>;
 const hex=(x:unknown,f:string)=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x)?x:f;
 return {theme:v.theme==='marble'||v.theme==='walnut'||v.theme==='slate'?v.theme:base.theme,wall:hex(v.wall,base.wall),floor:hex(v.floor,base.floor),slots:OFFICE_SLOTS.map((_,i)=>OFFICE_ITEMS.includes(v.slots?.[i] as OfficeItem)?v.slots![i]:base.slots[i])};
}
export function interiorBlocked(x:number,z:number,layout:OfficeLayout){
 if(Math.abs(x)>10.45||Math.abs(z)>8.45)return true;
 // Reception/service counter is fixed at the back, outside the central aisle.
 if(z<-6.35&&Math.abs(x)<2.8)return true;
 return OFFICE_SLOTS.some((s,i)=>layout.slots[i]!=='empty'&&Math.hypot(x-s.x,z-s.z)<ITEM_RADIUS[layout.slots[i]]+.28);
}
export function interiorMove(x:number,z:number,dx:number,dz:number,layout:OfficeLayout){
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.18));dx/=n;dz/=n;
 for(let i=0;i<n;i++){if(!interiorBlocked(x+dx,z+dz,layout)){x+=dx;z+=dz;}else{if(!interiorBlocked(x+dx,z,layout))x+=dx;if(!interiorBlocked(x,z+dz,layout))z+=dz;}}
 return {x,z};
}
