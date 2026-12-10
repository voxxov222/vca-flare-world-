import { useEffect, useRef, useState, type PointerEvent } from 'react';
type Props={onMove:(x:number,z:number)=>void;onLook:(dx:number,dy:number)=>void;onJump?:()=>void;onInteract?:()=>void;disabled?:boolean};
export default function TouchNavigation({onMove,onLook,onJump,onInteract,disabled=false}:Props){
 const moveId=useRef<number|null>(null),lookId=useRef<number|null>(null),last=useRef({x:0,y:0}),callbacks=useRef({onMove,onLook});callbacks.current={onMove,onLook};
 const [knob,setKnob]=useState({x:0,y:0});
 const reset=()=>{moveId.current=null;lookId.current=null;setKnob({x:0,y:0});callbacks.current.onMove(0,0);};
 useEffect(()=>{if(disabled)reset();},[disabled]);
 useEffect(()=>{window.addEventListener('blur',reset);return()=>{window.removeEventListener('blur',reset);callbacks.current.onMove(0,0);};},[]);
 function move(e:PointerEvent<HTMLDivElement>){
  const rect=e.currentTarget.getBoundingClientRect(),radius=Math.max(1,rect.width*.34);
  let x=(e.clientX-rect.left-rect.width/2)/radius,y=(e.clientY-rect.top-rect.height/2)/radius;
  const length=Math.hypot(x,y);if(length>1){x/=length;y/=length;}if(length<.10){x=0;y=0;}
  setKnob({x:x*radius,y:y*radius});onMove(x,-y);
 }
 function endMove(e:PointerEvent<HTMLDivElement>){if(moveId.current!==e.pointerId)return;moveId.current=null;setKnob({x:0,y:0});onMove(0,0);}
 function endLook(e:PointerEvent<HTMLDivElement>){if(lookId.current===e.pointerId)lookId.current=null;}
 if(disabled)return null;
 return <div className="w-full flex justify-between items-end gap-2 pointer-events-none select-none">
   <div className="pointer-events-auto touch-none relative shrink-0 w-[100px] h-[100px] sm:w-28 sm:h-28 rounded-full border border-sky-300/60 bg-slate-950/60 shadow-lg" aria-label="Movement joystick" role="group"
     onPointerDown={e=>{if(moveId.current!==null)return;e.preventDefault();moveId.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);move(e);}}
     onPointerMove={e=>{if(moveId.current===e.pointerId){e.preventDefault();move(e);}}} onPointerUp={endMove} onPointerCancel={endMove} onLostPointerCapture={endMove}>
      <div className="absolute top-1 left-1/2 -translate-x-1/2 text-sky-200 text-xs">▲</div><div className="absolute bottom-1 left-1/2 -translate-x-1/2 text-sky-200 text-xs">▼</div><div className="absolute left-1 top-1/2 -translate-y-1/2 text-sky-200 text-xs">◀</div><div className="absolute right-1 top-1/2 -translate-y-1/2 text-sky-200 text-xs">▶</div>
      <div className="absolute top-1/2 left-1/2 w-10 h-10 rounded-full border border-sky-200/80 bg-sky-500/55 pointer-events-none" style={{transform:'translate(calc(-50% + '+knob.x+'px),calc(-50% + '+knob.y+'px))'}}/>
   </div>
   <div className="flex items-end gap-2">
     <div className="flex flex-col gap-1.5">{onInteract&&<button type="button" onClick={onInteract} className="pointer-events-auto touch-manipulation rounded-full bg-slate-950/85 border border-sky-400/60 px-3 py-3 text-xs font-bold text-white">Use</button>}{onJump&&<button type="button" onClick={onJump} className="pointer-events-auto touch-manipulation rounded-full bg-blue-700/90 border border-sky-400/60 px-3 py-3 text-xs font-bold text-white">Jump</button>}</div>
     <div role="group" aria-label="Camera look pad" className="pointer-events-auto touch-none w-[100px] h-[100px] sm:w-28 sm:h-28 flex flex-col items-center justify-center rounded-full bg-slate-950/60 border border-sky-300/60 text-sky-100 text-xs"
       onPointerDown={e=>{if(lookId.current!==null)return;e.preventDefault();lookId.current=e.pointerId;last.current={x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);}}
       onPointerMove={e=>{if(lookId.current!==e.pointerId)return;e.preventDefault();onLook(e.clientX-last.current.x,e.clientY-last.current.y);last.current={x:e.clientX,y:e.clientY};}}
       onPointerUp={endLook} onPointerCancel={endLook} onLostPointerCapture={endLook}><span className="text-xl">✥</span>LOOK</div>
   </div>
 </div>;
}
