import * as THREE from 'three';
import projects from './projects.json';

export const stops = [
  { name: 'Flare Network', category: 'Network', url: 'https://flare.network/' },
  { name:'HP/Mana Nodes', category:'Flare infrastructure', url:'https://flare.builders/validators/NodeID-4YtvwPgc578pqKhHoYtP4VTKVejXg7JBF' },
  ...projects.filter(p=>p.name.replace(/[^a-z0-9]/gi,'').toLowerCase()!=='hpmananodes').sort((a, b) => a.category.localeCompare(b.category, 'en') || a.name.localeCompare(b.name, 'en')),
];
export const station = (i: number) => {
  if (i === 0) return new THREE.Vector3(0, 9, -14);
  const angle = (i - 1) * Math.PI / 16;
  const radius = 98 + (i - 1) * 0.38;
  return new THREE.Vector3(Math.sin(angle) * radius, 9, -Math.cos(angle) * radius);
};
export function createSkytrain(scene: THREE.Scene) {
  const points = [new THREE.Vector3(0, 9, 14), ...stops.map((_, i) => station(i))];
  // Approach the outer line beside the Flare tower.
  points.splice(2, 0, new THREE.Vector3(18, 9, -20), new THREE.Vector3(18, 9, -47));
  const steel = new THREE.MeshStandardMaterial({color: 0x536878, metalness: 0.64, roughness: 0.4});
  const transform = new THREE.Object3D();
  const box = new THREE.BoxGeometry();
  const batch = (count: number, material: THREE.MeshStandardMaterial) => {
    const mesh = new THREE.InstancedMesh(box, material, count);
    scene.add(mesh);
    return mesh;
  };
  const tracks = batch(points.length - 1, steel);
  const decks = batch(points.length, steel);
  const pillars = batch(points.length, steel);
  const facades = batch(stops.length - 1, new THREE.MeshStandardMaterial({metalness: 0.38, roughness: 0.35}));
  const wallCanvas=document.createElement('canvas');wallCanvas.width=256;wallCanvas.height=384;
  const pen=wallCanvas.getContext('2d')!;
  pen.fillStyle='#aaa49b';pen.fillRect(0,0,256,384);
  for(let i=0;i<10000;i++){
    pen.fillStyle=i%2?'rgba(22,19,17,.12)':'rgba(255,255,244,.14)';
    pen.fillRect((i*117+i*i)%256,(i*173+Math.floor(i/17))%384,1,2);
  }
  for(let y=0;y<384;y+=48){
    pen.fillStyle='#716e68';pen.fillRect(0,y,256,2);
    for(let x=8;x<256;x+=32){
      pen.fillStyle='#504e4b';pen.fillRect(x,y+7,24,31);
      const glass=pen.createLinearGradient(0,y+8,0,y+35);glass.addColorStop(0,'#a7bcc6');glass.addColorStop(.48,'#657d89');glass.addColorStop(.52,'#41565f');glass.addColorStop(1,'#52656e');
      pen.fillStyle=glass;pen.fillRect(x+2,y+8,20,26);
      pen.fillStyle='#b7b4ac';pen.fillRect(x,y+36,24,2);
    }
  }
  const walls=new THREE.CanvasTexture(wallCanvas);walls.colorSpace=THREE.SRGBColorSpace;
  facades.material.map=walls;facades.material.bumpMap=walls;facades.material.bumpScale=.055;
  facades.receiveShadow=true;facades.castShadow=true;decks.receiveShadow=true;tracks.castShadow=true;
  const roofs = batch(stops.length - 1, steel);
  const set = (mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, w: number, h: number, d: number, angle = 0) => {
    transform.position.set(x,y,z);
    transform.scale.set(w,h,d);
    transform.rotation.y = angle;
    transform.updateMatrix();
    mesh.setMatrixAt(i, transform.matrix);
  };
  points.forEach((p,i) => {
    set(decks,i,p.x,8.55,p.z,5,0.48,5);
    set(pillars,i,p.x+1.7,4.3,p.z,0.55,8.5,0.8);
    const q = points[i+1];
    if (q) set(tracks,i,(p.x+q.x)/2,8.7,(p.z+q.z)/2,1.6,0.48,p.distanceTo(q),Math.atan2(q.x-p.x,q.z-p.z));
  });
  const colors = [0x345776,0x635779,0x547367,0x835e55,0x596b86];
  stops.slice(1).forEach((_,i) => {
    const p = station(i+1);
    const angle = i*Math.PI/16;
    const x = p.x+Math.sin(angle)*4.6, z = p.z-Math.cos(angle)*4.6;
    const height = 6+(i*7%11);
    set(facades,i,x,height/2,z,6,height,4, -angle);
    facades.setColorAt(i,new THREE.Color(colors[i%colors.length]));
    set(roofs,i,x,height,z,6.5,0.36,4.5,-angle);
  });
  const train = new THREE.Group();
  function car(w:number,h:number,d:number,y:number,color:number) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,metalness:0.45,roughness:0.3}));
    mesh.position.y=y;
    train.add(mesh);
  }
  car(2,0.78,5.4,0.4,0xc2cdd8);
  car(1.88,0.86,5.1,1.2,0x1c475d);
  car(2,0.18,5.35,1.72,0xdf405d);
  const trim = new THREE.MeshStandardMaterial({color:0x9fabb0,metalness:.72,roughness:.32});
  const lamp = new THREE.MeshStandardMaterial({color:0xffefcc,emissive:0xffdea4,emissiveIntensity:2});
  function detail(x:number,y:number,z:number,w:number,h:number,d:number,material:THREE.Material) {
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);mesh.position.set(x,y,z);train.add(mesh);
  }
  for(const side of [-1,1]){
    for(let z=-2.25;z<=2.25;z+=.75)detail(side*.96,1.2,z,.07,.85,.065,trim);
    detail(side*.98,.76,0,.05,.06,5.1,lamp);
    detail(side*.65,.46,2.72,.36,.16,.04,lamp);
    detail(side*.65,.46,-2.72,.36,.16,.04,lamp);
  }
  train.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true;}});
  scene.add(train);
  train.position.copy(points[0]);
  const metres=[0];
  for(let i=1;i<points.length;i++)metres.push(metres[i-1]+points[i].distanceTo(points[i-1]));
  let travelled=0,goal=0,segment=0,velocity=0;
  const facing=new THREE.Vector3(),eye=new THREE.Vector3();
  return {
    board(stop:number){goal=metres[stop===0?1:stop+3];},
    get speed(){return velocity/18;},
    get position(){return train.position;},
    step(dt:number,camera:THREE.PerspectiveCamera,skip:boolean,windowSeat:boolean){
      const remaining=goal-travelled,dir=Math.sign(remaining);
      const target=Math.min(18,Math.sqrt(2*4*Math.abs(remaining)));
      velocity=THREE.MathUtils.damp(velocity,target,1.5,dt);
      travelled=skip?goal:travelled+dir*Math.min(Math.abs(remaining),Math.max(.4,velocity)*dt);
      while(segment<points.length-2&&metres[segment+1]<travelled)segment++;
      while(segment>0&&metres[segment]>travelled)segment--;
      const start=points[segment],end=points[segment+1];
      train.position.lerpVectors(start,end,(travelled-metres[segment])/(metres[segment+1]-metres[segment]));
      facing.subVectors(end,start).normalize().multiplyScalar(dir||1);
      train.rotation.y=Math.atan2(facing.x,facing.z);
      const pos=train.position;
      if(windowSeat){
        eye.set(pos.x+facing.x*2.85, pos.y+1.45,pos.z+facing.z*2.85);
        camera.position.copy(eye);camera.lookAt(eye.x+facing.x*12,eye.y-.5,eye.z+facing.z*12);
      }else{
        eye.set(pos.x-facing.x*8+facing.z*3,pos.y+4.3,pos.z-facing.z*8-facing.x*3);
        camera.position.lerp(eye,1-Math.exp(-6*dt));camera.lookAt(pos.x+facing.x*2,pos.y+1,pos.z+facing.z*2);
      }
      if(travelled===goal){velocity=0;return true;}return false;
    },
    exit(stop: number) { const p = station(stop); return p.set(p.x-1,0,p.z); },
  };
}
