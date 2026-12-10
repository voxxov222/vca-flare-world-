import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CITY_DISTRICTS } from './districts';
import { installSurfaces } from './photoreal';

type Item={x:number;y:number;z:number;w:number;h:number;d:number;yaw?:number;color?:number};
function batch(root:THREE.Group,items:Item[],mat:THREE.Material){
  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mat,items.length);
  const o=new THREE.Object3D(),c=new THREE.Color();
  items.forEach((b,i)=>{o.position.set(b.x,b.y,b.z);o.rotation.set(0,b.yaw||0,0);o.scale.set(b.w,b.h,b.d);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);if(b.color!==undefined)mesh.setColorAt(i,c.setHex(b.color));});
  mesh.computeBoundingSphere();mesh.receiveShadow=true;root.add(mesh);return mesh;
}
const metal=(color:number)=>new THREE.MeshStandardMaterial({color,roughness:.44,metalness:.6});
const light=(color:number)=>new THREE.MeshBasicMaterial({color});
export function createStreetLife(scene:THREE.Scene, renderer?: THREE.WebGLRenderer){
  const root=new THREE.Group();root.name='Street furniture and urban transit';scene.add(root);
  const surfaces=renderer?installSurfaces(renderer):null;
  const poles:Item[]=[],lamps:Item[]=[],bases:Item[]=[],benches:Item[]=[],rails:Item[]=[],deck:Item[]=[],markers:Item[]=[];
  const lampSpots:{x:number;y:number;z:number}[]=[];
  // Street furniture follows boulevards; keep new raised objects outside the
  // central navigation corridors and add their footprints to collision math.
  const obstacles:{x:number;z:number;radius:number;height:number}[]=[];
  for(const d of CITY_DISTRICTS){
    const dx=d.position[0],dz=d.position[2],len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len,yaw=Math.atan2(ux,uz);
    for(let t=16;t<len-d.footprintRadius-3;t+=7.5){
      for(const side of [-1,1]){
        const x=ux*t+uz*side*3.2,z=uz*t-ux*side*3.2;
        if(CITY_DISTRICTS.some(v=>Math.hypot(x-v.position[0],z-v.position[2])<v.footprintRadius+1)||obstacles.some(v=>Math.hypot(x-v.x,z-v.z)<2))continue;
        poles.push({x,y:1.9,z,w:.16,h:3.8,d:.16});
        bases.push({x,y:.13,z,w:.5,h:.26,d:.5});
        lamps.push({x,y:3.8,z,w:.75,h:.13,d:.38,yaw});
        lampSpots.push({x,y:3.65,z});
        obstacles.push({x,z,radius:.28,height:4});
      }
    }
    const x=d.spawnPoint[0],z=d.spawnPoint[2];
    markers.push({x,y:.11,z,w:1.5,h:.02,d:.06,yaw,color:d.accentHex});
  }
  // Benches on the central plaza's outer edge.
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6+.22,x=Math.cos(a)*11.7,z=Math.sin(a)*11.7;
    if(CITY_DISTRICTS.some(d=>Math.hypot(x-d.spawnPoint[0],z-d.spawnPoint[2])<4))continue;
    const yaw=-a;
    benches.push({x,y:.52,z,w:.63,h:.14,d:2.5,yaw});
    benches.push({x:x+Math.cos(a)*.26,y:.85,z:z+Math.sin(a)*.26,w:.12,h:.65,d:2.5,yaw});
    for(const off of [-.8,.8])bases.push({x:x+Math.sin(a)*off,y:.23,z:z-Math.cos(a)*off,w:.34,h:.46,d:.34});
    obstacles.push({x,z,radius:1.36,height:1.25});
  }
  const lampMat=new THREE.MeshStandardMaterial({color:0xfff1d4,emissive:0xffc98a,emissiveIntensity:0,roughness:.35,metalness:.08});
  batch(root,poles,surfaces?.metal??metal(0x8295a9));batch(root,bases,metal(0x233547));batch(root,benches,metal(0x6b8397));
  batch(root,lamps,lampMat);batch(root,markers,light(0xffffff));
  const pool:THREE.PointLight[]=[];
  for(let i=0;i<10;i++){const point=new THREE.PointLight(0xffc98a,0,16,2);point.castShadow=false;root.add(point);pool.push(point);}
  // Elevated ring transit sits beyond the playable boundary, with a moving train.
  const radius=100,segments=100;
  for(let i=0;i<segments;i++){
    const a=i/segments*Math.PI*2,x=Math.cos(a)*radius,z=Math.sin(a)*radius;
    deck.push({x,y:8,z,w:3.8,h:.55,d:6.45,yaw:-a});
    for(const off of [-1.2,1.2])rails.push({x:Math.cos(a)*(radius+off),y:8.38,z:Math.sin(a)*(radius+off),w:.10,h:.10,d:6.5,yaw:-a});
    if(i%5===0)poles.push({x,y:4,z,w:1.15,h:8,d:1.15});
  }
  batch(root,deck,metal(0x46586d));batch(root,rails,light(0x547a9b));
  batch(root,poles.slice(poles.length-segments/5),metal(0x46586d));
  const train=new THREE.Group();root.add(train);
  const shell=metal(0xd1e3ed),glass=metal(0x152a42),strip=light(0x38bdf8);
  for(let i=0;i<3;i++){
    const car=new THREE.Group();car.position.z=i*3.9-3.9;train.add(car);
    const body=new THREE.Mesh(new THREE.CapsuleGeometry(.78,2.3,6,12),shell);body.rotation.x=Math.PI/2;car.add(body);
    for(const s of [-1,1]){
      const win=new THREE.Mesh(new THREE.BoxGeometry(.10,.42,2.45),glass);win.position.set(s*.74,.20,0);car.add(win);
      const led=new THREE.Mesh(new THREE.BoxGeometry(.035,.08,2.65),strip);led.position.set(s*.78,-.27,0);car.add(led);
    }
  }
  // A distinctive plaza landmark made from concentric holographic rings.
  const landmark=new THREE.Group();landmark.position.set(0,2.2,0);root.add(landmark);
  const ringMat=new THREE.MeshStandardMaterial({color:0xb7c3cc,metalness:.72,roughness:.28});
  for(let i=0;i<3;i++){
    const ring=new THREE.Mesh(new THREE.TorusGeometry(2.6+i*.38,.038,6,64),ringMat);
    ring.rotation.set(.45+i*.55,i*.7,0);ring.position.y=1.5;landmark.add(ring);
  }
  const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.42,.78,4.4,6),new THREE.MeshStandardMaterial({color:0xc5ccd1,metalness:.62,roughness:.32,envMapIntensity:1.15}));
  shaft.position.y=0;shaft.castShadow=true;
  const tip=new THREE.Mesh(new THREE.ConeGeometry(.48,1.2,6),new THREE.MeshStandardMaterial({color:0xe7d7b8,metalness:.35,roughness:.4,emissive:0x8a5a32,emissiveIntensity:.18}));
  tip.position.y=3.1;landmark.add(shaft,tip);
  ringMat.color.set(0xb7c4ce);
  const routeMarker=new THREE.Group();root.add(routeMarker);routeMarker.visible=false;
  const targetRing=new THREE.Mesh(new THREE.RingGeometry(.45,.60,40),new THREE.MeshBasicMaterial({color:0x38bdf8,side:THREE.DoubleSide,transparent:true,opacity:.85}));
  targetRing.rotation.x=-Math.PI/2;targetRing.position.y=.13;routeMarker.add(targetRing);
  const carBody=new THREE.BoxGeometry(1.75,.48,4.1);carBody.translate(0,.55,0);
  const carCabin=new THREE.BoxGeometry(1.5,.42,1.9);carCabin.translate(0,1.0,-.15);
  const carGeo=mergeGeometries([carBody,carCabin]);
  const carMat=new THREE.MeshStandardMaterial({color:0xffffff,metalness:.62,roughness:.32,envMapIntensity:1.1});
  const carSpots:{x:number;z:number;yaw:number;color:number}[]=[];
  const nearRoad=(x:number,z:number)=>Math.hypot(x,z)<16||CITY_DISTRICTS.some(d=>{
    const dx=d.position[0],dz=d.position[2],len2=dx*dx+dz*dz;if(len2<1)return false;
    const t=THREE.MathUtils.clamp((x*dx+z*dz)/len2,0,1);return Math.hypot(x-t*dx,z-t*dz)<6.2||Math.hypot(x-d.position[0],z-d.position[2])<d.footprintRadius+3;
  });
  for(let i=0;i<36;i++){
    const a=i/36*Math.PI*2+0.2,r=36+(i%4)*11,x=Math.cos(a)*r,z=Math.sin(a)*r;
    if(nearRoad(x,z)||obstacles.some(o=>Math.hypot(x-o.x,z-o.z)<4))continue;
    carSpots.push({x,z,yaw:a+Math.PI/2,color:[0x1d242c,0xd5d8dc,0x8e1d24,0x1e3a5f,0x2c3330][i%5]});
    obstacles.push({x,z,radius:2.15,height:1.6});
  }
  if(carGeo&&carSpots.length){
    const cars=new THREE.InstancedMesh(carGeo,carMat,carSpots.length);
    const dummy=new THREE.Object3D(),tint=new THREE.Color();
    carSpots.forEach((car,i)=>{dummy.position.set(car.x,.0,car.z);dummy.rotation.y=car.yaw;dummy.updateMatrix();cars.setMatrixAt(i,dummy.matrix);cars.setColorAt(i,tint.setHex(car.color));});
    cars.castShadow=true;cars.receiveShadow=true;cars.computeBoundingSphere();root.add(cars);
  }
  const signs:readonly [string, number][] = [['Genesis Plaza',0.7],['Flare Approach',2.4],['Harbour Walk',3.8],['Capital Walk',5.3]];
  for(const [text,angle] of signs){
    const x=Math.sin(angle)*13.2,z=Math.cos(angle)*13.2;
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
    const pen=canvas.getContext('2d')!;pen.fillStyle='#163528';pen.fillRect(0,0,512,128);pen.strokeStyle='#f3efe4';pen.lineWidth=8;pen.strokeRect(10,10,492,108);
    pen.fillStyle='#f7f3e8';pen.font='bold 52px sans-serif';pen.textAlign='center';pen.fillText(text,256,82);
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.2,.55),new THREE.MeshStandardMaterial({map,roughness:.55,metalness:.04,side:THREE.DoubleSide}));
    sign.position.set(x,2.15,z);sign.lookAt(0,2.15,0);root.add(sign);
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,2.1,8),metal(0x6d7c88));pole.position.set(x,1.05,z);root.add(pole);
    obstacles.push({x,z,radius:.4,height:2.3});
  }
  function update(t:number,quality:string,target:THREE.Vector3|null,focus?:THREE.Vector3,mode?:string){
    const a=t*.095;train.position.set(Math.cos(a)*radius,9.3,Math.sin(a)*radius);train.rotation.y=-a;
    landmark.rotation.y=t*.12;
    landmark.visible=quality!=='low';
    const lit=mode==='night'?8:mode==='dusk'?3.2:0;
    lampMat.emissiveIntensity=lit>0?.9:0;
    if(focus&&quality!=='low'&&lit>0){
      const order=lampSpots.map((_,i)=>i).sort((i,j)=>{
        const da=(lampSpots[i].x-focus.x)**2+(lampSpots[i].z-focus.z)**2;
        const db=(lampSpots[j].x-focus.x)**2+(lampSpots[j].z-focus.z)**2;
        return da-db;
      });
      for(let i=0;i<pool.length;i++){
        const spot=lampSpots[order[i]];
        if(!spot){pool[i].intensity=0;continue;}
        pool[i].position.set(spot.x,spot.y,spot.z);
        pool[i].intensity=lit;
      }
    }else for(const point of pool) point.intensity=0;
    routeMarker.visible=!!target;
    if(target){routeMarker.position.set(target.x,0,target.z);const pulse=1+.12*Math.sin(t*5);targetRing.scale.setScalar(pulse);}
  }
  return {update,obstacles};
}
