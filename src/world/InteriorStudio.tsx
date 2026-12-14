import TouchNavigation from '../components/TouchNavigation';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getDistrictMeta } from './districts';
import { createHumanAvatar,type HumanAppearance } from './humanAvatar';
import { OFFICE_SLOTS,OFFICE_ITEMS,ITEM_LABELS,normalizeLayout,defaultLayout,interiorMove,interiorBlocked,type OfficeLayout,type OfficeItem } from './officeLayout';
import type { DistrictId,AIAgentWorker } from '../domain/types';
type Props={district:DistrictId;project?:{name:string;category:string;url:string};agents?:AIAgentWorker[];appearance:HumanAppearance;suit:string;accent:string;paused:boolean;onExit:()=>void;onServices:()=>void;quality:'mobile'|'low'|'medium'|'high'|'ultra'|'cinematic'};
type Controls={x:number;z:number};
const mat=(color:number|string,roughness=.65,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
function box(parent:THREE.Object3D,m:THREE.Material,x:number,y:number,z:number,w:number,h:number,d:number){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
function sign(parent:THREE.Object3D,label:string,sub:string,x:number,y:number,z:number){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=256;const ctx=canvas.getContext('2d')!;
 ctx.fillStyle='#102233';ctx.fillRect(0,0,1024,256);ctx.fillStyle='#e7f1f6';ctx.font='bold 65px sans-serif';ctx.textAlign='center';ctx.fillText(label,512,109,950);ctx.font='34px sans-serif';ctx.fillStyle='#93cae9';ctx.fillText(sub,512,180,940);
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(4.3,1.08),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}
function dispose(root:THREE.Object3D){const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>(),textures=new Set<THREE.Texture>();root.traverse(o=>{if(o instanceof THREE.Mesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){materials.add(m);for(const v of Object.values(m))if(v instanceof THREE.Texture)textures.add(v);}}});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());}
function furniture(parent:THREE.Group,item:OfficeItem,x:number,z:number,theme:string){
 if(item==='empty')return;
 const g=new THREE.Group();g.position.set(x,0,z);parent.add(g);
 const wood=mat(theme==='walnut'?0x835e43:0x6c7a85,.62),metal=mat(0x3a444e,.38,.6),fabric=mat(0x526675,.95),screen=mat(0x132f43,.25),glass=new THREE.MeshBasicMaterial({color:0x70b4dc});
 const desk=(w:number,d:number)=>{box(g,wood,0,.82,0,w,.10,d);for(const xx of [-w*.4,w*.4])for(const zz of [-d*.36,d*.36])box(g,metal,xx,.4,zz,.075,.8,.075);};
 const chair=(xx:number,zz:number)=>{box(g,fabric,xx,.48,zz,.48,.12,.48);box(g,fabric,xx,.78,zz+.22,.48,.55,.10);box(g,metal,xx,.25,zz,.09,.4,.09);box(g,metal,xx,.08,zz,.58,.06,.10);};
 if(item==='desk'){desk(1.9,.9);box(g,screen,0,1.19,-.14,.78,.48,.08);box(g,glass,0,1.19,-.091,.69,.39,.015);box(g,metal,0,.97,-.12,.08,.24,.08);box(g,metal,0,.90,.20,.48,.025,.16);chair(0,1);}
 if(item==='conference'){desk(2.7,1.35);for(const xx of [-.85,0,.85]){chair(xx,1.05);const c=new THREE.Group();c.position.set(xx,0,-1.05);c.rotation.y=Math.PI;box(c,fabric,0,.48,0,.45,.12,.45);box(c,fabric,0,.77,.22,.45,.5,.1);box(c,metal,0,.25,0,.08,.4,.08);g.add(c);}}
 if(item==='sofa'){box(g,fabric,0,.32,0,2.6,.52,.83);box(g,fabric,0,.79,-.33,2.6,.62,.22);for(const xx of [-1.23,1.23])box(g,fabric,xx,.59,0,.18,.38,.82);for(const xx of [-.75,0,.75])box(g,mat(0x8398a3,.98),xx,.62,.04,.72,.10,.60);}
 if(item==='plant'){const pot=new THREE.Mesh(new THREE.CylinderGeometry(.38,.27,.54,20),mat(0xc5c9c7,.85));pot.position.y=.27;g.add(pot);const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.04,.07,1.38,8),mat(0x655345,.95));trunk.position.y=1.05;g.add(trunk);const leaf=mat(0x4e7946,.9);for(let i=0;i<9;i++){const a=i*2.4,m=new THREE.Mesh(new THREE.SphereGeometry(.35,12,10),leaf);m.scale.set(1,.65,.9);m.position.set(Math.cos(a)*.31,1.45+i*.085,Math.sin(a)*.31);g.add(m);}}
 if(item==='server'){box(g,metal,0,1,0,.85,2,.80);for(let i=0;i<12;i++){box(g,screen,0,.15+i*.145,.416,.73,.11,.025);box(g,glass,-.25,.15+i*.145,.44,.035,.025,.025);}}
 if(item==='display'){box(g,metal,0,1.05,0,1.8,1.95,.20);box(g,screen,0,1.25,.12,1.6,1.2,.04);for(let i=0;i<5;i++)box(g,glass,-.55+i*.27,.78+(i%3)*.12,.15,.18,.1+(i%3)*.22,.015);}
}
function stored(district:string,floor:number){try{return normalizeLayout(JSON.parse(localStorage.getItem('vca_office_'+district+'_'+floor)||'null'),floor);}catch{return defaultLayout(floor);}}
export default function InteriorStudio(props:Props){
 const mount=useRef<HTMLDivElement>(null),controls=useRef<Controls>({x:0,z:0}),look=useRef({x:0,y:0}),state=useRef(props);state.current=props;
 const officeKey=props.project?'project_'+encodeURIComponent(props.project.url):props.district;
 const floors=props.district==='hq'&&!props.project?['Grand lobby','Executive offices','AI workforce','Boardroom','Market intelligence','Newsroom','Sky lounge']:['Lobby','Office','Operations'];
 const [floor,setFloor]=useState(0),[layout,setLayout]=useState<OfficeLayout>(()=>stored(officeKey,0)),[edit,setEdit]=useState(false),[cameraMode,setCameraMode]=useState<'first'|'third'>('third');
 const [near,setNear]=useState(false);const layoutRef=useRef(layout),cameraRef=useRef(cameraMode);layoutRef.current=layout;cameraRef.current=cameraMode;
 const district=getDistrictMeta(props.district);const label=props.project?.name||district?.shortName||'Genesis';
 const [travel,setTravel]=useState<{from:number;to:number}|null>(null);const liftTimer=useRef<number|null>(null);
 useEffect(()=>()=>{if(liftTimer.current!==null)window.clearTimeout(liftTimer.current);},[]);
 function changeFloor(f:number){if(f===floor||f<0||f>=floors.length||liftTimer.current!==null)return;controls.current={x:0,z:0};setTravel({from:floor,to:f});liftTimer.current=window.setTimeout(()=>{setFloor(f);setLayout(stored(officeKey,f));setNear(false);setTravel(null);liftTimer.current=null;},Math.min(2200,650+Math.abs(f-floor)*240));}
 function save(next:OfficeLayout){setLayout(next);try{localStorage.setItem('vca_office_'+officeKey+'_'+floor,JSON.stringify(next));}catch{}}
 useEffect(()=>{
  const el=mount.current;if(!el)return;
  const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,state.current.quality==='cinematic'||state.current.quality==='ultra'?2:state.current.quality==='low'||state.current.quality==='mobile'?1:1.5));renderer.setSize(el.clientWidth||1,el.clientHeight||1);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;renderer.shadowMap.enabled=state.current.quality!=='low'&&state.current.quality!=='mobile';renderer.shadowMap.type=THREE.PCFSoftShadowMap;el.appendChild(renderer.domElement);
  const scene=new THREE.Scene();scene.background=new THREE.Color(0xa8bfd0);const pmrem=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pmrem.fromScene(room,.04);scene.environment=env.texture;room.dispose();pmrem.dispose();
  const camera=new THREE.PerspectiveCamera(60,1,.08,110);
  scene.add(new THREE.HemisphereLight(0xe7f4ff,0x8e8b85,2.1));
  const key=new THREE.DirectionalLight(0xfff0d5,2.1);key.position.set(-6,9,7);key.castShadow=renderer.shadowMap.enabled;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-13;key.shadow.camera.right=13;key.shadow.camera.top=13;key.shadow.camera.bottom=-13;key.shadow.normalBias=.03;scene.add(key);
  const shell=new THREE.Group(),items=new THREE.Group();scene.add(shell,items);
  const wall=mat(layoutRef.current.wall,.88),floorMat=mat(layoutRef.current.floor,.68,.1),trim=mat(0x536775,.43,.6),ceiling=mat(0xe5e9e9,.9),light=new THREE.MeshBasicMaterial({color:0xfff7e7});
  box(shell,floorMat,0,-.13,0,22,.26,18);
  for(const x of [-11,11])box(shell,wall,x,2.35,0,.22,4.7,18);
  box(shell,wall,0,2.35,-9,22,4.7,.22);
  box(shell,wall,0,2.35,9,22,4.7,.22);
  // Panoramic window bands use a layered city image constructed from geometry, not a downloaded asset.
  const view=mat(0x87a9bf,.9);const sky=box(shell,view,0,2.5,-8.85,20.7,3.5,.04);
  for(let i=0;i<19;i++){const x=-9.6+i*1.05,h=1.1+((i*17)%13)*.12;box(shell,mat(i%3===0?0x526d82:0x6f8b9e,.65),x,.8+h*.5,-8.77,.83,h,.06);for(let j=0;j<Math.floor(h/.25);j++)box(shell,trim,x,.87+j*.25,-8.72,.64,.025,.03);}
  for(let i=-5;i<=5;i++)box(shell,trim,i*2,2.52,-8.65,.095,3.75,.1);
  box(shell,trim,0,.74,-8.65,21,.12,.15);box(shell,trim,0,4.27,-8.65,21,.12,.15);
  box(shell,ceiling,0,4.72,0,22,.18,18);
  for(const x of [-7,0,7])for(const z of [-5,0,5])box(shell,light,x,4.60,z,2.5,.035,.30);
  for(const x of [-10.8,10.8])box(shell,trim,x,.12,0,.08,.24,17.7);
  for(const z of [-8.8,8.8])box(shell,trim,0,.12,z,21.7,.24,.08);
  const reception=new THREE.Group();reception.userData.action='services';shell.add(reception);
  box(reception,mat(0x394d5a,.52),0,.6,-7.35,4.6,1.2,1.4);box(reception,mat(0xd8dedf,.32),0,1.23,-7.35,4.8,.12,1.55);
  box(reception,mat(0x192d3c,.4),0,1.54,-7.45,.65,.44,.10);
  sign(reception,label.toUpperCase(),floors[floor].toUpperCase()+'  /  BUSINESS SERVICES',0,3.53,-7.95);
  const exit=new THREE.Group();exit.userData.action='exit';shell.add(exit);box(exit,trim,0,1.55,8.83,2.5,3.1,.16);
  const exitSign=sign(exit,'CITY EXIT','RETURN OUTSIDE',0,3.55,8.77);exitSign.rotation.y=Math.PI;
  const elevator=new THREE.Group();elevator.userData.action='elevator';shell.add(elevator);box(elevator,trim,10.76,1.6,6,.12,3.2,2.1);
  const eSign=sign(elevator,'ELEVATOR','SELECT NEXT FLOOR',10.63,3.8,6);eSign.scale.setScalar(.53);eSign.rotation.y=-Math.PI/2;
  const avatar=createHumanAvatar(0x38bdf8,undefined,state.current.appearance);avatar.group.position.set(0,0,5.7);scene.add(avatar.group);
  const staff=createHumanAvatar(0x789bb6,undefined,{skin:'#9c6d51',hair:'#2b2624',hairStyle:'short',outfit:'business'});staff.group.position.set(1.6,0,-8.1);staff.group.rotation.y=Math.PI;scene.add(staff.group);
  const workers=new THREE.Group();scene.add(workers);
  let rosterKey='';
  let currentLayout:OfficeLayout|null=null,lastAppearance='',yaw=0,pitch=.12,walk=0,raf=0,last=performance.now(),drag=false,moved=false,px=0,py=0,lastNear=false;
  const keys=new Set<string>(),ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
  const clear=()=>{keys.clear();controls.current={x:0,z:0};look.current={x:0,y:0};drag=false;activePointer=null;};
  const down=(e:KeyboardEvent)=>{if(state.current.paused||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLButtonElement)return;if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();keys.add(e.code);}if(e.code==='KeyE'&&!e.repeat&&lastNear)state.current.onServices();};
  const up=(e:KeyboardEvent)=>keys.delete(e.code);
  let activePointer:number|null=null;
  const pointerDown=(e:PointerEvent)=>{if(state.current.paused||e.button!==0||activePointer!==null)return;activePointer=e.pointerId;drag=true;moved=false;px=e.clientX;py=e.clientY;renderer.domElement.setPointerCapture?.(e.pointerId);};
  const pointerMove=(e:PointerEvent)=>{if(!drag||activePointer!==e.pointerId||state.current.paused)return;const dx=e.clientX-px,dy=e.clientY-py;if(Math.abs(dx)+Math.abs(dy)>2)moved=true;px=e.clientX;py=e.clientY;yaw-=dx*.006;pitch=THREE.MathUtils.clamp(pitch+dy*.004,-.35,.4);};
  const pointerUp=(e:PointerEvent)=>{if(!drag||activePointer!==e.pointerId)return;drag=false;activePointer=null;if(moved||state.current.paused)return;const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects([reception,exit,elevator],true)[0];let target:THREE.Object3D|null=hit?.object||null;while(target&&!target.userData.action)target=target.parent;if(target?.userData.action==='services')state.current.onServices();if(target?.userData.action==='exit')state.current.onExit();if(target?.userData.action==='elevator')changeFloor((floor+1)%floors.length);};
  const resize=()=>{const w=el.clientWidth||1,h=el.clientHeight||1;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();};resize();window.addEventListener('resize',resize);window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',clear);renderer.domElement.addEventListener('pointerdown',pointerDown);renderer.domElement.addEventListener('pointermove',pointerMove);renderer.domElement.addEventListener('pointerup',pointerUp);renderer.domElement.addEventListener('pointercancel',clear);renderer.domElement.style.touchAction='none';
  function tick(){raf=requestAnimationFrame(tick);const now=performance.now(),dt=Math.min(.05,(now-last)/1000);last=now;const p=state.current;
   if(currentLayout!==layoutRef.current){currentLayout=layoutRef.current;if(interiorBlocked(avatar.group.position.x,avatar.group.position.z,currentLayout)){avatar.group.position.x=0;avatar.group.position.z=5.7;}dispose(items);items.clear();wall.color.set(currentLayout.wall);floorMat.color.set(currentLayout.floor);floorMat.roughness=currentLayout.theme==='marble'?.26:.76;floorMat.metalness=currentLayout.theme==='slate'?.18:.06;OFFICE_SLOTS.forEach((s,i)=>furniture(items,currentLayout!.slots[i],s.x,s.z,currentLayout!.theme));}
   const roster=p.district==='hq'&&!p.project?(p.agents||[]).filter(a=>!a.citizen?.workplace||a.citizen.workplace==='hq').slice(0,6):[];const rk=roster.map(a=>a.id+a.name+a.avatarAccent).join('|');
   if(rk!==rosterKey){rosterKey=rk;dispose(workers);workers.clear();roster.forEach((a,i)=>{const npc=createHumanAvatar(0x789bb6);npc.group.position.set(i%2===0?-3.8:3.8,0,-4+Math.floor(i/2)*4);npc.group.rotation.y=i%2===0?Math.PI/2:-Math.PI/2;workers.add(npc.group);sign(npc.group,a.name,'AI WORKER',0,2.1,0).scale.setScalar(.32);});}
   const ap=JSON.stringify([p.appearance,p.suit,p.accent]);if(ap!==lastAppearance){avatar.applyAppearance(p.appearance);avatar.obsidianMat.color.set(p.suit);avatar.accentMat.color.set(p.accent);lastAppearance=ap;}
   let speed=0;if(!p.paused){yaw-=look.current.x*.006;pitch=THREE.MathUtils.clamp(pitch+look.current.y*.004,-.35,.4);look.current={x:0,y:0};const f=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'))+controls.current.z,r=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))+controls.current.x,len=Math.hypot(f,r);if(len>.01){const vx=(-Math.sin(yaw)*f+Math.cos(yaw)*r)/len*Math.min(1,len)*3.8*dt,vz=(-Math.cos(yaw)*f-Math.sin(yaw)*r)/len*Math.min(1,len)*3.8*dt;const pos=avatar.group.position,next=interiorMove(pos.x,pos.z,vx,vz,layoutRef.current);speed=Math.hypot(next.x-pos.x,next.z-pos.z)/Math.max(dt,.001);walk+=speed*dt;pos.x=next.x;pos.z=next.z;avatar.group.rotation.y=Math.atan2(-vx,-vz);}}else clear();
   avatar.animate(Math.sin(walk*5)*.48*Math.min(1,speed/3),speed/3,now/1000);staff.animate(0,0,now/1000);
   const pos=avatar.group.position,close=Math.hypot(pos.x,pos.z+6.2)<3.1;if(close!==lastNear){lastNear=close;setNear(close);}
   if(cameraRef.current==='first'){avatar.group.visible=false;camera.position.set(pos.x,1.62,pos.z);camera.lookAt(pos.x-Math.sin(yaw)*5,1.62-pitch*4,pos.z-Math.cos(yaw)*5);}
   else{avatar.group.visible=true;const desired=new THREE.Vector3(THREE.MathUtils.clamp(pos.x+Math.sin(yaw)*3.7,-10.6,10.6),2.45+pitch,THREE.MathUtils.clamp(pos.z+Math.cos(yaw)*3.7,-8.6,8.6));camera.position.lerp(desired,1-Math.exp(-dt*12));camera.lookAt(pos.x,1.28,pos.z);}
   renderer.render(scene,camera);
  }
  camera.position.set(0,2.45,8.5);tick();
  return()=>{cancelAnimationFrame(raf);window.removeEventListener('resize',resize);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',clear);renderer.domElement.removeEventListener('pointerdown',pointerDown);renderer.domElement.removeEventListener('pointermove',pointerMove);renderer.domElement.removeEventListener('pointerup',pointerUp);renderer.domElement.removeEventListener('pointercancel',clear);dispose(scene);env.dispose();renderer.dispose();renderer.domElement.remove();};
 },[props.district,floor,label]);
 return <div className="fixed inset-0 z-[25] bg-slate-950 text-white"><div ref={mount} className="absolute inset-0"/><div className="absolute top-3 left-3 right-3 flex flex-wrap items-center gap-2 bg-slate-950/85 border border-slate-600 rounded-xl p-3"><div className="mr-auto"><strong>{props.project?props.project.name+' · Project suite':district?.name||label}</strong><div className="text-xs text-slate-400">{floor+1} · {floors[floor]}</div></div><button className="bg-blue-700 rounded px-3 py-2 text-xs" onClick={props.onServices}>Business services</button><button className="bg-slate-700 rounded px-3 py-2 text-xs" onClick={()=>setCameraMode(v=>v==='first'?'third':'first')}>Camera: {cameraMode}</button><button className="bg-slate-700 rounded px-3 py-2 text-xs" onClick={()=>setEdit(v=>!v)}>Customize office</button><button className="bg-slate-700 rounded px-3 py-2 text-xs" onClick={props.onExit}>Exit building</button><label className="text-xs">Elevator <select className="bg-slate-900 p-2 rounded" value={floor} onChange={e=>changeFloor(Number(e.target.value))}>{floors.map((name,i)=><option key={name} value={i}>{i+1} · {name}</option>)}</select></label></div>
 <div className="absolute bottom-4 left-4 right-4 pointer-events-none"><TouchNavigation disabled={props.paused||edit||!!travel} onMove={(x,z)=>{controls.current={x,z};}} onLook={(dx,dy)=>{look.current.x+=dx;look.current.y+=dy;}} onInteract={props.onServices}/></div>
 <div className="absolute bottom-36 left-1/2 -translate-x-1/2 bg-slate-950/70 rounded p-2 text-xs pointer-events-none">{near?'E / Use · Business services':'WASD / joystick · Drag to look'}</div>
 {travel&&<div role="status" className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/95"><div className="w-72 rounded-xl border border-slate-500 bg-slate-900 p-6 text-center"><p className="text-xs text-cyan-300">VCA EXPRESS ELEVATOR</p><div className="my-4 flex h-36 overflow-hidden rounded border border-slate-500"><div className="w-1/2 bg-gradient-to-r from-slate-700 to-slate-400 border-r border-slate-950"/><div className="w-1/2 bg-gradient-to-l from-slate-700 to-slate-400"/></div><strong>{travel.from+1} → {travel.to+1}</strong><p className="text-sm">Travelling to {floors[travel.to]}</p></div></div>}
 {edit&&<aside className="absolute top-28 right-3 bottom-20 w-[min(310px,85vw)] overflow-y-auto bg-slate-950/95 border border-slate-600 rounded-xl p-4 space-y-3"><h3 className="font-bold">Office design studio</h3><p className="text-xs text-slate-400">Saved locally per building and floor. Fixed slots keep central aisles accessible.</p><label className="block text-xs">Surface finish<select className="block w-full bg-slate-800 p-2 rounded" value={layout.theme} onChange={e=>save({...layout,theme:e.target.value as OfficeLayout['theme']})}><option value="marble">Polished stone</option><option value="walnut">Walnut</option><option value="slate">Slate</option></select></label><label className="flex justify-between text-xs">Walls<input type="color" value={layout.wall} onChange={e=>save({...layout,wall:e.target.value})}/></label><label className="flex justify-between text-xs">Floor<input type="color" value={layout.floor} onChange={e=>save({...layout,floor:e.target.value})}/></label>{OFFICE_SLOTS.map((s,i)=><label key={i} className="block text-xs">{s.x<0?'West':'East'} · {i<2?'North':i<4?'Centre':'South'}<select className="block w-full bg-slate-800 p-2 rounded" value={layout.slots[i]} onChange={e=>save({...layout,slots:layout.slots.map((v,j)=>j===i?e.target.value as OfficeItem:v)})}>{OFFICE_ITEMS.map(item=><option key={item} value={item}>{ITEM_LABELS[item]}</option>)}</select></label>)}<button className="text-sky-300 text-xs" onClick={()=>save(defaultLayout(floor))}>Restore default layout</button></aside>}</div>;
}
