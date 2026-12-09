import * as THREE from 'three';
import projects from './projects.json';

export const stops = [
  { name: 'Flare Network', category: 'Network', url: 'https://flare.network/' },
  ...projects.slice().sort((a, b) => a.category.localeCompare(b.category, 'en') || a.name.localeCompare(b.name, 'en')),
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
  scene.add(train);
  train.position.copy(points[0]);
  let cursor = 0, goal = 0;
  return {
    board(stop: number) { goal = stop < 1 ? stop+1 : stop+3; },
    step(dt: number, camera: THREE.PerspectiveCamera) {
      const dir = Math.sign(goal - cursor);
      const next = dir > 0 ? Math.floor(cursor)+1 : Math.ceil(cursor)-1;
      if (!dir) return true;
      const prev = next-dir, length = points[next].distanceTo(points[prev]);
      const speed = Math.max(12, Math.min(900, Math.abs(goal-cursor)*22));
      cursor += dir*Math.min(Math.abs(next-cursor), dt*speed/length);
      if (Math.abs(cursor-next)<0.00001) cursor=next;
      train.position.lerpVectors(points[prev],points[next],Math.abs(cursor-prev));
      const dx = (points[next].x-points[prev].x)/length, dz = (points[next].z-points[prev].z)/length;
      train.rotation.y = Math.atan2(dx,dz);
      camera.position.set(train.position.x-dx*8+dz*3,14,train.position.z-dz*8-dx*3);
      camera.lookAt(train.position.x+dx*4,10,train.position.z+dz*4);
      return cursor===goal;
    },
    exit(stop: number) { const p = station(stop); return p.set(p.x-1,0,p.z); },
  };
}
