import * as THREE from 'three';

const SAMPLE_NAMES = [
  'engine', 'engine-low', 'door-open', 'door-close', 'hum', 'chime',
  'metal-0', 'metal-1', 'metal-2', 'metal-3',
  'step-0', 'step-1', 'step-2', 'step-3', 'step-4',
] as const;

type SampleName = (typeof SAMPLE_NAMES)[number];
type Clip = AudioBuffer;

export interface CityAudioSync {
  enabled: boolean;
  volume: number;
  trainSpeed: number;
  dt: number;
  ambience?: number;
  traffic?: number;
  train?: number;
  crowd?: number;
}

export const AUDIO_MIX = {
  ambience: 0.34,
  traffic: 0.26,
  train: 0.48,
  crowd: 0.2,
} as const;

function normalize(data: Float32Array) {
  let peak = 0.0001;
  for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
  const gain = 0.7 / peak;
  for (let i = 0; i < data.length; i++) data[i] *= gain;
}

/** Original looped beds used where a matching CC0 loop was not bundled. */
function synthesizedBed(ctx: AudioContext, seconds: number, kind: 'city' | 'wind' | 'traffic') {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let low = 0;
    let mid = 0;
    let high = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      low = low * 0.995 + white * 0.005;
      mid = mid * 0.94 + white * 0.06;
      high = high * 0.7 + white * 0.3;
      const t = i / ctx.sampleRate;
      if (kind === 'city') data[i] = low * 1.4 + mid * 0.18 + Math.sin(t * 2.1 + channel) * 0.02;
      else if (kind === 'wind') data[i] = mid * 0.55 + high * 0.08 + low * 0.2;
      else data[i] = low * 1.1 + Math.sin(t * (0.7 + channel * 0.15)) * mid * 0.15;
    }
    const fade = Math.floor(ctx.sampleRate * 0.08);
    for (let i = 0; i < fade; i++) {
      const g = i / fade;
      data[i] *= g;
      data[length - 1 - i] *= g;
    }
    normalize(data);
  }
  return buffer;
}

function stitchFootsteps(ctx: AudioContext, clips: Clip[]) {
  const seconds = 7;
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let cursor = 0;
  let index = 0;
  while (cursor < length && clips.length) {
    const clip = clips[index % clips.length];
    const source = clip.getChannelData(0);
    const gain = 0.22 + (index % 3) * 0.04;
    for (let i = 0; i < source.length && cursor + i < length; i++) data[cursor + i] += source[i] * gain;
    cursor += source.length + Math.floor(ctx.sampleRate * (0.16 + (index % 4) * 0.05));
    index++;
  }
  return buffer;
}

/**
 * Layered city and skytrain audio. Sample loops come from Kenney CC0 packs.
 * Wind, distant traffic and the city bed are synthesized because those packs
 * do not include long ambience loops. Playback starts on the first gesture.
 */
