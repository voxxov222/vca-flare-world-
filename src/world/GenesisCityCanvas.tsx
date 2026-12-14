import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { AUDIO_MIX, createCityAudio } from './cityAudio';
import { TransitGlobe } from './TransitGlobe';
import { createSkytrain, station, stops, districtNames, districtOf, districtForStop } from './skytrain';
import { createCityTransit, type TransitSnapshot } from './cityTransit';
import CityRouteMap from './CityRouteMap';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { createHdriLighting } from './hdriLighting';
import { createGradePass, createRain, installSurfaces, releaseSurfaces } from './photoreal';
import { createAdaptiveScaler, qualityAtLeast, type QualityTier } from './adaptiveQuality';
import { createCityBlocks } from './cityBlocks';
import { createCinematicEnvironment, detailDistrict } from './cinematicEnvironment';
import { moveWithCollision, cameraFraction, dampAngle, blocked } from './movement';
import { createStreetLife } from './streetLife';
import { createRealisticEnvironment } from './realisticEnvironment';
import { CITY_DISTRICTS, type CityDistrictMeta } from './districts';
import type { DistrictId, AIAgentWorker, AgentTask } from '../domain/types';
import { createLivingCitizens } from './livingCitizens';
import { createHumanAvatar, DEFAULT_HUMAN, type HumanAppearance } from './humanAvatar';
import Newsroom from './Newsroom';
import { createNewsSquare } from './newsSquare';
import { createProjectDirectories, projectLogo } from './projectDirectories';
import { createAgentWorkstations } from './agentWorkstations';

export interface SpatialPeer {
  id: string;
  name: string;
  x: number;
  z: number;
  district: string;
  accent: string;
}

export interface GenesisCityCanvasProps {
  portrait:string;
  mapOpen: boolean;
  setMapOpen: (open:boolean) => void;
  gameState: 'title' | 'playing' | 'paused';
  qualityPreset: QualityTier;
  cameraPerspective: 'third' | 'first';
  dayNightMode: 'night' | 'dusk' | 'day';
  hqLevel: number;
  teleportTarget: DistrictId | null;
  onTeleportComplete: () => void;
  onSelectDistrict: (id: DistrictId) => void;
  onEnterProject: (district:DistrictId,project:{name:string;category:string;url:string})=>void;
  onNearDistrictChange: (district: CityDistrictMeta | null) => void;
  onPlayerMove?: (x: number, z: number) => void;
  peers: SpatialPeer[];
  agents: AIAgentWorker[];
  agentTasks: AgentTask[];
  onSelectAgent: (id: string) => void;
  avatarAccent: string;
  avatarAppearance?: HumanAppearance;
  suspended?:boolean;
  avatarSuit?: string;
  avatarArmor?: string;
  avatarHelmet?: 'standard'|'pilot'|'executive';
  touchInputRef: React.MutableRefObject<{ moveX: number; moveZ: number; jump: boolean; lookX:number;lookY:number;interact:boolean }>;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();

function createRoadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0c1220';
  ctx.fillRect(0, 0, 512, 512);

  // Procedural slate paving: staggered slabs, seams and micro-aggregate.
  const rand = (i: number) => ((Math.imul(i + 73, 2654435761) >>> 0) % 1000) / 1000;
  for (let row = -1; row < 8; row++) {
    for (let col = -1; col < 8; col++) {
      const x = col * 96 + (row % 2 === 0 ? 0 : 48);
      const y = row * 64;
      const shade = 23 + Math.floor(rand(row * 31 + col) * 10);
      ctx.fillStyle = `rgb(${shade}, ${shade + 7}, ${shade + 14})`;
      ctx.fillRect(x + 1, y + 1, 94, 62);
      ctx.fillStyle = 'rgba(190,215,230,0.08)';
      ctx.fillRect(x + 2, y + 2, 92, 1);
    }
  }
  for (let i = 0; i < 7500; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.floor(rand(i*2)*512), Math.floor(rand(i*2+1)*512), 1, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(56, 56);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function buildCompositeAvatar(accentHex:number,shadowTex:THREE.CanvasTexture){
  const tones=['#e1b696','#a66f51','#704a35','#c38d6c','#ebc6a8'];
  const hair=['#362c24','#201d1b','#6d4c31','#5c4c40'];
  return createHumanAvatar(accentHex,shadowTex,{...DEFAULT_HUMAN,skin:tones[accentHex%tones.length],hair:hair[accentHex%hair.length],hairStyle:accentHex%3===0?'long':'short'});
}

function buildCompositeDistrictBuilding(
  district: CityDistrictMeta,
  obsidianMat: THREE.MeshStandardMaterial,
  silverMat: THREE.MeshStandardMaterial,
  glassMat: THREE.MeshStandardMaterial,
): { group: THREE.Group; animatedRing?: THREE.Object3D; hqCrown?: THREE.Object3D } {
  const group = new THREE.Group();
  group.position.set(...district.position);
  group.userData.districtId = district.id;

  const accentMat = new THREE.MeshStandardMaterial({
    color: district.accentHex,
    emissive: district.accentHex,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.5,
  });

  // 1. Stepped Base Plinth (Primary grounded footprint)
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.2, 0.9, 8), obsidianMat);
  plinth.position.y = 0.45;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  plinth.userData.districtId = district.id;
  group.add(plinth);

  const trimRing = new THREE.Mesh(new THREE.TorusGeometry(7.35, 0.12, 8, 32), accentMat);
  trimRing.rotation.x = Math.PI / 2;
  trimRing.position.y = 0.92;
  group.add(trimRing);

  let animatedRing: THREE.Object3D | undefined;
  let hqCrown: THREE.Object3D | undefined;

  if (district.id === 'flare') {
    // Flare Network Centre: Monumental Central Spire + Orbiting Rings
    const corePylon = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 3.2, 22, 8), obsidianMat);
    corePylon.position.y = 11.9;
    corePylon.castShadow = true;
    corePylon.userData.districtId = district.id;
    group.add(corePylon);

    const glassCore = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.8, 16, 8), glassMat);
    glassCore.position.y = 9.5;
    group.add(glassCore);

    const spireTip = new THREE.Mesh(new THREE.OctahedronGeometry(2.1, 0), accentMat);
    spireTip.position.y = 25.5;
    group.add(spireTip);

    const orbitGroup = new THREE.Group();
    orbitGroup.position.y = 16;
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.18, 10, 40), accentMat);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.14, 10, 36), silverMat);
    ring2.rotation.x = Math.PI / 3;
    orbitGroup.add(ring1, ring2);
    group.add(orbitGroup);
    animatedRing = orbitGroup;

    // 4 Corner Data Obelisks
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.1, 7.5, 1.1), silverMat);
      pylon.position.set(Math.cos(ang) * 5.6, 4.6, Math.sin(ang) * 5.6);
      pylon.castShadow = true;
      group.add(pylon);
    }
  } else if (district.id === 'city-hall') {
    // Genesis City Hall: Grand Colonnade + Cantilevered Dome & Beacon
    const mainHall = new THREE.Mesh(new THREE.BoxGeometry(10.5, 9.5, 8.2), obsidianMat);
    mainHall.position.y = 5.65;
    mainHall.castShadow = true;
    mainHall.userData.districtId = district.id;
    group.add(mainHall);

    const atriumGlass = new THREE.Mesh(new THREE.BoxGeometry(8.2, 7.6, 8.5), glassMat);
    atriumGlass.position.y = 5.4;
    group.add(atriumGlass);

    for (let i = -2; i <= 2; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 8.8, 10), silverMat);
      col.position.set(i * 2.1, 5.3, 4.4);
      col.castShadow = true;
      group.add(col);
    }

    const cornice = new THREE.Mesh(new THREE.BoxGeometry(12.4, 1.1, 9.8), silverMat);
    cornice.position.y = 10.9;
    cornice.castShadow = true;
    group.add(cornice);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.4, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), glassMat);
    dome.position.y = 11.45;
    group.add(dome);

    const crest = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.14, 8, 28), accentMat);
    crest.position.set(0, 14.5, 0);
    group.add(crest);
    animatedRing = crest;
  } else {
    // Architectural Skyscraper & District Pavilion with 3-scale silhouette
    const height = district.id === 'hq' ? 108 : district.id === 'capital' ? 19 : 14.5;
    const body = new THREE.Mesh(new THREE.BoxGeometry(8.2, height, 7.4), obsidianMat);
    body.position.y = 0.9 + height / 2;
    body.castShadow = true;
    body.userData.districtId = district.id;
    group.add(body);

    const curtainWall = new THREE.Mesh(new THREE.BoxGeometry(7.2, height - 1.2, 7.7), glassMat);
    curtainWall.position.y = 0.9 + height / 2;
    group.add(curtainWall);

    // Structural Metallic Ribs (Secondary silhouette)
    for (const sx of [-3.9, 3.9]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.65, height + 1.4, 8.1), silverMat);
      rib.position.set(sx, 0.9 + height / 2, 0);
      rib.castShadow = true;
      group.add(rib);
    }

    // Illuminated District Marquee Collar
    const collar = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.65, 8.4), accentMat);
    collar.position.y = 0.9 + height * 0.72;
    group.add(collar);

    // Rooftop Crown / Antenna
    const crown = new THREE.Group();
    crown.position.y = 0.9 + height;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.8, 2.2, 6), silverMat);
    cap.position.y = 1.1;
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), accentMat);
    beacon.position.y = 3.4;
    crown.add(cap, beacon);
    group.add(crown);
    animatedRing = beacon;
    if (district.id === 'hq') {
      hqCrown = crown;
    }
  }

  // Ground Entrance Portal Frame (facing central plaza)
  const portalDir = new THREE.Vector3(-district.position[0], 0, -district.position[2]).normalize();
  const portalGroup = new THREE.Group();
  portalGroup.position.copy(portalDir).multiplyScalar(6.2);
  portalGroup.lookAt(0, 0, 0);

  const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.6, 0.55), silverMat);
  leftJamb.position.set(-1.6, 1.8, 0);
  const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.6, 0.55), silverMat);
  rightJamb.position.set(1.6, 1.8, 0);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.45, 0.65), accentMat);
  lintel.position.set(0, 3.65, 0);
  portalGroup.add(leftJamb, rightJamb, lintel);
  group.add(portalGroup);

  return { group, animatedRing, hqCrown };
}

