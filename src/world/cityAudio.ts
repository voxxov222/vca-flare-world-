import * as THREE from 'three';
import { AUDIO_MIX,clampGain,seamlessChannel,soundTargets } from './soundscapeMix';
export { AUDIO_MIX };

export interface CityAudioSync {
 enabled:boolean;volume:number;trainSpeed:number;dt:number;
 ambience?:number;traffic?:number;train?:number;crowd?:number;
 riding?:boolean;cab?:boolean;night?:boolean;rain?:boolean;announcements?:boolean;
}
type Voice=THREE.Audio|THREE.PositionalAudio;
type Layer={voice:Voice;filter:BiquadFilterNode;level:number};
const stepNames=['step-0','step-1','step-2','step-3','step-4'] as const;

// Natural recordings only for continuous beds. Missing recordings are silent;
// never substitute normalized noise, sci-fi engines, crowd shouting or clatter.
export function createCityAudio(camera:THREE.Camera,train:THREE.Object3D,scene:THREE.Scene){
 let listener:THREE.AudioListener|null=null,disposed=false,booted=false,running=false,enabled=false;
 let volume=.5,mix:{ambience:number;traffic:number;train:number;crowd:number}={...AUDIO_MIX},duck=1,speechEpoch=0,announcements=false,riding=false;
 let wind:Layer|null=null,city:Layer|null=null,traffic:Layer|null=null,rolling:Layer|null=null;
 const layers:Layer[]=[],shots:Voice[]=[],filters:BiquadFilterNode[]=[],anchors:THREE.Object3D[]=[],timers=new Set<number>();
 const steps:AudioBuffer[]=[];let foot:THREE.Audio|null=null,doorOpen:THREE.PositionalAudio|null=null,doorClose:THREE.PositionalAudio|null=null,stepDistance=0,lastStep=-1;
 const controller=new AbortController();
 function later(fn:()=>void,ms:number){const id=window.setTimeout(()=>{timers.delete(id);if(!disposed)fn();},ms);timers.add(id);}
 function cancelSpeech(){++speechEpoch;duck=1;if('speechSynthesis' in window)window.speechSynthesis.cancel();}
 function master(){if(!listener)return;listener.gain.gain.setTargetAtTime(enabled?clampGain(volume):0,listener.context.currentTime,.075);}
 function filter(voice:Voice,frequency:number,type:BiquadFilterType='lowpass'){
   const node=voice.context.createBiquadFilter();node.type=type;node.frequency.value=frequency;node.Q.value=.55;voice.setFilter(node);filters.push(node);return node;
 }
 function prepareLoop(buffer:AudioBuffer){
   const overlap=Math.min(Math.floor(buffer.sampleRate*.42),Math.floor(buffer.length/4));
   if(overlap<2)return buffer;
   const output=listener!.context.createBuffer(buffer.numberOfChannels,buffer.length-overlap,buffer.sampleRate);
   for(let ch=0;ch<buffer.numberOfChannels;ch++)output.copyToChannel(seamlessChannel(buffer.getChannelData(ch),overlap),ch);
   return output;
 }
 function layer(buffer:AudioBuffer,parent:THREE.Object3D,frequency:number,refDistance?:number){
   if(!listener||disposed)return null;
   const voice=refDistance===undefined?new THREE.Audio(listener):new THREE.PositionalAudio(listener);
   if(voice instanceof THREE.PositionalAudio){voice.setDistanceModel('inverse');voice.setRefDistance(refDistance!);voice.setRolloffFactor(1.4);}
   voice.setBuffer(prepareLoop(buffer));voice.setLoop(true);voice.setVolume(0);parent.add(voice);
   const result={voice,filter:filter(voice,frequency),level:0};layers.push(result);return result;
 }
 function target(layer:Layer|null,value:number,dt:number){
   if(!layer)return;
   layer.level+=(value-layer.level)*(1-Math.exp(-Math.min(.25,Math.max(0,dt))*5));
   if(layer.level<.0001&&value===0){layer.level=0;if(layer.voice.isPlaying)layer.voice.stop();return;}
   if(running&&enabled&&!layer.voice.isPlaying&&value>0){layer.voice.setVolume(0);layer.voice.play();}
   layer.voice.setVolume(layer.level);
 }
 async function boot(){
   if(disposed||booted)return;booted=true;
   listener=new THREE.AudioListener();listener.setMasterVolume(0);camera.add(listener);
   // A soft compressor protects against simultaneous transient peaks.
   const compressor=listener.context.createDynamicsCompressor();compressor.threshold.value=-18;compressor.knee.value=18;compressor.ratio.value=3;compressor.attack.value=.008;compressor.release.value=.28;listener.setFilter(compressor);
   const ctx=listener.context;
   async function load(name:string){try{const res=await fetch('/world-assets/audio/'+name+'.ogg',{signal:controller.signal});if(!res.ok)return null;return await ctx.decodeAudioData(await res.arrayBuffer());}catch{return null;}}
   const [w,c,t,...rest]=await Promise.all(['bed-wind','bed-city','bed-traffic',...stepNames,'door-open','door-close'].map(load));
   if(disposed||!listener)return;
   if(w)wind=layer(w,camera,1100);
   if(c)city=layer(c,camera,650);
   if(t){
     // A single distant source avoids the phased wash of repeated copies.
     const anchor=new THREE.Object3D();anchor.position.set(36,1.4,18);scene.add(anchor);anchors.push(anchor);traffic=layer(t,anchor,430,12);
     // Filtered real traffic recording is a temporary rolling ambience, not a train recording.
     rolling=layer(t,train,260,4);
   }
   for(let i=0;i<stepNames.length;i++)if(rest[i])steps.push(rest[i]!);
   if(steps.length){foot=new THREE.Audio(listener);filter(foot,2200);camera.add(foot);shots.push(foot);}
   function door(buffer:AudioBuffer|null){
     if(!buffer||!listener)return null;const a=new THREE.PositionalAudio(listener);a.setBuffer(buffer);a.setRefDistance(4);a.setRolloffFactor(1.4);filter(a,1000);train.add(a);shots.push(a);return a;
   }
   doorOpen=door(rest[stepNames.length]);doorClose=door(rest[stepNames.length+1]);
 }
 function play(voice:Voice|null,gain:number){if(!voice||!running||!enabled||!voice.buffer||gain<=0)return;if(voice.isPlaying)voice.stop();voice.setVolume(gain);voice.play();}
 return {
   resume(){
     if(disposed)return;
     // Create/resume the shared context inside the gesture, before network waits.
     void boot().catch(()=>{});const current=listener;
     if(current)void current.context.resume().then(()=>{if(!disposed)running=current.context.state==='running';}).catch(()=>{});
   },
   sync(input:CityAudioSync){
     const wasEnabled=enabled,wasAnnouncing=announcements,wasRiding=riding;
     enabled=input.enabled&&input.volume>.001;volume=clampGain(input.volume);riding=!!input.riding;announcements=!!input.announcements;
     if((wasEnabled&&!enabled)||(wasAnnouncing&&!announcements)){cancelSpeech();for(const id of timers)window.clearTimeout(id);timers.clear();}
     for(const key of ['ambience','traffic','train','crowd'] as const){const value=input[key];if(value!==undefined)mix[key]=clampGain(value);}
     master();
     const gain=soundTargets({enabled,volume,speed:input.trainSpeed,riding,cab:!!input.cab,night:!!input.night,rain:!!input.rain,duck,ambience:mix.ambience,traffic:mix.traffic,train:mix.train});
     const active=enabled&&running;
     target(wind,active?gain.wind:0,input.dt);target(city,active?gain.city:0,input.dt);target(traffic,active?gain.traffic:0,input.dt);target(rolling,active?gain.rolling:0,input.dt);
     if(rolling&&listener)rolling.filter.frequency.setTargetAtTime(180+100*clampGain(input.trainSpeed/12),listener.context.currentTime,.2);
     if(wind&&listener)wind.filter.frequency.setTargetAtTime(input.cab&&riding?420:input.rain?800:1100,listener.context.currentTime,.25);
     if(!active){stepDistance=0;for(const s of shots)if(s.isPlaying)s.stop();}
   },
   // Actual grounded travel drives a single varied concrete footstep, not a looping crowd.
   footsteps(distance:number,grounded:boolean){
     if(!enabled||!running||riding||!grounded||!foot||!steps.length||mix.crowd<=0){stepDistance=0;return;}
     if(!Number.isFinite(distance)||distance<=.0001)return;
     stepDistance+=Math.min(distance,.65);
     if(stepDistance<.83)return;stepDistance%=.83;
     const i=steps.length===1?0:(lastStep+1+Math.floor(Math.random()*(steps.length-1)))%steps.length;lastStep=i;
     if(foot.isPlaying)foot.stop();foot.setBuffer(steps[i]);foot.setPlaybackRate(.94+Math.random()*.12);play(foot,.18*mix.crowd);
   },
   nearCrowd(_active:boolean){/* Deliberately silent: no looping shouting or fake crowd footsteps. */},
   greet(){/* No repeated canned greeting. Keep conversations in the agent interface. */},
   announce(kind:'approach'|'arrive',name:string){
     if(!enabled||!announcements||mix.train<=0||!('speechSynthesis' in window))return;
     cancelSpeech();const epoch=++speechEpoch;duck=.45;
     const msg=new SpeechSynthesisUtterance((kind==='arrive'?'Now arriving at ':'Next stop, ')+name+'.');msg.volume=clampGain(volume*(.45+.55*mix.train));msg.rate=.93;msg.pitch=1;const voices=window.speechSynthesis.getVoices();const natural=voices.find(v=>/^en[-_]/i.test(v.lang)&&/natural|neural|enhanced|premium/i.test(v.name));if(natural)msg.voice=natural;msg.lang='en-US';
     const release=()=>{if(epoch===speechEpoch)duck=1;};msg.onend=release;msg.onerror=release;later(release,6000);window.speechSynthesis.speak(msg);
   },
   doors(open:boolean){if(riding)play(open?doorOpen:doorClose,.065*mix.train);},
   dispose(){
     if(disposed)return;disposed=true;running=false;enabled=false;controller.abort();cancelSpeech();for(const id of timers)window.clearTimeout(id);timers.clear();
     for(const voice of [...layers.map(l=>l.voice),...shots]){if(voice.isPlaying)voice.stop();voice.disconnect();voice.removeFromParent();}
     for(const node of filters)node.disconnect();for(const a of anchors)a.removeFromParent();
     if(listener){listener.removeFromParent();listener.gain.disconnect();listener.getFilter()?.disconnect();}
     listener=null; // Do not close Three.js's shared AudioContext.
   },
 };
}