export function createCityAudio(camera: THREE.Camera, train: THREE.Object3D, scene: THREE.Scene) {
  let listener: THREE.AudioListener | null = null;
  let disposed = false;
  let booted = false;
  let running = false;
  let enabled = true;
  const clips = new Map<SampleName, Clip>();
  const loops: { buffer: AudioBuffer | null; isPlaying: boolean; play: () => void; stop: () => void; disconnect: () => void }[] = [];
  let motor: THREE.PositionalAudio | null = null;
  let motorLow: THREE.PositionalAudio | null = null;
  let hum: THREE.PositionalAudio | null = null;
  let wind: THREE.Audio | null = null;
  let city: THREE.Audio | null = null;
  let crowd: THREE.Audio | null = null;
  let greet: THREE.Audio | null = null;
  const trafficSounds: THREE.PositionalAudio[] = [];
  const stepSounds: THREE.PositionalAudio[] = [];
  const mix: { ambience: number; traffic: number; train: number; crowd: number } = { ...AUDIO_MIX };
  let duck = 1;
  let nearPeople = false;
  let speechEpoch=0;
  const timers=new Set<number>();
  const oneShots:THREE.Audio[]=[];
  function later(fn:()=>void,ms:number){const id=window.setTimeout(()=>{timers.delete(id);if(!disposed)fn();},ms);timers.add(id);}
  let doorOpen: THREE.PositionalAudio | null = null;
  let doorClose: THREE.PositionalAudio | null = null;
  let chime: THREE.PositionalAudio | null = null;
  const wheelPool: THREE.PositionalAudio[] = [];
  let wheelIndex = 0;
  let clatter = 0;
  const anchors: THREE.Object3D[] = [];

  function master(volume: number) {
    if (!listener) return;
    listener.setMasterVolume(enabled ? THREE.MathUtils.clamp(volume, 0, 1) : 0);
  }

  function remember(sound: { buffer: AudioBuffer | null; isPlaying: boolean; play: () => void; stop: () => void; disconnect: () => void }) {
    loops.push(sound);
    if (running && !sound.isPlaying) sound.play();
  }

  function addBed(parent: THREE.Object3D, buffer: AudioBuffer, volume: number) {
    if (!listener) return null;
    const sound = new THREE.Audio(listener);
    sound.setBuffer(buffer);
    sound.setLoop(true);
    sound.setVolume(volume);
    parent.add(sound);
    remember(sound);
    return sound;
  }

  function addPoint(parent: THREE.Object3D, buffer: AudioBuffer, volume: number, refDistance: number) {
    if (!listener) return null;
    const sound = new THREE.PositionalAudio(listener);
    sound.setBuffer(buffer);
    sound.setLoop(true);
    sound.setVolume(volume);
    sound.setRefDistance(refDistance);
    sound.setRolloffFactor(1.15);
    sound.setDistanceModel('inverse');
    parent.add(sound);
    remember(sound);
    return sound;
  }

  function tryStart() {
    if (!running) return;
    for (const sound of loops) {
      if (sound.buffer && !sound.isPlaying) sound.play();
    }
  }

  async function boot() {
    if (booted || disposed) return;
    booted = true;
    const audioListener = new THREE.AudioListener();
    listener = audioListener;
    camera.add(audioListener);
    const ctx = audioListener.context;
    async function loadBed(file: string) {
      const response = await fetch(`/world-assets/audio/${file}`);
      if (!response.ok) throw new Error(file);
      return ctx.decodeAudioData(await response.arrayBuffer());
    }
    const recorded = { city: null as AudioBuffer | null, wind: null as AudioBuffer | null, traffic: null as AudioBuffer | null, crowd: null as AudioBuffer | null, greet: null as AudioBuffer | null };
    const names=['city','wind','traffic','crowd','greet'] as const;
    const results=await Promise.allSettled(names.map(name=>loadBed(name==='greet'?'greet.ogg':'bed-'+name+'.ogg')));
    if(disposed||!listener)return;
    results.forEach((result,i)=>{if(result.status==='fulfilled')recorded[names[i]]=result.value;});
    if(!recorded.city)recorded.city=synthesizedBed(ctx,4,'city');
    if(!recorded.wind)recorded.wind=synthesizedBed(ctx,4,'wind');
    if(!recorded.traffic)recorded.traffic=synthesizedBed(ctx,4,'traffic');
    if (disposed || !listener) return;
    if (recorded.city) city = addBed(camera, recorded.city, 0.045);
    if (recorded.wind) wind = addBed(camera, recorded.wind, 0.028);
    if (recorded.traffic) {
      for (const [x, z] of [[36, 18], [-40, 22], [18, 48]] as const) {
        const anchor = new THREE.Object3D();
        anchor.position.set(x, 1.4, z);
        scene.add(anchor);
        anchors.push(anchor);
        const point = addPoint(anchor, recorded.traffic, 0.05, 22);
        if (point) trafficSounds.push(point);
      }
    }
    if (recorded.crowd) crowd = addBed(camera, recorded.crowd, 0.012);
    if (recorded.greet) {
      greet = new THREE.Audio(listener);
      greet.setBuffer(recorded.greet);
      greet.setVolume(0.22);
      oneShots.push(greet);
    }
    try {
      await Promise.allSettled(SAMPLE_NAMES.map(async (name) => {
        const response = await fetch(`/world-assets/audio/${name}.ogg`);
        if (!response.ok) throw new Error(name);
        const decoded = await ctx.decodeAudioData(await response.arrayBuffer());
        if (!disposed) clips.set(name, decoded);
      }));
    } catch {
      /* Samples are optional at runtime; synthesized beds still play. */
    }
    if (disposed || !listener) return;
    const engine = clips.get('engine');
    const low = clips.get('engine-low');
    const room = clips.get('hum');
    if (engine) motor = addPoint(train, engine, 0, 7);
    if (low) motorLow = addPoint(train, low, 0, 8);
    if (room) hum = addPoint(train, room, 0.02, 2.2);
    const steps = ['step-0', 'step-1', 'step-2', 'step-3', 'step-4'].map((name) => clips.get(name as SampleName)).filter((clip): clip is Clip => !!clip);
    if (steps.length) {
      const crowd = stitchFootsteps(ctx, steps);
      for (const [x, z] of [[0, 8], [16, -6], [-18, 4]] as const) {
        const anchor = new THREE.Object3D();
        anchor.position.set(x, 1.3, z);
        scene.add(anchor);
        anchors.push(anchor);
        const stepsNear = addPoint(anchor, crowd, 0.02, 5);
        if (stepsNear) stepSounds.push(stepsNear);
      }
    }
    const metals = ['metal-0', 'metal-1', 'metal-2', 'metal-3'].map((name) => clips.get(name as SampleName)).filter((clip): clip is Clip => !!clip);
    for (let i = 0; i < 4; i++) {
      const hit = new THREE.PositionalAudio(listener);
      hit.setRefDistance(4);
      hit.setRolloffFactor(1.4);
      if (metals[0]) hit.setBuffer(metals[i % metals.length]);
      train.add(hit);
      wheelPool.push(hit);oneShots.push(hit);
    }
    const openBuffer = clips.get('door-open');
    const closeBuffer = clips.get('door-close');
    const chimeBuffer = clips.get('chime');
    if (openBuffer) {
      doorOpen = new THREE.PositionalAudio(listener);
      doorOpen.setBuffer(openBuffer);
      doorOpen.setRefDistance(5);
      doorOpen.setVolume(0.32);
      train.add(doorOpen);oneShots.push(doorOpen);
    }
    if (closeBuffer) {
      doorClose = new THREE.PositionalAudio(listener);
      doorClose.setBuffer(closeBuffer);
      doorClose.setRefDistance(5);
      doorClose.setVolume(0.28);
      train.add(doorClose);oneShots.push(doorClose);
    }
    if (chimeBuffer) {
      chime = new THREE.PositionalAudio(listener);
      chime.setBuffer(chimeBuffer);
      chime.setRefDistance(4);
      chime.setVolume(0.22);
      train.add(chime);oneShots.push(chime);
    }
    tryStart();
  }

  function replay(sound: THREE.PositionalAudio | null, rate = 1) {
    if (!sound || !running || !enabled || !sound.buffer) return;
    if (sound.isPlaying) sound.stop();
    sound.setPlaybackRate(rate);
    sound.play();
  }

  function speak(text: string) {
    if (disposed || !enabled || !running || !('speechSynthesis' in window)) return;
    const epoch=++speechEpoch;
    window.speechSynthesis.cancel();
    duck = 0.38;
    const message = new SpeechSynthesisUtterance(text);
    message.rate = 0.96;
    message.pitch = 0.9;
    const release = () => { if(epoch===speechEpoch)duck=1; };
    message.onend = release;
    message.onerror = release;
    later(release,7000);
    window.speechSynthesis.speak(message);
  }

  return {
    resume() {
      if(disposed)return;
      // boot creates the listener synchronously before fetching recordings.
      const loading=boot();
      const current=listener;
      // Resume within the user gesture, not after network/decode awaits.
      if(current)void current.context.resume().then(()=>{if(!disposed){running=current.context.state==='running';tryStart();}}).catch(()=>{});
      void loading.catch(()=>{});
    },
    sync({ enabled: nextEnabled, volume, trainSpeed, dt, ambience, traffic, train: trainMix, crowd: crowdMix }: CityAudioSync) {
      const wasEnabled=enabled;
      enabled = nextEnabled && volume > 0.001;
      if(wasEnabled&&!enabled&&'speechSynthesis' in window){++speechEpoch;window.speechSynthesis.cancel();duck=1;}
      if (ambience !== undefined) mix.ambience = ambience;
      if (traffic !== undefined) mix.traffic = traffic;
      if (trainMix !== undefined) mix.train = trainMix;
      if (crowdMix !== undefined) mix.crowd = crowdMix;
      if (!listener) return;
      master(volume * 0.72);
      const bed = duck * mix.ambience;
      const speed = Math.max(0, trainSpeed);
      const unit = Math.min(1, speed / 16);
      city?.setVolume(0.04 * bed);
      wind?.setVolume((0.02 + unit * 0.03) * bed);
      crowd?.setVolume((nearPeople ? 0.04 : 0.008) * duck * mix.crowd);
      for (const point of trafficSounds) point.setVolume(0.035 * duck * mix.traffic);
      for (const point of stepSounds) point.setVolume((nearPeople ? 0.05 : 0.012) * duck * mix.crowd);
      motor?.setVolume((0.015 + unit * 0.14) * mix.train);
      motor?.setPlaybackRate(0.55 + unit * 0.7);
      motorLow?.setVolume((0.01 + unit * 0.08) * mix.train);
      motorLow?.setPlaybackRate(0.5 + unit * 0.45);
      hum?.setVolume(0.015 * mix.train * (speed > 0.4 ? 1 : 0.35));
      if (running && enabled && speed > 1.2 && wheelPool.length) {
        clatter += (0.35 + speed * 0.22) * dt;
        if (clatter >= 1) {
          clatter = 0;
          const hit = wheelPool[wheelIndex % wheelPool.length];
          wheelIndex++;
          if (hit && !hit.isPlaying && hit.buffer) {
            hit.setVolume((0.04 + unit * 0.1) * mix.train);
            hit.setPlaybackRate(0.85 + unit * 0.25);
            hit.play();
          }
        }
      }
    },
    nearCrowd(active: boolean) { nearPeople = active; },
    greet() {
      if (!greet || !running || !enabled || !greet.buffer) return;
      if (greet.isPlaying) greet.stop();
      greet.setVolume(0.2 * mix.crowd);
      greet.play();
    },
    announce(kind: 'approach' | 'arrive', name: string) {
      replay(chime, kind === 'arrive' ? 1 : 1.22);
      later(() => replay(chime, kind === 'arrive' ? 1.28 : 1.5), 170);
      const line = kind === 'approach'
        ? `Approaching ${name} station.`
        : `Now arriving at ${name} station. Doors are opening.`;
      speak(line);
    },
    doors(open: boolean) {
      replay(open ? doorOpen : doorClose, 1);
    },
    dispose() {
      disposed = true;running=false;++speechEpoch;
      for(const id of timers)window.clearTimeout(id);timers.clear();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      for (const sound of loops) {
        if (sound.isPlaying) sound.stop();
        sound.disconnect();
      }
      for(const sound of oneShots){if(sound.isPlaying)sound.stop();sound.disconnect();sound.removeFromParent();}
      for (const anchor of anchors) anchor.removeFromParent();
      listener?.removeFromParent();
      // Three.js shares its AudioContext across listeners; closing it breaks subsequent scene mounts.
      listener?.getInput().disconnect();
      listener = null;
    },
  };
}
