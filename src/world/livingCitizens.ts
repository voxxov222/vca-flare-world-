import * as THREE from 'three';
import type { AIAgentWorker } from '../domain/types';
import { activityAt, citizenProfile, cityMinute, findCitizenPath, freePoint, hashId } from '../domain/citizenLogic';
import { CITY_DISTRICTS } from './districts';
import { moveWithCollision, dampAngle, type Obstacle, type Point2 } from './movement';

type Body={group:THREE.Group;leftLeg:THREE.Object3D;rightLeg:THREE.Object3D;arms:THREE.Object3D[];accentMat:THREE.MeshStandardMaterial;animate?:(swing:number,stride:number,time:number)=>void};
type Resident={body:Body;label:THREE.Sprite;labelKey:string;route:Point2[];state:string;stride:number;phase:number;goal:Point2;profileKey:string;retryAt:number};
function labelTexture(name:string,activity:string){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
  const c=canvas.getContext('2d')!;
  c.fillStyle='rgba(5,15,28,.92)';c.fillRect(0,0,512,128);
  c.strokeStyle='#38bdf8';c.lineWidth=3;c.strokeRect(2,2,508,124);
  c.fillStyle='#f2f8ff';c.font='bold 35px sans-serif';c.textAlign='center';c.fillText(name,256,48,480);
  c.fillStyle='#8acfff';c.font='26px sans-serif';c.fillText(activity,256,94,480);
  const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function release(r:Resident){
  const gs=new Set<THREE.BufferGeometry>(),ms=new Set<THREE.Material>();
  r.body.group.traverse(o=>{if(o instanceof THREE.Mesh){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])ms.add(m);}});
  gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());
  r.label.material.map?.dispose();r.label.material.dispose();r.body.group.removeFromParent();
}
export function createLivingCitizens(scene:THREE.Scene,makeBody:(accent:number)=>Body,obstacles:readonly Obstacle[]){
  const residents=new Map<string,Resident>();const root=new THREE.Group();root.name='Local AI workforce simulation';scene.add(root);
  let lastPlan=-100;
  function sync(agents:readonly AIAgentWorker[],elapsed:number,dt:number,lighting:'day'|'dusk'|'night',quality:string,player:THREE.Vector3){
    const roster=agents.slice(0,20),ids=new Set(roster.map(a=>a.id));
    for(const [id,r] of residents)if(!ids.has(id)){release(r);residents.delete(id);}
    // Limit expensive route searches to one resident per update.
    let canPlan=elapsed-lastPlan>.12;
    const minute=cityMinute(elapsed,lighting);
    for(const agent of roster){
      const profile=citizenProfile(agent),hash=hashId(agent.id),angle=(hash%360)*Math.PI/180;
      const district=CITY_DISTRICTS.find(d=>d.id===profile.workplace)??CITY_DISTRICTS.find(d=>d.id==='hq')!;
      const work=freePoint({x:district.spawnPoint[0]+Math.cos(angle)*2.5,z:district.spawnPoint[2]+Math.sin(angle)*2.5},obstacles);
      const activity=agent.status==='Working'?'Working':activityAt(minute,profile.schedule,hash%40-20);
      const goal=activity==='At work'||activity==='Working'?work:activity==='On break'?freePoint({x:Math.cos(angle)*8,z:Math.sin(angle)*8},obstacles):freePoint({x:Math.cos(angle)*58,z:Math.sin(angle)*58},obstacles);
      const color=/^#[0-9a-f]{6}$/i.test(agent.avatarAccent??'')?parseInt(agent.avatarAccent!.slice(1),16):0x38bdf8;
      let r=residents.get(agent.id);
      if(!r){
        const body=makeBody(color);body.group.position.set(work.x,0,work.z);body.group.userData.agentId=agent.id;
        const label=new THREE.Sprite(new THREE.SpriteMaterial({map:labelTexture(agent.name,activity),depthWrite:false}));
        label.position.y=2.24;label.scale.set(2.8,.7,1);body.group.add(label);root.add(body.group);
        r={body,label,labelKey:agent.name+'|'+activity,route:[],state:'',stride:0,phase:0,goal:work,profileKey:'',retryAt:0};residents.set(agent.id,r);
      }
      r.body.accentMat.color.setHex(color);r.body.accentMat.emissive.setHex(color);
      const key=agent.name+'|'+activity;
      if(r.labelKey!==key){r.label.material.map?.dispose();r.label.material.map=labelTexture(agent.name,activity);r.label.material.needsUpdate=true;r.labelKey=key;}
      const profileKey=profile.workplace+'|'+profile.schedule;
      if(canPlan&&(r.state!==activity||r.profileKey!==profileKey||(!r.route.length&&Math.hypot(r.body.group.position.x-goal.x,r.body.group.position.z-goal.z)>.7&&elapsed>=r.retryAt))){
        r.route=findCitizenPath(r.body.group.position,goal,obstacles);
        r.state=activity;r.profileKey=profileKey;r.goal=goal;r.retryAt=elapsed+8;canPlan=false;lastPlan=elapsed;
      }
      const p=r.body.group.position,way=r.route[0];let moved=0;
      if(way){
        const dx=way.x-p.x,dz=way.z-p.z,dist=Math.hypot(dx,dz);
        if(dist<.28)r.route.shift();
        else{const step=Math.min(dist,2.6*dt),next=moveWithCollision(p,{x:dx/dist*step,z:dz/dist*step},obstacles);
          moved=Math.hypot(next.x-p.x,next.z-p.z);
          if(moved<.001){r.route=[];r.retryAt=elapsed+2;}
          else{r.body.group.rotation.y=dampAngle(r.body.group.rotation.y,Math.atan2(p.x-next.x,p.z-next.z),10,dt);p.x=next.x;p.z=next.z;}
        }
      }
      r.phase+=moved*3.4;r.stride=THREE.MathUtils.damp(r.stride,Math.min(1,moved/Math.max(dt,.001)/2.6),9,dt);
      p.y=(0.5+0.5*Math.sin(elapsed*1.7+(hash%7)))*(0.012+0.02*r.stride);
      const swing=Math.sin(r.phase)*.42*r.stride;
      if(r.body.animate)r.body.animate(swing,r.stride,elapsed);else{r.body.leftLeg.rotation.x=swing;r.body.rightLeg.rotation.x=-swing;r.body.arms[0].rotation.x=-swing*.8;r.body.arms[1].rotation.x=swing*.8;}
      r.body.accentMat.emissiveIntensity=.08;
      const distance=Math.hypot(p.x-player.x,p.z-player.z);
      r.body.group.visible=(quality!=='low'&&quality!=='mobile')||distance<38;r.label.visible=distance<26;
    }
  }
  return {sync,clickables:()=>Array.from(residents.values(),r=>r.body.group).filter(g=>g.visible),nearest:(p:THREE.Vector3,radius=3.5)=>{
    let best=radius,id:string|null=null;for(const [key,r] of residents){const d=Math.hypot(r.body.group.position.x-p.x,r.body.group.position.z-p.z);if(d<best&&r.body.group.visible){best=d;id=key;}}return id;
  },dispose:()=>{residents.forEach(release);residents.clear();root.removeFromParent();}};
}
