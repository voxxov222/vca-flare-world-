import { CITY_DISTRICTS } from '../world/districts';
import type { AIAgentWorker } from './types';
import { blocked, type Obstacle, type Point2 } from '../world/movement';

export type CitizenPersonality = 'Analytical' | 'Collaborative' | 'Creative' | 'Direct';
export type CitizenSchedule = 'Office hours' | 'Night shift' | 'Flexible';
export type CitizenProfile = { workplace: string; personality: CitizenPersonality; schedule: CitizenSchedule; memory: string; duties: string };
export const PERSONALITIES: CitizenPersonality[] = ['Analytical','Collaborative','Creative','Direct'];
export const SCHEDULES: CitizenSchedule[] = ['Office hours','Night shift','Flexible'];
export function citizenProfile(agent: AIAgentWorker): CitizenProfile {
  const p=agent.citizen;
  return {
    workplace: CITY_DISTRICTS.some(d=>d.id===p?.workplace)?p!.workplace:'hq',
    personality: PERSONALITIES.includes(p?.personality as CitizenPersonality)?p!.personality:'Analytical',
    schedule: SCHEDULES.includes(p?.schedule as CitizenSchedule)?p!.schedule:'Office hours',
    memory: typeof p?.memory==='string'?p.memory.slice(0,1500):'',
    duties: typeof p?.duties==='string'?p.duties.slice(0,500):agent.specialty.slice(0,500),
  };
}
export function cityMinute(elapsed:number, lighting:'day'|'dusk'|'night') {
  const base=lighting==='day'?8*60:lighting==='dusk'?17*60:21*60;
  return (base+Math.floor(elapsed*2))%1440;
}
export function activityAt(minute:number,schedule:CitizenSchedule,offset=0):'At work'|'On break'|'Off duty'{
  const h=((minute+offset+1440)%1440)/60;
  if(schedule==='Night shift')return h>=20||h<5?'At work':h<6?'On break':'Off duty';
  if(schedule==='Flexible')return h>=10&&h<20?(h>=14&&h<15?'On break':'At work'):'Off duty';
  return h>=8&&h<17?(h>=12&&h<13?'On break':'At work'):'Off duty';
}
export function hashId(id:string){let n=2166136261;for(let i=0;i<id.length;i++)n=Math.imul(n^id.charCodeAt(i),16777619);return n>>>0;}
export function freePoint(target:Point2,obstacles:readonly Obstacle[]):Point2 {
  if(!blocked(target.x,target.z,obstacles))return target;
  for(let r=1;r<=16;r++)for(let j=0;j<16;j++){
    const a=j*Math.PI/8,x=target.x+Math.cos(a)*r,z=target.z+Math.sin(a)*r;
    if(!blocked(x,z,obstacles))return {x,z};
  }
  return {x:0,z:0};
}
// Bounded deterministic grid A*; route planning runs only on activity changes.
export function findCitizenPath(start:Point2,end:Point2,obstacles:readonly Obstacle[]):Point2[]{
  const size=2, span=48, width=span*2+1;
  const id=(x:number,z:number)=>(z+span)*width+x+span;
  const point=(i:number)=>({x:(i%width-span)*size,z:(Math.floor(i/width)-span)*size});
  const snap=(p:Point2)=>{
    const sx=Math.round(p.x/size),sz=Math.round(p.z/size);
    for(let r=0;r<=5;r++)for(let x=sx-r;x<=sx+r;x++)for(let z=sz-r;z<=sz+r;z++){
      if(Math.abs(x)>span||Math.abs(z)>span||blocked(x*size,z*size,obstacles,95,.65))continue;
      return id(x,z);
    }
    return -1;
  };
  const s=snap(start),g=snap(end);
  if(s<0||g<0)return [];
  const goal=point(g), heuristic=(i:number)=>{const p=point(i);return Math.hypot(p.x-goal.x,p.z-goal.z);};
  const open=[s],scores=new Map([[s,0]]),previous=new Map<number,number>(),closed=new Set<number>();
  let examined=0;
  while(open.length&&examined++<3000){
    let best=0;
    for(let i=1;i<open.length;i++)if(scores.get(open[i])!+heuristic(open[i])<scores.get(open[best])!+heuristic(open[best]))best=i;
    const current=open.splice(best,1)[0];
    if(current===g){
      const path:Point2[]=[];let n=g;
      while(n!==s){path.push(point(n));n=previous.get(n)!;}
      path.push(point(s));path.reverse();path.push(end);return path;
    }
    closed.add(current);
    const p=point(current);
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const x=p.x+dx*size,z=p.z+dz*size;
      if(Math.abs(x)>span*size||Math.abs(z)>span*size||blocked(x,z,obstacles,95,.65)||blocked((x+p.x)/2,(z+p.z)/2,obstacles,95,.65))continue;
      const n=id(x/size,z/size);if(closed.has(n))continue;
      const cost=scores.get(current)!+size;
      if(cost<(scores.get(n)??Infinity)){scores.set(n,cost);previous.set(n,current);if(!open.includes(n))open.push(n);}
    }
  }
  return [];
}
