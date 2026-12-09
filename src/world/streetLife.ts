import * as THREE from 'three';
import { CITY_DISTRICTS } from './districts';

type Item={x:number;y:number;z:number;w:number;h:number;d:number;yaw?:number;color?:number};
function batch(root:THREE.Group,items:Item[],mat:THREE.Material){
  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mat,items.length);
  const o=new THREE.Object3D(),c=new THREE.Color();
  items.forEach((b,i)=>{o.position.set(b.x,b.y,b.z);o.rotation.set(0,b.yaw||0,0);o.scale.set(b.w,b.h,b.d);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);if(b.color!==undefined)mesh.setColorAt(i,c.setHex(b.color));});
  mesh.computeBoundingSphere();mesh.receiveShadow=true;root.add(mesh);return mesh;
}
const metal=(color:number)=>new THREE.MeshStandardMaterial({color,roughness:.44,metalness:.6});
const light=(color:number)=>new THREE.MeshBasicMaterial({color});
export function createStreetLife(scene:THREE.Scene){
  const root=new THREE.Group();root.name='Street furniture and urban transit';scene.add(root);
  const poles:Item[]=[],lamps:Item[]=[],bases:Item[]=[],benches:Item[]=[],rails:Item[]=[],deck:Item[]=[],markers:Item[]=[];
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
        lamps.push({x,y:3.8,z,w:.75,h:.13,d:.38,yaw,color:d.accentHex});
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
  batch(root,poles,metal(0x8295a9));batch(root,bases,metal(0x233547));batch(root,benches,metal(0x6b8397));
  batch(root,lamps,light(0xffffff));batch(root,markers,light(0xffffff));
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
  const landmark=new THREE.Group();landmark.position.set(0,5.5,0);root.add(landmark);
  const ringMat=new THREE.MeshBasicMaterial({color:0x38bdf8,transparent:true,opacity:.72});
  for(let i=0;i<3;i++){
    const ring=new THREE.Mesh(new THREE.TorusGeometry(2.6+i*.38,.038,6,64),ringMat);
    ring.rotation.set(.45+i*.55,i*.7,0);landmark.add(ring);
  }
  const crystal=new THREE.Mesh(new THREE.IcosahedronGeometry(1.1,1),new THREE.MeshStandardMaterial({color:0xdc2626,emissive:0x871b2b,emissiveIntensity:.8,metalness:.8,roughness:.2,wireframe:true}));landmark.add(crystal);
  const routeMarker=new THREE.Group();root.add(routeMarker);routeMarker.visible=false;
  const targetRing=new THREE.Mesh(new THREE.RingGeometry(.45,.60,40),new THREE.MeshBasicMaterial({color:0x38bdf8,side:THREE.DoubleSide,transparent:true,opacity:.85}));
  targetRing.rotation.x=-Math.PI/2;targetRing.position.y=.13;routeMarker.add(targetRing);
  function update(t:number,quality:string,target:THREE.Vector3|null){
    const a=t*.095;train.position.set(Math.cos(a)*radius,9.3,Math.sin(a)*radius);train.rotation.y=-a;
    landmark.rotation.y=t*.24;crystal.rotation.x=t*.32;
    landmark.visible=quality!=='low';
    routeMarker.visible=!!target;
    if(target){routeMarker.position.set(target.x,0,target.z);const pulse=1+.12*Math.sin(t*5);targetRing.scale.setScalar(pulse);}
  }
  return {update,obstacles};
}
