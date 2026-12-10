export type Point2 = { x: number; z: number };
export type Obstacle = Point2 & { radius: number };

export function blocked(x:number,z:number,obstacles:readonly Obstacle[],limit=273,padding=.32) {
  return Math.hypot(x,z)>limit-padding || obstacles.some(o=>Math.hypot(x-o.x,z-o.z)<o.radius+padding);
}

// Small swept steps and axis sliding prevent freezing along rounded building footprints.
export function moveWithCollision(position:Point2,delta:Point2,obstacles:readonly Obstacle[]):Point2 {
  let {x,z}=position;
  const steps=Math.max(1,Math.ceil(Math.hypot(delta.x,delta.z)/.25));
  const dx=delta.x/steps,dz=delta.z/steps;
  for(let i=0;i<steps;i++){
    if(!blocked(x+dx,z+dz,obstacles)){x+=dx;z+=dz;continue;}
    if(!blocked(x+dx,z,obstacles))x+=dx;
    if(!blocked(x,z+dz,obstacles))z+=dz;
  }
  return {x,z};
}

export function dampAngle(from:number,to:number,rate:number,dt:number) {
  const delta=Math.atan2(Math.sin(to-from),Math.cos(to-from));
  return from+delta*(1-Math.exp(-rate*dt));
}

// First intersection against cylinders approximating occupied building volumes.
// Ignore cylinders containing the look target (e.g. an authorized teleport point).
export function cameraFraction(origin:{x:number;y:number;z:number},target:{x:number;y:number;z:number},obstacles:readonly (Obstacle&{height:number})[]) {
  const dx=target.x-origin.x,dz=target.z-origin.z,dy=target.y-origin.y;
  const a=dx*dx+dz*dz;
  let fraction=1;
  if(a<1e-8)return fraction;
  for(const o of obstacles){
    const ox=origin.x-o.x,oz=origin.z-o.z,r=o.radius+.25;
    const c=ox*ox+oz*oz-r*r;
    if(c<=0)continue;
    const b=2*(ox*dx+oz*dz),disc=b*b-4*a*c;
    if(disc<0)continue;
    const t=(-b-Math.sqrt(disc))/(2*a);
    if(t>=0&&t<fraction&&origin.y+dy*t<o.height&&origin.y+dy*t>=0)fraction=Math.max(.03,t-.45/Math.sqrt(a));
  }
  return fraction;
}
