import * as THREE from 'three';
import { CITY_DISTRICTS } from './districts';
import { citizenProfile, hashId } from '../domain/citizenLogic';
import type { AIAgentWorker, AgentTask } from '../domain/types';
import { blocked, type Obstacle } from './movement';

type Station={group:THREE.Group;screen:THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>;key:string;id:string};
function screenTexture(agent:AIAgentWorker,tasks:readonly AgentTask[]){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=320;
  const c=canvas.getContext('2d')!;
  c.fillStyle='#091525';c.fillRect(0,0,512,320);
  c.fillStyle=agent.avatarAccent||'#38bdf8';c.fillRect(0,0,512,9);
  c.font='bold 22px monospace';c.fillText('VCA / AGENT TERMINAL',20,40);
  c.fillStyle='#f4f8ff';c.font='bold 34px sans-serif';c.fillText(agent.name,20,90,472);
  c.font='22px sans-serif';c.fillStyle='#a5bed6';c.fillText(agent.roleTitle,20,124,472);
  const list=tasks.filter(t=>t.agentId===agent.id);
  c.fillStyle='#38bdf8';c.fillText('RECORDED TASKS: '+list.length,20,170);
  c.fillStyle='#d7e5f5';c.fillText(list[0]?.title||'Awaiting founder assignment',20,208,472);
  c.fillText(list[0]?.status||'Ready for instructions',20,240,472);
  c.fillStyle='#85a4bd';c.font='18px monospace';c.fillText('CLICK TO OPEN WORKSPACE',20,295);
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;return tex;
}
export function createAgentWorkstations(scene:THREE.Scene,obstacles:Obstacle[]){
  const root=new THREE.Group();root.name='Interactive AI workstations';scene.add(root);
  const stations=new Map<string,Station>();const occupied=new Map<string,Obstacle>();
  const metal=new THREE.MeshStandardMaterial({color:0x56697c,metalness:.7,roughness:.34});
  const shell=new THREE.MeshStandardMaterial({color:0x101e30,metalness:.45,roughness:.38});
  function release(s:Station){
    s.screen.material.map?.dispose();s.screen.material.dispose();
    s.group.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});
    s.group.removeFromParent();
    const obstacle=occupied.get(s.id);if(obstacle){const i=obstacles.indexOf(obstacle);if(i>=0)obstacles.splice(i,1);occupied.delete(s.id);}
  }
  function sync(agents:readonly AIAgentWorker[],tasks:readonly AgentTask[]){
    const ids=new Set(agents.slice(0,20).map(a=>a.id));
    for(const [id,s] of stations)if(!ids.has(id)){release(s);stations.delete(id);}
    for(const agent of agents.slice(0,20)){
      const district=CITY_DISTRICTS.find(d=>d.id===citizenProfile(agent).workplace)||CITY_DISTRICTS.find(d=>d.id==='hq')!;
      const recent=tasks.find(t=>t.agentId===agent.id);
      const key=JSON.stringify([district.id,agent.name,agent.roleTitle,agent.avatarAccent,tasks.filter(t=>t.agentId===agent.id).length,recent?.title,recent?.status]);
      let station=stations.get(agent.id);
      if(station&&station.group.userData.workplace!==district.id){release(station);stations.delete(agent.id);station=undefined;}
      if(!station){
        const base=hashId(agent.id)%24;let location:{x:number;z:number}|undefined;
        for(let i=0;i<48;i++){
          const a=(base+i)*Math.PI/12,r=4+Math.floor(i/24)*3;
          const x=district.spawnPoint[0]+Math.cos(a)*r,z=district.spawnPoint[2]+Math.sin(a)*r;
          if(!blocked(x,z,obstacles,95,1.35)&&Math.hypot(x-district.spawnPoint[0],z-district.spawnPoint[2])>3){location={x,z};break;}
        }
        if(!location)continue;
        const group=new THREE.Group();group.position.set(location.x,0,location.z);group.rotation.y=Math.atan2(-location.x,-location.z);group.userData.agentId=agent.id;group.userData.workplace=district.id;
        const mesh=(w:number,h:number,d:number,y:number,mat:THREE.Material,z=0)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(0,y,z);group.add(m);return m;};
        mesh(1.5,.16,.95,.08,metal);mesh(.75,.96,.65,.64,shell);mesh(1.55,.12,.85,1.15,metal);mesh(1.34,.86,.13,1.73,shell,-.16);
        const screen=new THREE.Mesh(new THREE.PlaneGeometry(1.22,.76),new THREE.MeshBasicMaterial({map:screenTexture(agent,tasks)}));screen.position.set(0,1.73,-.085);group.add(screen);
        mesh(.85,.045,.32,1.235,shell,.21);
        root.add(group);
        const obstacle={...location,radius:.9,height:2.2};obstacles.push(obstacle);occupied.set(agent.id,obstacle);
        station={group,screen,key,id:agent.id};stations.set(agent.id,station);
      }else if(station.key!==key){station.screen.material.map?.dispose();station.screen.material.map=screenTexture(agent,tasks);station.screen.material.needsUpdate=true;station.key=key;}
    }
  }
  return {sync,clickables:()=>Array.from(stations.values(),s=>s.group),dispose:()=>{stations.forEach(release);stations.clear();metal.dispose();shell.dispose();root.removeFromParent();}};
}
