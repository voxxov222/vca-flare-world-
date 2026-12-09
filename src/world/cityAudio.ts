export function createCityAudio() {
  const ctx=new AudioContext(), master=ctx.createGain(), motor=ctx.createOscillator(), motorGain=ctx.createGain();
  master.gain.value=.2;master.connect(ctx.destination);
  const buffer=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate);
  const data=buffer.getChannelData(0);let prev=0;
  for(let i=0;i<data.length;i++){prev=(prev+.035*(Math.random()*2-1))/1.035;data[i]=prev*5;}
  const traffic=ctx.createBufferSource(), filter=ctx.createBiquadFilter();
  filter.type='lowpass';filter.frequency.value=520;traffic.buffer=buffer;traffic.loop=true;
  traffic.connect(filter).connect(master);traffic.start();
  const passing=ctx.createOscillator(), swell=ctx.createGain();
  passing.frequency.value=.095;swell.gain.value=330;passing.connect(swell).connect(filter.frequency);passing.start();
  motor.type='triangle';motor.frequency.value=42;motorGain.gain.value=0;motor.connect(motorGain).connect(master);motor.start();
  const wheels=ctx.createOscillator(),pulse=ctx.createGain();wheels.frequency.value=6;pulse.gain.value=0;wheels.connect(pulse).connect(motorGain.gain);wheels.start();
  function tone(hz:number,when:number){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=hz;
    g.gain.setValueAtTime(.001,when);g.gain.exponentialRampToValueAtTime(.22,when+.025);g.gain.exponentialRampToValueAtTime(.001,when+.6);
    o.connect(g).connect(master);o.start(when);o.stop(when+.62);o.onended=()=>{o.disconnect();g.disconnect()};}
  return {
    resume:()=>{void ctx.resume().catch(()=>{})},
    update(speed:number,enabled:boolean){const t=ctx.currentTime;
      master.gain.setTargetAtTime(enabled?.2:0,t,.12);motorGain.gain.setTargetAtTime(speed*.38,t,.15);
      motor.frequency.setTargetAtTime(40+speed*106,t,.18);pulse.gain.setTargetAtTime(.055*speed,t,.15);wheels.frequency.setTargetAtTime(2+speed*9,t,.15);},
    announce(name:string){tone(698,ctx.currentTime);tone(880,ctx.currentTime+.22);
      if('speechSynthesis' in window){window.speechSynthesis.cancel();const msg=new SpeechSynthesisUtterance('Now arriving at '+name+' station.');msg.rate=.94;window.speechSynthesis.speak(msg);}},
    dispose(){if('speechSynthesis' in window)window.speechSynthesis.cancel();void ctx.close().catch(()=>{});}
  };
}
