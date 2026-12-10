import * as THREE from 'three';
import { CITY_DISTRICTS } from './districts';
import { stops,districtForStop } from './skytrain';
import logos from './projectLogos.json';

type Logo={name:string;url:string;sha256:string;source:string};
export function projectLogo(name:string):Logo|undefined{
 const key=name.normalize('NFKD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
 return (logos as Record<string,Logo>)[key];
}
export function createProjectDirectories(scene:THREE.Scene){
 const root=new THREE.Group();root.name='Project office directories';scene.add(root);
 const controller=new AbortController();
 let disposed=false;
 const boards:CBoard[]=[];
 type CBoard={canvas:HTMLCanvasElement;ctx:CanvasRenderingContext2D;texture:THREE.CanvasTexture;group:THREE.Group;ids:number[];index:number;last:number};
 const material=new THREE.MeshStandardMaterial({color:0x152a3d,roughness:.5,metalness:.55});
 const clickables:THREE.Object3D[]=[];
 const obstacles:{x:number;z:number;radius:number;height:number}[]=[];
 function paint(b:CBoard,id:number){
  const p=stops[id],logo=projectLogo(p.name);
  b.group.userData.projectIndex=id;
  b.ctx.fillStyle='#0b192a';b.ctx.fillRect(0,0,1024,384);b.ctx.fillStyle='#ff4c68';b.ctx.fillRect(0,0,1024,12);
  b.ctx.fillStyle='#a8cde9';b.ctx.font='bold 28px sans-serif';b.ctx.fillText('FLARE PROJECT DIRECTORY',35,64);
  b.ctx.fillStyle='#ffffff';b.ctx.font='bold 58px sans-serif';b.ctx.fillText(p.name,35,180,logo?740:950);
  b.ctx.fillStyle='#b2ccdf';b.ctx.font='30px sans-serif';b.ctx.fillText(p.category,35,240,950);b.ctx.fillText('ENTER OFFICE SUITE  ›',35,321,950);b.texture.needsUpdate=true;
  if(!logo)return;
  void (async()=>{try{
   const res=await fetch(logo.url,{signal:controller.signal,referrerPolicy:'no-referrer'});if(!res.ok)return;
   const bytes=await res.arrayBuffer();if(bytes.byteLength>262144||!crypto.subtle)return;
   const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
   if(digest!==logo.sha256||disposed||b.group.userData.projectIndex!==id)return;
   const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/webp'}));
   try{if(!disposed&&b.group.userData.projectIndex===id){b.ctx.drawImage(bitmap,820,110,154,154);b.texture.needsUpdate=true;}}finally{bitmap.close();}
  }catch{/* Readable name remains if a logo is unavailable. */}})();
 }
 for(const district of CITY_DISTRICTS){
  const ids=stops.map((_,i)=>i).filter(i=>districtForStop(i).id===district.id);
  if(!ids.length)continue;
  const dir=new THREE.Vector3(-district.position[0],0,-district.position[2]).normalize();
  const x=district.position[0]+dir.x*(district.footprintRadius+1.6)+dir.z*3.4;
  const z=district.position[2]+dir.z*(district.footprintRadius+1.6)-dir.x*3.4;
  const group=new THREE.Group();group.position.set(x,0,z);group.rotation.y=Math.atan2(dir.x,dir.z);root.add(group);
  const pole=new THREE.Mesh(new THREE.BoxGeometry(.17,2.7,.2),material);pole.position.y=1.35;group.add(pole);
  const frame=new THREE.Mesh(new THREE.BoxGeometry(4,1.55,.18),material);frame.position.y=2.85;group.add(frame);
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=384;const ctx=canvas.getContext('2d')!;
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const screen=new THREE.Mesh(new THREE.PlaneGeometry(3.85,1.44),new THREE.MeshBasicMaterial({map:texture,toneMapped:false}));screen.position.set(0,2.85,.101);group.add(screen);
  const board={canvas,ctx,texture,group,ids,index:0,last:0};boards.push(board);paint(board,ids[0]);clickables.push(group);obstacles.push({x,z,radius:.32,height:2.1});
 }
 return {clickables,obstacles,update(elapsed:number){for(const b of boards){if(elapsed-b.last<10)continue;b.last=elapsed;b.index=(b.index+1)%b.ids.length;paint(b,b.ids[b.index]);}},dispose(){disposed=true;controller.abort();root.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();if(o.material!==material)(o.material as THREE.Material).dispose();}});material.dispose();boards.forEach(b=>b.texture.dispose());root.removeFromParent();}};
}
