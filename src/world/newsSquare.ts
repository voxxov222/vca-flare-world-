import * as THREE from 'three';
export type NewsItem={title:string;url:string;source:string;date?:string};
export type NewsFeed={items:NewsItem[];fetchedAt:string;officialStatus:string;socialStatus:string};
export function createNewsSquare(scene:THREE.Scene,onOpen:()=>void){
 const root=new THREE.Group();root.name='Genesis News Square';scene.add(root);
 const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;const ctx=canvas.getContext('2d')!;
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 const screenMat=new THREE.MeshBasicMaterial({map:texture,toneMapped:false});
 const steel=new THREE.MeshStandardMaterial({color:0x253849,metalness:.65,roughness:.42});
 const obstacles:{x:number;z:number;radius:number;height:number}[]=[];
 const clickables:THREE.Object3D[]=[];
 // Back-to-back plaza media towers: outside the central 10.8 m plaza.
 for(const side of [-1,1]){
  const x=side*12.5,z=-3.5,group=new THREE.Group();group.position.set(x,0,z);group.rotation.y=side*Math.PI/2;group.userData.newsSquare=true;root.add(group);clickables.push(group);
  const plinth=new THREE.Mesh(new THREE.BoxGeometry(2.1,.32,1.7),steel);plinth.position.y=.16;group.add(plinth);
  const pole=new THREE.Mesh(new THREE.BoxGeometry(.44,4.8,.44),steel);pole.position.y=2.4;group.add(pole);
  const frame=new THREE.Mesh(new THREE.BoxGeometry(7.2,4.2,.35),steel);frame.position.y=6;group.add(frame);
  for(const dir of [-1,1]){const screen=new THREE.Mesh(new THREE.PlaneGeometry(7,3.94),screenMat);screen.rotation.y=dir===1?0:Math.PI;screen.position.set(0,6,dir*.19);group.add(screen);}
  obstacles.push({x,z,radius:1.2,height:4.8});
 }
 let feed:NewsFeed|null=null,loading=false,disposed=false,next=0,index=-1,lastSlot=-1;const controller=new AbortController();
 function draw(item:NewsItem|undefined){
  ctx.fillStyle='#071321';ctx.fillRect(0,0,1280,720);ctx.fillStyle='#e52f53';ctx.fillRect(0,0,1280,88);ctx.fillStyle='white';ctx.font='bold 44px sans-serif';ctx.fillText('VCA  /  FLARE NEWSROOM',38,58);ctx.fillStyle='#a8c9e1';ctx.font='30px sans-serif';ctx.fillText(item?.source||'OFFICIAL NETWORK UPDATES',42,155);
  ctx.fillStyle='#f3f7fb';ctx.font='bold 60px sans-serif';let y=246,line='';
  for(const word of (item?.title||'News feed unavailable or loading').split(/\s+/)){const next=line?line+' '+word:word;if(ctx.measureText(next).width>1180&&line){ctx.fillText(line,42,y);y+=78;line=word;if(y>570)break;}else line=next;}
  if(y<=570)ctx.fillText(line,42,y,1180);
  ctx.fillStyle='#132d42';ctx.fillRect(0,620,1280,100);ctx.fillStyle='#b7d6ed';ctx.font='30px sans-serif';ctx.fillText('TAP SCREEN TO READ  •  SOURCE-LINKED HEADLINES',42,682);texture.needsUpdate=true;
 }
 draw(undefined);
 async function refresh(){
  if(loading||disposed)return;loading=true;try{const r=await fetch('/api/newsroom/headlines',{signal:controller.signal});if(!r.ok)throw Error('feed');const data=await r.json();if(!disposed&&Array.isArray(data.items)){feed=data;lastSlot=-1;}}catch{if(!disposed&&!feed)draw(undefined);}finally{loading=false;}
 }
 function update(elapsed:number){
  if(elapsed>=next){next=elapsed+900;void refresh();}
  const slot=Math.floor(elapsed/12);if(slot!==lastSlot){lastSlot=slot;index=feed?.items.length?slot%feed.items.length:-1;draw(index>=0?feed?.items[index]:undefined);}
 }
 return {obstacles,clickables,update,open:onOpen,dispose(){disposed=true;controller.abort();texture.dispose();screenMat.dispose();steel.dispose();root.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});root.removeFromParent();}};
}
