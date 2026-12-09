import { useRef, useState } from 'react';
import { station, stops } from './skytrain';

type Point = { x:number; z:number };
function sphere(p:Point) {
  const r=Math.hypot(p.x,p.z), a=r/275*Math.PI*0.87;
  return [Math.sin(a)*p.x/(r||1), -Math.sin(a)*p.z/(r||1), Math.cos(a)];
}
const sites=stops.map((_,i)=>sphere(station(i)));
export function TransitGlobe({player, destination, select}:{player:Point;destination:number;select:(i:number)=>void}) {
  const here=sphere(player);
  const centre=(p:number[])=>[Math.atan2(p[0],p[2]),Math.asin(p[1])];
  const [pose,setPose]=useState(()=>centre(here));
  const [zoom,setZoom]=useState(1);
  const drag=useRef<{id:number;x:number;y:number}|null>(null);
  function project(p:number[]) {
    const [lon,lat]=pose;
    const depth=p[0]*Math.sin(lon)+p[2]*Math.cos(lon);
    return {x:160+(p[0]*Math.cos(lon)-p[2]*Math.sin(lon))*94*zoom,
      y:103-(p[1]*Math.cos(lat)-depth*Math.sin(lat))*94*zoom,
      front:p[1]*Math.sin(lat)+depth*Math.cos(lat)>0};
  }
  const pin=project(here), dots=sites.map(project);
  const line=(points:ReturnType<typeof project>[])=>points.map((p,i)=>p.front?((i && points[i-1].front?'L':'M')+p.x.toFixed(2)+' '+p.y.toFixed(2)):'').join(' ');
  return <div>
    <svg aria-label="Interactive station globe with current player position" viewBox="0 0 320 206" className="w-full max-h-[32dvh] rounded-lg touch-none bg-[#050d18]" onPointerDown={e=>{
      if(drag.current)return;drag.current={id:e.pointerId,x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);
    }} onPointerMove={e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;
      const dx=e.clientX-d.x,dy=e.clientY-d.y;d.x=e.clientX;d.y=e.clientY;
      setPose(([a,b])=>[a-dx*.011,Math.max(-1.55,Math.min(1.55,b+dy*.011))]);
    }} onLostPointerCapture={()=>{drag.current=null}} onWheel={e=>setZoom(z=>Math.max(.7,Math.min(2,z-e.deltaY*.002)))}>
      <defs><radialGradient id="atlas" cx=".32" cy=".26" r=".8"><stop stopColor="#427b93"/><stop offset=".56" stopColor="#18425a"/><stop offset=".97" stopColor="#091c31"/><stop offset="1" stopColor="#67bbcc"/></radialGradient></defs>
      <circle cx="160" cy="103" r={94*zoom} fill="url(#atlas)"/>
      {Array.from({length:12},(_,i)=>{const a=i*Math.PI/6;
        return <path key={i} d={line(Array.from({length:65},(_,j)=>{const b=(j/64-.5)*Math.PI;return project([Math.cos(b)*Math.sin(a),Math.sin(b),Math.cos(b)*Math.cos(a)])}))} fill="none" stroke="#a6dedb" opacity=".18"/>})}
      <path d={line(dots)} fill="none" stroke="#7cc6ce" opacity=".55"/>
      {dots.map((p,i)=>p.front&&<circle key={i} cx={p.x} cy={p.y} r={destination===i?4.5:1.7} fill={destination===i?'#ffb96a':'#c1e3e6'} onPointerDown={e=>e.stopPropagation()} onClick={()=>select(i)}/>)}
      {pin.front&&<g pointerEvents="none"><circle cx={pin.x} cy={pin.y} r="5" fill="#47ff99" stroke="#082d26"/><text x={Math.min(255,pin.x+7)} y={pin.y-7} fill="white" fontSize="11" stroke="#102334" strokeWidth="3" paintOrder="stroke">You are here</text></g>}
    </svg>
    <div className="flex justify-between text-xs pt-1"><button onClick={()=>{setPose(centre(here));setZoom(1)}}>Locate me</button><button onClick={()=>setZoom(z=>Math.min(2,z+.2))}>Globe +</button><button onClick={()=>setZoom(z=>Math.max(.7,z-.2))}>Globe −</button>{destination>=0&&<button onClick={()=>setPose(centre(sites[destination]))}>Locate station</button>}</div>
  </div>
}