export default function GenesisCityCanvas({
  portrait, mapOpen, setMapOpen,
  gameState,
  qualityPreset,
  cameraPerspective,
  dayNightMode,
  hqLevel,
  teleportTarget,
  onTeleportComplete,
  onSelectDistrict,
  onEnterProject,
  onNearDistrictChange,
  onPlayerMove,
  peers,
  agents,
  agentTasks,
  onSelectAgent,
  avatarAccent,
  avatarAppearance,
  suspended,
  avatarSuit,
  avatarArmor,
  avatarHelmet,
  touchInputRef,
}: GenesisCityCanvasProps) {
  const [destination, setDestination] = useState(-1);
  const [arrival, setArrival] = useState(-1);
  const [newsOpen,setNewsOpen]=useState(false);
  const newsOpenRef=useRef(newsOpen);newsOpenRef.current=newsOpen;
  const [riding, setRiding] = useState(false);
  const [search, setSearch] = useState('');
  const [zoom, setZoom] = useState(1);
  const [bearing, setBearing] = useState(0);
  const position=useRef({x:0,z:14});
  const skip=useRef(false);
  const [cabPref,setCabPref]=useState<boolean|null>(null), [muted,setMuted]=useState(false), [volume,setVolume]=useState(0.5), [weather,setWeather]=useState(0);
  const [mix,setMix]=useState<{ambience:number;traffic:number;train:number;crowd:number}>({...AUDIO_MIX});
  const [soundSettings,setSoundSettings]=useState(false);
  const [announcements,setAnnouncements]=useState(true);
  const [rideHud,setRideHud]=useState({speed:0,status:'In transit',door:'Doors closed'});
  const [cityRiding,setCityRiding]=useState(false);
  const [transitOpen,setTransitOpen]=useState(false);
  const [transitSnap,setTransitSnap]=useState<TransitSnapshot|null>(null);
  const [cityPrompt,setCityPrompt]=useState<string|null>(null);
  const transitRef=useRef<ReturnType<typeof createCityTransit>|null>(null);
  const transitOpenRef=useRef(false);
  transitOpenRef.current=transitOpen;
  const citySkip=useRef(false);
  const cityExit=useRef(false);
  const cityBoard=useRef(false);
  const cityLook=useRef({yaw:0,pitch:0});
  const cabLook=useRef({yaw:0,pitch:0});
  const options=useRef({cab:false,muted,volume,weather,mix,announcements});
  const cabActive=cameraPerspective==='first'?cabPref!==false:cabPref===true;
  options.current={cab:cabActive,muted,volume,weather,mix,announcements};
  const sound=useRef<ReturnType<typeof createCityAudio>|null>(null);
  const benchOn=useRef(typeof window!=='undefined' && new URLSearchParams(window.location.search).get('bench')==='1');
  useEffect(()=>{
    const enable=()=>{if(options.current.muted)return;try{sound.current?.resume()}catch{}};
    window.addEventListener('pointerdown',enable);
    window.addEventListener('keydown',enable);
    return()=>{window.removeEventListener('pointerdown',enable);window.removeEventListener('keydown',enable);};
  },[]);
  const portraitRef=useRef(portrait);portraitRef.current=portrait;
  const [category,setCategory]=useState('');
  const ride = useRef<number | null>(null);
  const view = useRef({open:false, destination:-1, zoom:1, bearing:0});
  view.current = {open:mapOpen, destination, zoom, bearing};
  const mountRef = useRef<HTMLDivElement | null>(null);

  const propsRef = useRef({
    gameState,
    qualityPreset,
    cameraPerspective,
    dayNightMode,
    hqLevel,
    peers,
    agents,
  agentTasks,
    onSelectAgent,
    avatarAccent,
  avatarAppearance,
  suspended,
  avatarSuit,
  avatarArmor,
  avatarHelmet,
    onSelectDistrict,
    onEnterProject,
    onNearDistrictChange,
    onTeleportComplete,
    onPlayerMove,
  });
  propsRef.current = {
    gameState,
    qualityPreset,
    cameraPerspective,
    dayNightMode,
    hqLevel,
    peers,
    agents,
  agentTasks,
    onSelectAgent,
    avatarAccent,
  avatarAppearance,
  suspended,
  avatarSuit,
  avatarArmor,
  avatarHelmet,
    onSelectDistrict,
    onEnterProject,
    onNearDistrictChange,
    onTeleportComplete,
    onPlayerMove,
  };

  const pendingTeleportRef = useRef<DistrictId | null>(null);
  useEffect(() => {
    if (teleportTarget) {
      pendingTeleportRef.current = teleportTarget;
    }
  }, [teleportTarget]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const forceFidelity = new URLSearchParams(window.location.search).get('fidelity') === '1';
    const isSoftwareGl = forceFidelity ? false : (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070b14);
    scene.fog = new THREE.FogExp2(0x070b14, 0.0085);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const environmentTarget = pmremGenerator.fromScene(room, 0.04);
    scene.environment = environmentTarget.texture;
    room.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(60, width / height, 0.25, 900);
    camera.position.set(14, 28, 46);
    camera.lookAt(-4, 7, -15);

    // Cinematic post-processing only on hardware-rendered high/ultra presets.
    const composer = isSoftwareGl ? null : new EffectComposer(renderer);
    const bloom = composer ? new UnrealBloomPass(new THREE.Vector2(width, height), 0.08, 0.42, 0.86) : null;
    const outputPass = composer ? new OutputPass() : null;
    const gtao = composer ? new GTAOPass(scene, camera, width / 2, height / 2) : null;
    const smaa = composer ? new SMAAPass() : null;
    const grade = composer ? createGradePass() : null;
    if (gtao) {
      gtao.blendIntensity = 0.6;
      gtao.pdSamples = 8;
      gtao.enabled = false;
    }
    if (composer && bloom && outputPass) {
      composer.addPass(new RenderPass(scene, camera));
      if (gtao) composer.addPass(gtao);
      if (smaa) composer.addPass(smaa);
      composer.addPass(bloom);
      if (grade) composer.addPass(grade.pass);
      composer.addPass(outputPass);
    }
    let activeQuality: QualityTier = 'high';
    const draw = () => {
      if (composer && qualityAtLeast(activeQuality, 'high')) composer.render();
      else renderer.render(scene, camera);
    };
    let appliedQuality: GenesisCityCanvasProps['qualityPreset'] | undefined;

    // Warm/cool 3-point lighting rig
    const hemiLight = new THREE.HemisphereLight(0x60a5fa, 0x0f172a, 0.75);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1e0, 1.9);
    keyLight.position.set(42, 68, 38);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -65;
    keyLight.shadow.camera.right = 65;
    keyLight.shadow.camera.top = 65;
    keyLight.shadow.camera.bottom = -65;
    keyLight.shadow.normalBias=.035;
    keyLight.shadow.bias=-.00012;
    keyLight.shadow.camera.near = 5;
    keyLight.shadow.camera.far = 180;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    const shadowTarget = new THREE.Object3D();
    scene.add(shadowTarget);
    keyLight.target = shadowTarget;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    rimLight.position.set(-45, 30, -55);
    scene.add(rimLight);

    // Materials
    const roadTex = createRoadTexture();
    roadTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const shadowTex = createContactShadowTexture();

    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roadTex,
      bumpMap: roadTex,
      bumpScale: 0.035,
      roughness: 1,
      metalness: 0.04,
      envMapIntensity: 0.55,
      aoMapIntensity: 1,
    });
    const surfaces = isSoftwareGl ? null : installSurfaces(renderer);
    const obsidianMat = surfaces?.concreteFacade ?? new THREE.MeshStandardMaterial({
      color: 0xb7b2aa,
      roughness: 0.84,
      metalness: 0.04,
      envMapIntensity: 0.7,
    });
    const silverMat = surfaces?.metal ?? new THREE.MeshStandardMaterial({
      color: 0xc5ccd1,
      roughness: 0.36,
      metalness: 0.7,
      envMapIntensity: 1.05,
    });
    const glassMat = surfaces?.glassFacade ?? new THREE.MeshStandardMaterial({
      color: 0x8ea0ae,
      roughness: 0.16,
      metalness: 0.55,
      transparent: true,
      opacity: 0.78,
    });

    // Extended Ground Plane (no rectangular box void)
    const pavingLoader=new THREE.TextureLoader();
    for(const [channel,file] of [['map','pavement'],['normalMap','pavement-normal'],['aoMap','pavement-ao'],['roughnessMap','pavement-rough']] as const){
      pavingLoader.load('/world-assets/'+file+'.jpg',texture=>{
        if(disposed){texture.dispose();return;}
        texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(140,140);
        texture.anisotropy=Math.min(8,roadTex.anisotropy);
        if(channel==='map')texture.colorSpace=THREE.SRGBColorSpace;
        groundMat[channel]=texture;groundMat.needsUpdate=true;
      },undefined,()=>{});
    }
    const ground = new THREE.Mesh(new THREE.CircleGeometry(158, 64), groundMat);
    ground.geometry.setAttribute('uv2', ground.geometry.getAttribute('uv'));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Central Plaza Ring (offset cleanly above roads at Y=0.045 to avoid Z-fighting)
    // Illuminated Avenue Guides connecting center to each district (kept below plazaDisc Y)
    const avenueMat = surfaces?.asphalt ?? new THREE.MeshStandardMaterial({ color: 0x2c3136, roughness: 0.92, metalness: 0.02 });
    const sidewalkMat = surfaces?.concrete ?? new THREE.MeshStandardMaterial({ color: 0xb7b3ac, roughness: 0.86 });
    for (const d of CITY_DISTRICTS) {
      const dist = Math.hypot(d.position[0], d.position[2]);
      const ux = d.position[0] / dist;
      const uz = d.position[2] / dist;
      const road = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.04, dist), avenueMat);
      road.position.set(d.position[0] / 2, 0.03, d.position[2] / 2);
      road.lookAt(d.position[0], 0.03, d.position[2]);
      road.receiveShadow = true;
      scene.add(road);
      for (const side of [-1, 1]) {
        const walk = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.05, dist), sidewalkMat);
        walk.position.set(d.position[0] / 2 + uz * side * 4.75, 0.04, d.position[2] / 2 - ux * side * 4.75);
        walk.quaternion.copy(road.quaternion);
        walk.receiveShadow = true;
        scene.add(walk);
      }
    }

    // Build All 9 Composite District Buildings + Clickables
    const clickables: THREE.Object3D[] = [];
    const animatedRings: THREE.Object3D[] = [];
    let hqCrownRef: THREE.Object3D | undefined;

    for (const d of CITY_DISTRICTS) {
      const built = buildCompositeDistrictBuilding(d, obsidianMat, silverMat, glassMat);
      detailDistrict(built.group, d);
      scene.add(built.group);
      clickables.push(built.group);
      if (built.animatedRing) animatedRings.push(built.animatedRing);
      if (built.hqCrown) hqCrownRef = built.hqCrown;

      // District Officer NPC standing outside entrance
      const officer = buildCompositeAvatar(d.accentHex, shadowTex);
      const dir = new THREE.Vector3(-d.position[0], 0, -d.position[2]).normalize();
      officer.group.position.set(
        d.position[0] + dir.x * 8.2,
        0,
        d.position[2] + dir.z * 8.2,
      );
      officer.group.lookAt(0, 0, 0);
      officer.group.userData.districtId = d.id;
      scene.add(officer.group);
    }

    const cinematic = createCinematicEnvironment(scene);
    const newsSquare=createNewsSquare(scene,()=>setNewsOpen(true));
    clickables.push(...newsSquare.clickables);
    const directories=createProjectDirectories(scene);clickables.push(...directories.clickables);
    const street = createStreetLife(scene, isSoftwareGl ? undefined : renderer);
    const existingObstacles = [...CITY_DISTRICTS.map(d=>({x:d.position[0],z:d.position[2],radius:d.footprintRadius,height:d.id==='hq'?114:d.id==='flare'?28:26})),...street.obstacles,...newsSquare.obstacles,...directories.obstacles];
    const realistic = createRealisticEnvironment(scene,existingObstacles, isSoftwareGl ? undefined : renderer);
    const railway = createSkytrain(scene);
    const transit = createCityTransit(scene);
    transitRef.current = transit;
    const blocks = createCityBlocks(scene, isSoftwareGl ? undefined : renderer);
    const rain = createRain(scene);
    const hdri = isSoftwareGl ? null : createHdriLighting(renderer, scene);
    const coarsePointer = window.matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4;
    const scaler = createAdaptiveScaler(isSoftwareGl ? 'mobile' : coarsePointer ? 'medium' : 'high');
    try { sound.current = createCityAudio(camera, railway.object, scene); } catch { sound.current = null; }
    const seenPillars = new Set<string>();
    const pavilions = stops.map((_, i) => station(i)).filter((p) => {
      const key = `${p.x.toFixed(1)},${p.z.toFixed(1)}`;
      if (seenPillars.has(key)) return false;
      seenPillars.add(key);
      return true;
    }).map((p) => ({ x: p.x, z: p.z, radius: 1.15, height: 10 }));
    const obstacles = [...existingObstacles,...realistic.obstacles,...blocks.obstacles,...pavilions];

    // Instanced Sky Traffic Shuttles (12 flying vehicles)
    const shuttleCount = 12;
    const shuttleGeo = new THREE.CapsuleGeometry(0.35, 1.8, 4, 8);
    shuttleGeo.rotateZ(Math.PI / 2);
    const shuttleMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.8,
    });
    const shuttlesInst = new THREE.InstancedMesh(shuttleGeo, shuttleMat, shuttleCount);
    shuttlesInst.frustumCulled = false;
    scene.add(shuttlesInst);

    // Player Avatar (spawns at (0, 0, 14) on wide open boulevard facing -Z toward Flare Centre & City Hall)
    const player = buildCompositeAvatar(0x38bdf8, shadowTex);
    let characterKey = '';
    let photoKey='';
    const faceMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.85});
    const faceGeo=new THREE.SphereGeometry(1,32,20,Math.PI*.25,Math.PI*.5,Math.PI*.17,Math.PI*.66);
    faceGeo.scale(.213,.234,.235);
    // SphereGeometry's visible arc faces +Z; normalized patch UVs cover the portrait.
    faceGeo.computeVertexNormals();
    const face=new THREE.Mesh(faceGeo,faceMat);face.rotation.y=Math.PI;face.scale.set(0.5,0.48,0.45);face.position.set(0,0.02,-0.095);face.visible=false;player.head.add(face);
    player.group.position.set(0, 0, 14);
    scene.add(player.group);

    // Remote Multiplayer Peer Avatars Pool
    const peerMeshes = new Map<string, ReturnType<typeof buildCompositeAvatar>>();
    const workstations=createAgentWorkstations(scene,obstacles);
    let previousAgents: AIAgentWorker[]|undefined, previousTasks: AgentTask[]|undefined;
    const citizens=createLivingCitizens(scene,accent=>buildCompositeAvatar(accent,shadowTex),obstacles);

    // Input & Physics State
    const keys = new Set<string>();
    let yaw = 0; // facing -Z initially
    let pitch = 0.28;
    let camDistance = 7.5;
    let velocityX=0, velocityZ=0, stride=0, jumpQueued=false;
    let previousMode: string|undefined, previousPerspective: string|undefined;
    let gamepadJump=false;
    let isDragging = false;
    let lookFinger=-1;
    let dragMoved = false;
    let lastMouseX = 0;
    let lastMouseY = 0;
    let playerVy = 0;
    let isGrounded = true;
    let walkDist = 0;
    let clickMoveTarget: THREE.Vector3 | null = null;
    let lastNearestId: DistrictId | null = null;
    let lastPresenceEmit = 0;
    const smoothCamPos = new THREE.Vector3(0, 14, 34);
    const smoothLookAt = new THREE.Vector3(0, 2, -8);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (propsRef.current.gameState !== 'playing' || (target && (target.isContentEditable || ['INPUT','TEXTAREA','SELECT','BUTTON'].includes(target.tagName)))) {
        return;
      }
      if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
      if (e.code==='Space'&&!e.repeat) jumpQueued=true;
      keys.add(e.code);
      if (e.code === 'KeyE' && !e.repeat && propsRef.current.gameState === 'playing') {
        if (transit.ridingLine()) {
          if (transit.canStepOff()) cityExit.current = true;
        } else if (transit.board(player.group.position.x, player.group.position.y, player.group.position.z)) {
          cityLook.current = { yaw: 0, pitch: 0 };
          setCityRiding(true);
        } else {
          const agent=citizens.nearest(player.group.position);
          if(agent){sound.current?.greet();propsRef.current.onSelectAgent(agent);}
          else if(lastNearestId)propsRef.current.onSelectDistrict(lastNearestId);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };

    const clearInputs = () => {
      keys.clear();
      isDragging = false;lookFinger=-1;
      touchInputRef.current.lookX=touchInputRef.current.lookY=0;touchInputRef.current.interact=false;
      jumpQueued=false;
      velocityX=velocityZ=0;
      touchInputRef.current.moveX=touchInputRef.current.moveZ=0;
      touchInputRef.current.jump=false;
    };

    renderer.domElement.style.touchAction='none';
    const cancelLook=(e:PointerEvent)=>{if(e.pointerId===lookFinger){isDragging=false;lookFinger=-1;}};
    const onPointerDown = (e: PointerEvent) => {
      if (propsRef.current.gameState !== 'playing' || view.current.open || isDragging || e.button!==0) return;
      if (ride.current!==null || transit.ridingLine()) {
        if (ride.current!==null && !options.current.cab) return;
        lookFinger=e.pointerId;renderer.domElement.setPointerCapture(e.pointerId);
        isDragging = true;
        dragMoved = true;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        return;
      }
      lookFinger=e.pointerId;renderer.domElement.setPointerCapture(e.pointerId);
      isDragging = true;
      dragMoved = false;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerId!==lookFinger || !isDragging || propsRef.current.gameState !== 'playing') return;
      const dx = e.clientX - lastMouseX;
      const dy = e.clientY - lastMouseY;
      if (ride.current!==null || transit.ridingLine()) {
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        const look = transit.ridingLine() ? cityLook.current : cabLook.current;
        look.yaw = THREE.MathUtils.clamp(look.yaw - dx * 0.0045, -1.15, 1.15);
        look.pitch = THREE.MathUtils.clamp(look.pitch - dy * 0.0035, -0.55, 0.42);
        return;
      }
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragMoved = true;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      yaw -= dx * 0.0055;
      pitch = THREE.MathUtils.clamp(pitch + dy * 0.004, -0.15, 0.85);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId!==lookFinger || !isDragging) return;
      isDragging = false;
      lookFinger=-1;
      if (dragMoved || propsRef.current.gameState !== 'playing') return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects([...clickables,...citizens.clickables(),...workstations.clickables()], true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && !obj.userData.districtId && !obj.userData.agentId && !obj.userData.newsSquare && obj.userData.projectIndex===undefined) {
          obj = obj.parent;
        }
        if(obj?.userData.projectIndex!==undefined){const i=Number(obj.userData.projectIndex);if(stops[i]){clearInputs();propsRef.current.onEnterProject(districtForStop(i).id,stops[i]);return;}}
        if(obj?.userData.newsSquare){clearInputs();newsSquare.open();return;}
        if(obj?.userData.agentId){
          sound.current?.greet();
          propsRef.current.onSelectAgent(obj.userData.agentId as string);
          return;
        }
        if (obj?.userData.districtId) {
          propsRef.current.onSelectDistrict(obj.userData.districtId as DistrictId);
          return;
        }
      }

      // Ground click-to-move
      const groundHits = raycaster.intersectObject(ground, false);
      if (groundHits.length > 0) {
        const point=groundHits[0].point;
        if (!blocked(point.x,point.z,obstacles)) {clickMoveTarget=point.clone();clickMoveTarget.y=0;}
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (propsRef.current.gameState !== 'playing') return;
      camDistance = THREE.MathUtils.clamp(camDistance + e.deltaY * 0.01, 5.5, 28);
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer?.setSize(w, h);
      gtao?.setSize(w / 2, h / 2);
      smaa?.setSize(w, h);
      draw();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    window.addEventListener('resize', onResize);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', cancelLook);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: true });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let allowGamepad=true;
    const gamepad=()=>{if(!allowGamepad)return;try{return Array.from(navigator.getGamepads?.()||[]).find(p=>p?.connected)}catch{allowGamepad=false;}};
    let lastTimeMs = performance.now();
    let elapsed = 0;
    let lastRideHud = 0;
    let lastTransitHud = 0;
    let lastPrompt = '';
    let citySpeed = 0;
    const cityFocus = new THREE.Vector3();
    let cityFocusOn = false;
    let benchFrames = 0;
    let benchAcc = 0;
    let frameId = 0;
    let disposed = false;
    let lastRenderedMode: string | null = null;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const startPoll = performance.now();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED && performance.now() - startPoll < 160) {
          frameId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 70);
        }
      };
      frameId = window.setTimeout(poll, 8);
    }

    function tick() {
      if (disposed) return;
      if(propsRef.current.suspended){lastTimeMs=performance.now();clearInputs();sound.current?.sync({enabled:false,volume:0,trainSpeed:0,dt:.16});frameId=window.setTimeout(tick,160);return;}
      const nowMs = performance.now();
      const rawDt = Math.max(0.001, (nowMs - lastTimeMs) / 1000);
      lastTimeMs = nowMs;
      const dt = Math.min(rawDt, isSoftwareGl ? 0.25 : 0.05);
      elapsed += dt;
      const {
        gameState: mode,
        qualityPreset: requested,
        cameraPerspective: perspective,
        dayNightMode: lightingMode,
        hqLevel: currHqLevel,
        peers: activePeers,
      } = propsRef.current;
      const quality = isSoftwareGl ? 'mobile' : scaler.sample(rawDt, requested);
      activeQuality = quality;

      if (quality !== appliedQuality) {
        const cap = quality === 'mobile' || quality === 'low' ? 1 : quality === 'medium' ? 1.25 : quality === 'high' ? 1.5 : quality === 'cinematic' ? 2 : 1.75;
        const ratio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, cap);
        renderer.setPixelRatio(ratio);
        composer?.setPixelRatio(ratio);
        renderer.shadowMap.enabled = !isSoftwareGl && quality !== 'low' && quality !== 'mobile';
        if (gtao) {
          gtao.enabled = qualityAtLeast(quality, 'ultra');
          gtao.pdSamples = 8;
        }
        if (smaa) smaa.enabled = qualityAtLeast(quality, 'high');
        const shadowSize=qualityAtLeast(quality, 'ultra')?2048:1024;
        if(keyLight.shadow.mapSize.x!==shadowSize){keyLight.shadow.mapSize.set(shadowSize,shadowSize);keyLight.shadow.map?.dispose();keyLight.shadow.map=null;keyLight.shadow.needsUpdate=true;}
        appliedQuality = quality;
      }
      cinematic.update(elapsed, lightingMode, quality, isSoftwareGl,options.current.weather);
      newsSquare.update(elapsed);
      directories.update(elapsed);
      sound.current?.sync({
        enabled: !options.current.muted && mode === 'playing' && !document.hidden,
        volume: options.current.volume,
        trainSpeed: ride.current !== null ? railway.speed : citySpeed,
        riding: ride.current!==null || transit.ridingLine()!==null,
        cab: options.current.cab,
        night: lightingMode==='night',
        rain: options.current.weather===1,
        announcements: options.current.announcements,
        dt,
        ambience: options.current.mix.ambience,
        traffic: options.current.mix.traffic,
        train: options.current.mix.train,
        crowd: options.current.mix.crowd,
      });
      realistic.update(elapsed, lightingMode, quality, isSoftwareGl);
      blocks.update(lightingMode, quality);
      hdri?.apply(lightingMode);
      if (mode!==previousMode) {clearInputs();clickMoveTarget=null;previousMode=mode;}
      street.update(elapsed,quality,clickMoveTarget,camera.position,lightingMode);
      if(previousAgents!==propsRef.current.agents||previousTasks!==propsRef.current.agentTasks){workstations.sync(propsRef.current.agents,propsRef.current.agentTasks);previousAgents=propsRef.current.agents;previousTasks=propsRef.current.agentTasks;}
      citizens.sync(propsRef.current.agents,elapsed,mode==='paused'?0:dt,lightingMode,quality,player.group.position);
      sound.current?.nearCrowd(!!citizens.nearest(player.group.position, 8));

      if(mode==='playing' && ride.current===null){
        yaw-=touchInputRef.current.lookX*.006;
        pitch=THREE.MathUtils.clamp(pitch+touchInputRef.current.lookY*.004,-.15,.85);
        if (transit.ridingLine()) {
          cityLook.current.yaw = THREE.MathUtils.clamp(cityLook.current.yaw - touchInputRef.current.lookX * 0.006, -1.15, 1.15);
          cityLook.current.pitch = THREE.MathUtils.clamp(cityLook.current.pitch - touchInputRef.current.lookY * 0.004, -0.55, 0.42);
        }
        if(cityBoard.current || touchInputRef.current.interact){
          const fromBoardButton = cityBoard.current;
          cityBoard.current = false;
          if (transit.ridingLine()) {
            if (!fromBoardButton && transit.canStepOff()) cityExit.current = true;
          } else if (transit.board(player.group.position.x, player.group.position.y, player.group.position.z)) {
            cityLook.current = { yaw: 0, pitch: 0 };
            setCityRiding(true);
          } else if (!fromBoardButton) {
            const agent=citizens.nearest(player.group.position);if(agent)propsRef.current.onSelectAgent(agent);else if(lastNearestId)propsRef.current.onSelectDistrict(lastNearestId);
          }
        }
      }
      touchInputRef.current.lookX=touchInputRef.current.lookY=0;touchInputRef.current.interact=false;
      const look=propsRef.current;
      const image=portraitRef.current;
      if(image!==photoKey){
        photoKey=image;face.visible=false;faceMat.map?.dispose();faceMat.map=null;
        player.visor.visible=(look.avatarAppearance||DEFAULT_HUMAN).outfit==='armor';
        if(image.startsWith('data:image/jpeg;base64,'))new THREE.TextureLoader().load(image,texture=>{
          if(disposed||photoKey!==image){texture.dispose();return;}
          texture.colorSpace=THREE.SRGBColorSpace;faceMat.map=texture;faceMat.needsUpdate=true;
          face.visible=true;player.visor.visible=false;
        });
      }
      const nextCharacterKey=JSON.stringify([look.avatarAccent,look.avatarSuit,look.avatarArmor,look.avatarHelmet,look.avatarAppearance]);
      if(nextCharacterKey!==characterKey){
        player.applyAppearance(look.avatarAppearance||DEFAULT_HUMAN);
        player.accentMat.color.set(look.avatarAccent);player.accentMat.emissive.set(look.avatarAccent);player.accentMat.emissiveIntensity=.08;
        player.obsidianMat.color.set(look.avatarSuit||'#0f172a');player.armorMat.color.set(look.avatarArmor||'#cbd5e1');
        const style=look.avatarHelmet||'standard';
        player.helmet.scale.set(style==='pilot'?.15:.136,style==='executive'?.18:.163,.127);
        player.visor.scale.set(style==='pilot'?.12:.108,style==='pilot'?.06:style==='executive'?.028:.044,.025);
        if(face.visible) player.visor.visible=false;
        characterKey=nextCharacterKey;
      }

      // Update day/night atmosphere
      const fog = scene.fog as THREE.FogExp2;
      if (lightingMode === 'day') {
        if (scene.background instanceof THREE.Color) scene.background.setHex(0xc5d3dc);
        fog.color.setHex(0xc5d3dc);
        keyLight.color.setHex(0xfff3dd);keyLight.position.set(42,68,38);
        keyLight.intensity = 2.15;
        hemiLight.color.setHex(0xd7e6f4);hemiLight.groundColor.setHex(0x8a7560);hemiLight.intensity = 0.38;
        rimLight.intensity=.1;
      } else if (lightingMode === 'dusk') {
        if (scene.background instanceof THREE.Color) scene.background.setHex(0x3a241f);
        fog.color.setHex(0xc4846a);
        keyLight.color.setHex(0xffb07a);keyLight.position.set(-65,25,-40);
        keyLight.intensity = 1.55;
        hemiLight.color.setHex(0xf0b89a);hemiLight.groundColor.setHex(0x5c4038);hemiLight.intensity = 0.32;
        rimLight.intensity=.22;
      } else {
        if (scene.background instanceof THREE.Color) scene.background.setHex(0x070b14);
        fog.color.setHex(0x10182a);
        keyLight.color.setHex(0xc5d4ef);keyLight.position.set(-42,58,-38);
        keyLight.intensity = 0.48;
        hemiLight.color.setHex(0x8ea4c4);hemiLight.groundColor.setHex(0x1a140f);hemiLight.intensity = 0.28;
        rimLight.intensity=.16;
      }

      // Dynamic HQ scaling based on verified progression level
      if (hqCrownRef) {
        const targetCrownY = 108.9 + (currHqLevel - 1) * 0.8;
        hqCrownRef.position.y = THREE.MathUtils.damp(hqCrownRef.position.y, targetCrownY, 4, dt);
      }

      // Animate District Holographic Rings & Sky Shuttles
      for (let i = 0; i < animatedRings.length; i++) {
        animatedRings[i].rotation.y += dt * (0.45 + (i % 3) * 0.15);
      }

      fog.density = lightingMode === 'day' ? 0.0052 : lightingMode === 'dusk' ? 0.0064 : 0.0082;
      const activeShuttles = quality === 'low' || quality === 'mobile' ? 4 : shuttleCount;
      for (let i = 0; i < shuttleCount; i++) {
        if (i >= activeShuttles) {
          _scale.set(0, 0, 0);
          _mat4.compose(_vec3A.set(0, -50, 0), _quat.identity(), _scale);
          shuttlesInst.setMatrixAt(i, _mat4);
          continue;
        }
        const orbitR = 24 + (i % 4) * 14;
        const ang = elapsed * (0.22 + (i % 3) * 0.08) + i * 1.1;
        const alt = 19 + (i % 5) * 4.5 + Math.sin(elapsed * 1.4 + i) * 0.6;
        _vec3A.set(Math.cos(ang) * orbitR, alt, Math.sin(ang) * orbitR);
        _quat.setFromAxisAngle(_vec3B.set(0, 1, 0), -ang);
        _scale.set(1, 1, 1);
        _mat4.compose(_vec3A, _quat, _scale);
        shuttlesInst.setMatrixAt(i, _mat4);
      }
      shuttlesInst.instanceMatrix.needsUpdate = true;

      // Update multiplayer peers
      const seenPeerIds = new Set<string>();
      for (const peer of activePeers) {
        seenPeerIds.add(peer.id);
        let pm = peerMeshes.get(peer.id);
        if (!pm) {
          pm = buildCompositeAvatar(parseInt(peer.accent.replace('#', ''), 16) || 0x38bdf8, shadowTex);
          scene.add(pm.group);
          peerMeshes.set(peer.id, pm);
        }
        pm.group.position.x = THREE.MathUtils.damp(pm.group.position.x, peer.x, 8, dt);
        pm.group.position.z = THREE.MathUtils.damp(pm.group.position.z, peer.z, 8, dt);
      }
      for (const [id, pm] of peerMeshes.entries()) {
        if (!seenPeerIds.has(id)) {
          scene.remove(pm.group);
          peerMeshes.delete(id);
        }
      }

      // Teleport handler
      if (pendingTeleportRef.current) {
        const dest = CITY_DISTRICTS.find((d) => d.id === pendingTeleportRef.current);
        if (dest) {
          player.group.position.set(...dest.spawnPoint);
          clickMoveTarget = null;
          playerVy = 0;
          velocityX=velocityZ=0;isGrounded=true;
          const dx = dest.position[0] - dest.spawnPoint[0];
          const dz = dest.position[2] - dest.spawnPoint[2];
          yaw = Math.atan2(-dx, -dz);
          player.group.rotation.y=yaw;
          previousPerspective=undefined;
        }
        pendingTeleportRef.current = null;
        propsRef.current.onTeleportComplete();
      }

      position.current.x=player.group.position.x;position.current.z=player.group.position.z;
      if(options.current.weather===1){keyLight.intensity*=.52;fog.density*=1.7;}
      surfaces?.setAtmosphere(lightingMode, elapsed, options.current.weather===1?1:0);
      rain.update(camera, options.current.weather===1, quality);
      if(grade) grade.night.value = lightingMode==='night'?1:lightingMode==='dusk'?0.45:0;
      if(bloom){
        const tier = quality==='cinematic'?0.09:quality==='ultra'?0.08:quality==='high'?0.06:0;
        bloom.strength = tier * (lightingMode==='night'?2.2:lightingMode==='dusk'?1.4:0.6);
      }
      const focusTarget = ride.current !== null ? railway.position : cityFocusOn ? cityFocus : player.group.position;
      shadowTarget.position.set(focusTarget.x, 0, focusTarget.z);
      keyLight.position.x = focusTarget.x + (lightingMode === 'day' ? 42 : lightingMode === 'dusk' ? -65 : -42);
      keyLight.position.z = focusTarget.z + (lightingMode === 'day' ? 38 : lightingMode === 'dusk' ? -40 : -38);
      const shadowRadius = quality === 'cinematic' ? 60 : quality === 'ultra' ? 52 : quality === 'high' ? 40 : 30;
      keyLight.shadow.camera.left = -shadowRadius;
      keyLight.shadow.camera.right = shadowRadius;
      keyLight.shadow.camera.top = shadowRadius;
      keyLight.shadow.camera.bottom = -shadowRadius;
      keyLight.shadow.camera.updateProjectionMatrix();
      renderer.toneMappingExposure = lightingMode === 'day' ? 1.0 : lightingMode === 'dusk' ? 0.92 : 0.88;
      const cityActive = mode === 'playing' && ride.current === null && transit.ridingLine() !== null;
      if (mode !== 'paused' && !cityActive) {
        const moving = transit.step(dt);
        citySpeed = moving.speed;
      }
      transit.applyQuality(quality);
      transit.setWet(options.current.weather === 1);
      if (mode === 'playing' && elapsed - lastTransitHud > 0.35) {
        lastTransitHud = elapsed;
        const near = transit.nearby(player.group.position.x, player.group.position.y, player.group.position.z);
        const text = near && !transit.ridingLine() ? `Doors open at ${near.stationName}. Press E or Use to board.` : '';
        if (text !== lastPrompt) { lastPrompt = text; setCityPrompt(text || null); }
        if (transitOpenRef.current || transit.ridingLine()) setTransitSnap(transit.snapshot());
      }
      if (mode === 'playing' && ride.current !== null) {
        const stop = ride.current;
        railway.board(stop);
        player.group.visible = false;
        clickMoveTarget = null;
        velocityX = velocityZ = 0;
        const arrived = railway.step(dt, camera, skip.current, options.current.cab, cabLook.current);
        for (const event of railway.consume()) {
          if (event === 'approach') sound.current?.announce('approach', railway.destination);
          else if (event === 'arrive') sound.current?.announce('arrive', railway.destination);
          else if (event === 'doors-open') sound.current?.doors(true);
          else if (event === 'doors-close') sound.current?.doors(false);
        }
        if (elapsed - lastRideHud > 0.3) {
          lastRideHud = elapsed;
          const door = railway.door > 0.85 ? 'Doors open' : railway.door > 0.05 ? 'Doors moving' : 'Doors closed';
          setRideHud({ speed: Math.round(railway.speed * 3.6), status: railway.status, door });
        }
        if (arrived) {
          player.group.position.copy(railway.exit(stop));
          position.current={x:player.group.position.x,z:player.group.position.z};
          skip.current=false;
          playerVy = 0;
          isGrounded = true;
          previousPerspective = undefined;
          ride.current = null;
          setRiding(false);
          setCabPref(null);
          setArrival(stop);
          setDestination(stop===0?1:stop);
          setMapOpen(true);
        }
      } else if (cityActive) {
        player.group.visible = false;
        clickMoveTarget = null;
        velocityX = velocityZ = 0;
        const finishRide = () => {
          const spot = transit.leave();
          if (spot) player.group.position.set(spot.x, spot.y, spot.z);
          playerVy = 0;
          isGrounded = true;
          cityFocusOn = false;
          citySkip.current = false;
          cityExit.current = false;
          setCityRiding(false);
          if (camera.fov !== 60) {
            camera.fov = 60;
            camera.updateProjectionMatrix();
          }
        };
        if (cityExit.current && transit.canStepOff()) finishRide();
        else {
          const result = transit.step(dt, { camera, skip: citySkip.current, look: cityLook.current });
          citySkip.current = false;
          citySpeed = result.speed;
          if (result.focus) {
            cityFocus.set(result.focus.x, result.focus.y, result.focus.z);
            cityFocusOn = true;
            position.current.x = result.focus.x;
            position.current.z = result.focus.z;
          }
          for (const cue of result.cues) {
            if (cue.kind === 'approach') sound.current?.announce('approach', cue.stationName);
            else if (cue.kind === 'arrive') sound.current?.announce('arrive', cue.stationName);
            else if (cue.kind === 'doors-open') sound.current?.doors(true);
            else if (cue.kind === 'doors-close') sound.current?.doors(false);
          }
          if (camera.fov !== 68) {
            camera.fov = 68;
            camera.updateProjectionMatrix();
          }
          if (result.arrived) finishRide();
        }
      } else if (mode === 'playing' && view.current.open) {
        const { destination: selected, zoom: scale, bearing: angle } = view.current;
        const hall = CITY_DISTRICTS.find(d=>d.id==='city-hall')!;
        const focus = selected === -2 ? _vec3A.set(hall.position[0],0,hall.position[2]) : selected < 0 ? _vec3A.set(0,0,0) : _vec3A.copy(station(selected));
        fog.density = 0.0016;
        const distance = (selected === -1 ? 235 : 52) / scale;
        camera.position.set(focus.x+Math.sin(angle)*distance,focus.y+distance*0.94,focus.z+Math.cos(angle)*distance);
        camera.lookAt(focus);
        previousPerspective = undefined;
      } else if (mode === 'title') {
        // Live World Camera Tour flyover framed cleanly above southern plaza
        const flyAngle = 0.25 + elapsed * 0.075;
        _vec3A.set(Math.sin(flyAngle) * 60, 32 + Math.sin(elapsed * 0.20) * 5, Math.cos(flyAngle) * 60);
        camera.position.lerp(_vec3A, 1 - Math.exp(-3 * dt));
        camera.lookAt(-4, 7, -15);
      } else if (mode === 'playing') {
        // Camera-relative analog movement with acceleration and swept collision sliding.
        let forward=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'))+touchInputRef.current.moveZ;
        let right=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))+touchInputRef.current.moveX;
        const pad=gamepad();
        const axis=(v:number)=>Math.abs(v)>.18?v:0;
        if(pad){
          right+=axis(pad.axes[0]||0);forward-=axis(pad.axes[1]||0);
          yaw-=axis(pad.axes[2]||0)*dt*2.1;
          pitch=THREE.MathUtils.clamp(pitch+axis(pad.axes[3]||0)*dt*1.4,-.15,.85);
          const held=!!pad.buttons[0]?.pressed;if(held&&!gamepadJump)jumpQueued=true;gamepadJump=held;
        }else gamepadJump=false;
        const sprint=keys.has('ShiftLeft')||keys.has('ShiftRight')||!!pad?.buttons[10]?.pressed;
        const speed=sprint?12:6.5;
        const magnitude=Math.min(1,Math.hypot(forward,right));
        let desiredX=0,desiredZ=0;
        if(magnitude>.05){
          clickMoveTarget=null;
          const len=Math.hypot(forward,right);
          desiredX=(-Math.sin(yaw)*forward+Math.cos(yaw)*right)/len*speed*magnitude;
          desiredZ=(-Math.cos(yaw)*forward-Math.sin(yaw)*right)/len*speed*magnitude;
        }else if(clickMoveTarget){
          const dx=clickMoveTarget.x-player.group.position.x,dz=clickMoveTarget.z-player.group.position.z,dist=Math.hypot(dx,dz);
          if(dist<.5)clickMoveTarget=null;
          else{const v=Math.min(speed,dist*5);desiredX=dx/dist*v;desiredZ=dz/dist*v;}
        }
        const acceleration=magnitude>.05||clickMoveTarget?12:18;
        velocityX=THREE.MathUtils.damp(velocityX,desiredX,acceleration,dt);
        velocityZ=THREE.MathUtils.damp(velocityZ,desiredZ,acceleration,dt);
        const beforeX=player.group.position.x,beforeZ=player.group.position.z;
        const bands=transit.bands.filter((band)=>player.group.position.y<band.maxY&&player.group.position.y+1.7>band.minY);
        const next=moveWithCollision({x:beforeX,z:beforeZ},{x:velocityX*dt,z:velocityZ*dt},bands.length?[...obstacles,...bands]:obstacles);
        player.group.position.x=next.x;player.group.position.z=next.z;
        const moved=Math.hypot(next.x-beforeX,next.z-beforeZ);
        walkDist+=moved;
        if(clickMoveTarget&&moved<.005&&Math.hypot(velocityX,velocityZ)>1)clickMoveTarget=null;
        if(moved>.003)player.group.rotation.y=dampAngle(player.group.rotation.y,Math.atan2(beforeX-next.x,beforeZ-next.z),14,dt);
        if((jumpQueued||touchInputRef.current.jump)&&isGrounded){playerVy=6.8;isGrounded=false;}
        jumpQueued=false;touchInputRef.current.jump=false;
        // Substep vertical motion to remain stable on slower GPUs.
        const floor=transit.floorAt(player.group.position.x,player.group.position.z,player.group.position.y);
        const substeps=Math.max(1,Math.ceil(dt/.016));
        for(let i=0;i<substeps;i++){const step=dt/substeps;playerVy-=20*step;player.group.position.y+=playerVy*step;if(player.group.position.y<=floor){player.group.position.y=floor;playerVy=0;isGrounded=true;}}
        sound.current?.footsteps(moved,isGrounded);
        stride=THREE.MathUtils.damp(stride,isGrounded?Math.min(1,moved/Math.max(dt,.001)/6):0,12,dt);
        const swing=Math.sin(walkDist*2.9)*.55*stride;
        player.animate(swing,stride,elapsed);

        // Proximity district check
        let nearest: CityDistrictMeta | null = null;
        let nearestDist = 16;
        for (const d of CITY_DISTRICTS) {
          const dist = Math.hypot(
            player.group.position.x - d.position[0],
            player.group.position.z - d.position[2],
          );
          if (dist < nearestDist) {
            nearestDist = dist;
            nearest = d;
          }
        }
        if ((nearest?.id ?? null) !== lastNearestId) {
          lastNearestId = nearest?.id ?? null;
          propsRef.current.onNearDistrictChange(nearest);
        }

        // Throttled presence callback
        if (elapsed - lastPresenceEmit > 0.6) {
          lastPresenceEmit = elapsed;
          propsRef.current.onPlayerMove?.(player.group.position.x, player.group.position.z);
        }

        // Camera follow with exponential damping
        if (perspective === 'first') {
          player.group.visible = false;
          _vec3A.set(
            player.group.position.x,
            player.group.position.y + 1.75,
            player.group.position.z,
          );
          _vec3B.set(
            _vec3A.x - Math.sin(yaw) * Math.cos(pitch) * 8,
            _vec3A.y - Math.sin(pitch) * 6,
            _vec3A.z - Math.cos(yaw) * Math.cos(pitch) * 8,
          );
          camera.position.copy(_vec3A);
          camera.lookAt(_vec3B);
          previousPerspective=perspective;
        } else {
          player.group.visible = true;
          const under = player.group.position.y < -1;
          const follow = under ? Math.min(camDistance, 3.4) : camDistance;
          const desiredCamX = player.group.position.x + Math.sin(yaw) * Math.cos(pitch) * follow;
          const desiredCamY = under ? player.group.position.y + 1.65 : Math.max(2.0, player.group.position.y + 2.2 + Math.sin(pitch) * camDistance);
          const desiredCamZ = player.group.position.z + Math.cos(yaw) * Math.cos(pitch) * follow;
          const dampFactor = 1 - Math.exp(-9 * dt);
          const focus=_vec3B.set(player.group.position.x,player.group.position.y+1.6,player.group.position.z);
          const desired=_vec3A.set(desiredCamX,desiredCamY,desiredCamZ);
          desired.lerpVectors(focus,desired,cameraFraction(focus,desired,obstacles));
          if(previousPerspective!==perspective){smoothCamPos.copy(desired);smoothLookAt.copy(focus);}
          else{smoothCamPos.lerp(desired,dampFactor);smoothLookAt.lerp(focus,dampFactor);}
          // Also constrain the smoothed camera after a fast orbit.
          smoothCamPos.lerpVectors(focus,smoothCamPos,cameraFraction(focus,smoothCamPos,obstacles));
          previousPerspective=perspective;
          camera.position.copy(smoothCamPos);
          camera.lookAt(smoothLookAt);
        }
      }

      if (isSoftwareGl && mode === 'paused' && lastRenderedMode === 'paused') {
        frameId = window.setTimeout(tick, 220);
        return;
      }
      lastRenderedMode = mode;

      if (ride.current === null && camera.fov !== 60) {
        camera.fov = 60;
        camera.updateProjectionMatrix();
      }

      draw();
      if (benchOn.current) {
        benchFrames++;
        benchAcc += rawDt;
        if (benchAcc >= 0.5) {
          const readout = document.getElementById('vca-bench');
          if (readout) readout.textContent = JSON.stringify({
            fps: Math.round((benchFrames / benchAcc) * 10) / 10,
            calls: renderer.info.render.calls,
            triangles: renderer.info.render.triangles,
            quality,
          });
          benchFrames = 0;
          benchAcc = 0;
        }
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', cancelLook);
      renderer.domElement.removeEventListener('wheel', onWheel);
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      newsSquare.dispose();directories.dispose();
      workstations.dispose();
      transit.dispose();
      transitRef.current = null;
      railway.dispose();
      citizens.dispose();
      sound.current?.dispose();
      sound.current = null;
      hdri?.dispose();
      releaseSurfaces();
      gtao?.dispose();
      smaa?.dispose();
      grade?.pass.dispose();
      bloom?.dispose();
      outputPass?.dispose();
      composer?.dispose();
      // Dispose shared geometry/material/texture instances exactly once on unmount.
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      const textures = new Set<THREE.Texture>();
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        geometries.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          materials.add(material);
          for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
        }
        if (object instanceof THREE.InstancedMesh) object.dispose();
      });
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      environmentTarget.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <>
      <div ref={mountRef} data-testid="genesis-city-canvas" className="fixed inset-0 w-full h-full bg-[#070b14] touch-none" />
      {benchOn.current && <pre id="vca-bench" style={{ position: 'absolute', left: -9999, width: 1, height: 1, overflow: 'hidden' }} />}
      {gameState === 'playing' && <div className="fixed left-3 top-[22%] z-40 max-w-[min(22rem,92vw)] text-white">
        <div className="mb-2 rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-3"><button type="button" aria-expanded={soundSettings} onClick={()=>setSoundSettings(v=>!v)}>Sound {soundSettings?'▴':'▾'}</button><button type="button" aria-pressed={muted} onClick={()=>{if(!muted&&'speechSynthesis' in window)window.speechSynthesis.cancel();setMuted(!muted);}}>{muted?'Unmute':'Mute'}</button></div>
          {soundSettings&&<div className="mt-2 space-y-2">
            <label className="flex items-center justify-between gap-2">Master<input aria-label="Sound volume" type="range" min={0} max={1} step={.05} value={volume} onChange={e=>setVolume(Number(e.target.value))}/></label>
            {(['ambience','traffic','train','crowd'] as const).map(band=><label key={band} className="flex items-center justify-between gap-2 capitalize">{band==='crowd'?'Footsteps':band}<input aria-label={band==='crowd'?'Footsteps volume':band+' volume'} type="range" min={0} max={1} step={.05} value={mix[band]} onChange={e=>setMix(v=>({...v,[band]:Number(e.target.value)}))}/></label>)}
            <label className="flex items-center gap-2"><input type="checkbox" checked={announcements} onChange={e=>setAnnouncements(e.target.checked)}/> Spoken arrival announcements</label>
            <button type="button" className="text-sky-300" onClick={()=>{setVolume(.5);setMix({...AUDIO_MIX});setAnnouncements(true);}}>Restore quiet mix</button>
          </div>}
        </div>
        {riding && <div className="rounded-xl border border-cyan-300/50 bg-slate-950/95 p-3 space-y-2"><p className="text-sm">Next station · {stops[ride.current ?? 0].name}</p><p className="text-xs text-cyan-100">{rideHud.status} · {rideHud.door} · {rideHud.speed} km/h</p><div className="flex gap-4 text-xs"><button type="button" onClick={() => { cabLook.current.yaw = 0; cabLook.current.pitch = 0; setCabPref(!cabActive); }}>{cabActive ? 'Chase camera' : 'Cab view'}</button><button type="button" onClick={() => { skip.current = true; }}>Skip ride</button></div><p className="text-[11px] text-slate-300">Drag to look around the carriage. The view button in the top bar switches first and third person as well.</p></div>}
        {cityRiding && !transitOpen && <div className="rounded-xl border border-amber-200/50 bg-slate-950/95 p-3 space-y-2"><p className="text-sm">City transit · preview ride</p><p className="text-xs text-amber-100">Drag to look around the carriage. Pick a stop on the transit map, or step off when the doors are open.</p><div className="flex flex-wrap gap-3 text-xs"><button type="button" onClick={() => { citySkip.current = true; }}>Skip journey</button><button type="button" onClick={() => { cityExit.current = true; }}>Step off</button><button type="button" onClick={() => setTransitOpen(true)}>Route map</button></div></div>}
        {cityPrompt && !cityRiding && !riding && <button type="button" className="mb-2 block rounded-lg bg-amber-500 px-3 py-2 text-sm font-semibold text-slate-950" onClick={() => { cityBoard.current = true; }}>{cityPrompt}</button>}
        {!riding && !mapOpen && <button type="button" onClick={()=>setNewsOpen(true)} className="mr-2 rounded border border-slate-600 bg-slate-950/90 px-3 py-2 text-xs">Flare News TV</button>}
        {!riding && !mapOpen && !transitOpen && <button type="button" className="mr-2 rounded-lg bg-slate-950/95 px-3 py-2 text-sm border border-amber-300/70" onClick={() => { setTransitSnap(transitRef.current?.snapshot() ?? null); setTransitOpen(true); }}>City transit</button>}
        {!riding && !mapOpen && <button disabled={riding || cityRiding} className="rounded-lg bg-slate-950/95 px-3 py-2 text-sm border border-cyan-400/60" onClick={() => setMapOpen(true)}>
          {riding ? 'SkyTrain · In transit' : 'World map · SkyTrain'}
        </button>}
        {mapOpen && !riding && <section aria-label="3D world map" role="dialog" aria-modal="true" className="fixed z-50 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(94vw,31rem)] space-y-2 max-h-[92dvh] overflow-y-auto rounded-2xl border border-cyan-400/60 bg-slate-950 p-4 shadow-2xl">
          <div className="flex items-center justify-between gap-6"><strong>VCA City</strong><button onClick={() => setMapOpen(false)} aria-label="Close world map">✕</button></div>
          <p className="text-xs text-cyan-200">Digital business incorporation capital of the Flare world</p>
          <TransitGlobe player={position.current} destination={destination} select={setDestination}/>
          <div className="flex flex-wrap gap-2 text-xs">
            <button onClick={() => {setDestination(-1);setZoom(1)}}>City overview</button>
            <button onClick={() => {setDestination(-2);setZoom(1)}}>City Hall · Incorporation</button>
            <button onClick={() => setBearing(b=>b+Math.PI/6)}>Rotate view</button>
            <button onClick={() => setZoom(z=>Math.min(3,z+0.5))}>Zoom in</button>
            <button onClick={() => setZoom(z=>Math.max(0.8,z-0.5))}>Zoom out</button>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs"><label>Sky <select className="bg-slate-800 p-1" value={weather} onChange={e=>setWeather(Number(e.target.value))}><option value={0}>Clear horizon</option><option value={1}>Rain and low cloud</option><option value={2}>Aurora curtains</option></select></label><label className="flex items-center gap-2">Volume <input aria-label="Map sound volume" type="range" min={0} max={1} step={0.05} value={volume} onChange={(e)=>setVolume(Number(e.target.value))} /></label><button type="button" aria-pressed={muted} onClick={()=>{if(!muted&&'speechSynthesis' in window)window.speechSynthesis.cancel();setMuted(!muted)}}>{muted?'Unmute sound':'Mute sound'}</button></div>
          <label className="block text-xs">Project district <select className="rounded bg-slate-800 p-1" value={category} onChange={e=>{setCategory(e.target.value);const i=stops.findIndex((_,i)=>districtOf(i)===e.target.value);if(i>=0)setDestination(i)}}><option value="">All districts</option>{districtNames.map(name=><option key={name}>{name}</option>)}</select></label>
          <label className="block text-xs">Find a station
            <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Project or district" className="mt-1 block w-full rounded bg-slate-800 p-2" />
          </label>
          <div className="max-h-32 overflow-y-auto space-y-1" aria-label="SkyTrain stations">
            {stops.map((stop,i)=> (!category||districtOf(i)===category) && (stop.name+' '+stop.category).toLowerCase().includes(search.toLowerCase()) &&
              <button key={stop.url} aria-pressed={destination===i} className={'block text-left text-sm w-full px-2 py-1 rounded '+(destination===i?'bg-cyan-900':'bg-slate-900')} onClick={()=>{setDestination(i);setZoom(1)}}>
                {projectLogo(stop.name)&&<img loading="lazy" decoding="async" referrerPolicy="no-referrer" src={projectLogo(stop.name)!.url} alt="" className="inline-block w-6 h-6 object-contain mr-2"/>}{stop.name} <small className="text-slate-400">{stop.category}</small>
              </button>)}
          </div>
          {destination>=0&&<button type="button" className="block text-xs text-sky-200" onClick={()=>{setMapOpen(false);onEnterProject(districtForStop(destination).id,stops[destination]);}}>Explore selected project office (skip travel)</button>}
          {arrival < 0 && <p className="text-xs">First departure from Genesis Plaza stops at Flare Network Centre.</p>}
          {arrival >= 0 && <div className="text-xs">Now arriving at {stops[arrival].name} · <a className="underline text-cyan-200" target="_blank" rel="noopener noreferrer" href={stops[arrival].url}>Visit project ↗</a><button className="block mt-2 rounded bg-blue-700 px-3 py-2" onClick={()=>{setMapOpen(false);onEnterProject(districtForStop(arrival).id,stops[arrival]);}}>Enter {stops[arrival].name} office suite</button></div>}
          <button disabled={cityRiding || (arrival>=0 && (destination<0 || arrival===destination))} className="rounded bg-cyan-800 px-3 py-2 text-sm disabled:opacity-40" onClick={()=>{
            cabLook.current.yaw = 0; cabLook.current.pitch = 0;
            ride.current = arrival<0 ? 0 : destination;
            setRiding(true); setMapOpen(false);
          }}>Ride to {arrival<0 ? stops[0].name : stops[destination]?.name || 'selected station'}</button>
        </section>}
      </div>}
      {transitOpen && transitSnap && gameState==='playing' && <CityRouteMap snap={transitSnap} onClose={()=>setTransitOpen(false)} onChoose={(id)=>{transitRef.current?.choose(id); setTransitSnap(transitRef.current?.snapshot()??null);}} onSkip={()=>{citySkip.current=true; setTransitOpen(false);}} onLeave={()=>{cityExit.current=true; setTransitOpen(false);}}/>}
      {newsOpen&&gameState==='playing'&&<Newsroom onClose={()=>setNewsOpen(false)}/>}
    </>
  );
}
