import * as THREE from 'three';
import { CITY_DISTRICTS, type CityDistrictMeta } from './districts';

type Quality = 'mobile' | 'low' | 'medium' | 'high' | 'ultra' | 'cinematic';
type Lighting = 'day' | 'dusk' | 'night';
type Block = { x: number; y: number; z: number; w: number; h: number; d: number; yaw?: number; color?: number };

function random(seed: number) {
  let state = seed >>> 0;
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
}

function batch(parent: THREE.Object3D, blocks: Block[], material: THREE.Material, shadow = false) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, blocks.length);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  blocks.forEach((b, i) => {
    dummy.position.set(b.x,b.y,b.z);
    dummy.rotation.set(0,b.yaw ?? 0,0);
    dummy.scale.set(b.w,b.h,b.d);
    dummy.updateMatrix();
    mesh.setMatrixAt(i,dummy.matrix);
    if (b.color !== undefined) mesh.setColorAt(i,tint.setHex(b.color));
  });
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  parent.add(mesh);
  return mesh;
}

function surface(color: number, metalness = 0.25, roughness = 0.45) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}
function glow(color: number) {
  return new THREE.MeshBasicMaterial({ color });
}

function districtSign(d: CityDistrictMeta) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#091420'; ctx.fillRect(0,0,1024,256);
  ctx.fillStyle = d.accentColor; ctx.fillRect(0,0,1024,10); ctx.fillRect(0,246,1024,10);
  ctx.font = 'bold 34px sans-serif'; ctx.fillStyle = d.accentColor;
  ctx.fillText('VCA GENESIS  /  ' + String(CITY_DISTRICTS.indexOf(d)+1).padStart(2,'0'),38,65);
  ctx.font = 'bold 78px sans-serif'; ctx.fillStyle = '#f3f8ff';
  ctx.fillText((d.id==='hq'?'VCA CORPORATE HQ':d.shortName.toUpperCase()),38,164,948);
  ctx.font = '26px sans-serif'; ctx.fillStyle = '#a9bfd3';
  ctx.fillText('ENTER DISTRICT  •  INTERACTIVE SERVICES',38,218,948);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.5,1.625),new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
  const direction = new THREE.Vector3(-d.position[0],0,-d.position[2]).normalize();
  sign.position.copy(direction).multiplyScalar(7.05); sign.position.y = 4.9;
  sign.lookAt(direction.x*20,4.9,direction.z*20);
  return sign;
}

/** Add architectural depth within existing district collision footprints. */
export function detailDistrict(group: THREE.Group, d: CityDistrictMeta) {
  const rng = random(400 + CITY_DISTRICTS.indexOf(d)*91);
  const steel = surface(0xa8bacb,0.75,0.32);
  const dark = surface(0x233b50,0.5,0.25);
  const accent = glow(d.accentHex);
  const lit = new THREE.MeshStandardMaterial({color:0xffffff,metalness:.67,roughness:.19,envMapIntensity:1.25,emissive:0x182e42,emissiveIntensity:.38});
  const frames: Block[] = [], windows: Block[] = [], trim: Block[] = [], masses: Block[] = [], warmWindows: Block[] = [], sills:Block[]=[];
  const isFlare = d.id === 'flare', isHall = d.id === 'city-hall';
  if (isFlare) {
    for (let i=0;i<8;i++) {
      const a=i*Math.PI/4;
      for(let y=3;y<22;y+=2.25) {
        trim.push({x:Math.sin(a)*2.9,y,z:Math.cos(a)*2.9,w:0.16,h:1.25,d:0.16});
      }
      frames.push({x:Math.sin(a)*3.7,y:7,z:Math.cos(a)*3.7,w:0.32,h:12,d:0.32});
    }
    for(let y=4;y<20;y+=4) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(3.3,0.065,6,48),accent);
      ring.rotation.x=Math.PI/2; ring.position.y=y; group.add(ring);
    }
  } else {
    const h = isHall ? 9.5 : d.id==='hq'?108:d.id==='capital'?19:14.5;
    const width = isHall?10.5:8.2, depth=isHall?8.2:7.7;
    for(let side=0;side<4;side++) {
      const a=side*Math.PI/2;
      const across=side%2===0?width:depth, face=(side%2===0?depth:width)/2+0.12;
      const n=Math.floor(across/1.1);
      const place=(u:number,y:number,offset:number,w:number,hh:number,dd:number,color?:number):Block=>({
        x:Math.cos(a)*u+Math.sin(a)*(face+offset),y,z:-Math.sin(a)*u+Math.cos(a)*(face+offset),
        w,h:hh,d:dd,yaw:a,color
      });
      for(let floor=0;floor<Math.floor(h/1.65);floor++){
        const y=1.65+floor*1.65;
        frames.push(place(0,y-0.65,0.04,across,0.12,0.23));
        for(let col=0;col<n;col++){
          const u=(col-(n-1)/2)*1.1;
          frames.push(place(u-0.48,y,0.03,0.08,1.48,0.18));
          const roll=rng();
          if(roll>.15) sills.push(place(u,y-.56,.16,.86,.07,.22));
        }
      }
      trim.push(place(-across/2+0.15,h/2+0.8,0.16,0.12,h,0.14));
      trim.push(place(across/2-0.15,h/2+0.8,0.16,0.12,h,0.14));
    }
    // Give each service a distinctive silhouette without changing its entrance.
    if(d.id==='innovation'){
      const dome=new THREE.Mesh(new THREE.SphereGeometry(2.6,24,16),surface(0x376a9e,0.65,0.18));
      dome.position.set(0,h+4.4,0);group.add(dome);
      const halo=new THREE.Mesh(new THREE.TorusGeometry(3.2,0.09,8,48),accent);
      halo.rotation.x=Math.PI/2;halo.position.y=h+4.4;group.add(halo);
    } else if(d.id==='capital'){
      for(const x of [-3.2,3.2]) masses.push({x,y:h+3.7,z:0,w:1.1,h:6,d:2.1});
      trim.push({x:0,y:h+6.8,z:0,w:7.5,h:0.12,d:0.15});
    } else if(d.id==='developer'){
      for(let i=0;i<4;i++) masses.push({x:(i-1.5)*1.6,y:h+2.1+i*.7,z:0,w:1.25,h:3+i*1.4,d:3.3});
    } else if(d.id==='marketplace'){
      for(const x of [-5.3,5.3]) {
        masses.push({x,y:2.2,z:0,w:1.8,h:3.2,d:6.3});
        trim.push({x,y:3.85,z:0,w:1.9,h:0.09,d:6.4});
      }
    } else if(d.id==='legal'){
      for(const x of [-4.7,4.7]) masses.push({x,y:4.5,z:0,w:0.8,h:7,d:4});
    } else if(d.id==='vca-auth'){
      const emblem=new THREE.Mesh(new THREE.OctahedronGeometry(2.3),steel);
      emblem.scale.set(1,1.5,1);emblem.position.y=h+5;group.add(emblem);
    } else if(isHall) {
      for(const x of [-5.6,5.6]) trim.push({x,y:10.85,z:0,w:0.13,h:0.12,d:9});
    }
  }
  if(frames.length) batch(group,frames,steel);
  if(windows.length) batch(group,windows,lit);
  if(warmWindows.length)batch(group,warmWindows,new THREE.MeshStandardMaterial({color:0xffffff,roughness:.38,metalness:.18,emissive:0x9f6534,emissiveIntensity:.45}));
  if(sills.length)batch(group,sills,steel);
  // Architectural entrance canopy and wall panels remain within the district footprint.
  const doorDir=new THREE.Vector3(-d.position[0],0,-d.position[2]).normalize();
  const entrance=new THREE.Group(); entrance.position.copy(doorDir).multiplyScalar(6.1); entrance.rotation.y=Math.atan2(doorDir.x,doorDir.z);
  const canopy=new THREE.Mesh(new THREE.BoxGeometry(4.1,.22,1.7),steel);canopy.position.set(0,3.95,.15);canopy.castShadow=true;entrance.add(canopy);
  const door=new THREE.Mesh(new THREE.BoxGeometry(2.7,2.85,.10),new THREE.MeshStandardMaterial({color:0x203c52,metalness:.65,roughness:.16,envMapIntensity:1.3}));door.position.set(0,1.5,-.36);entrance.add(door);
  const mullion=new THREE.Mesh(new THREE.BoxGeometry(.09,2.85,.12),steel);mullion.position.set(0,1.5,-.29);entrance.add(mullion);
  const overhead=new THREE.Mesh(new THREE.BoxGeometry(2.9,.06,.12),new THREE.MeshBasicMaterial({color:0xffebcf}));overhead.position.set(0,3.08,-.20);entrance.add(overhead);group.add(entrance);
  if(trim.length) batch(group,trim,accent);
  if(masses.length) batch(group,masses,dark,true);
  group.add(districtSign(d));
  if(d.id==='hq'){const crown=districtSign(d);crown.position.y=103;crown.scale.set(1.3,2.2,1);group.add(crown);}
}

export function createCinematicEnvironment(scene: THREE.Scene) {
  const root = new THREE.Group(); root.name='Genesis cinematic environment'; scene.add(root);
  const rng=random(38271);
  const solid:Block[]=[], cap:Block[]=[], windows:Block[]=[], beacons:Block[]=[];
  // Background towers begin outside the 95-unit playable boundary.
  for(let ring=0;ring<3;ring++){
    const count=ring===0?36:ring===1?48:60;
    for(let i=0;i<count;i++){
      const angle=(i+ring*.38)/count*Math.PI*2;
      const radius=110+ring*40+rng()*8;
      const x=Math.cos(angle)*radius,z=Math.sin(angle)*radius;
      const w=6+rng()*7,d=6+rng()*7,h=16+rng()*44+ring*7;
      solid.push({x,y:h/2,z,w,h,d,color:[0x263a4e,0x324b61,0x18293c,0x526478][Math.floor(rng()*4)]});
      const roof=3+rng()*9;
      cap.push({x,y:h+roof/2,z,w:w*.65,h:roof,d:d*.72});
      if(i%3===0) {
        cap.push({x,y:h+roof+3,z,w:.23,h:6,d:.23});
        beacons.push({x,y:h+roof+6,z,w:.4,h:.4,d:.4});
      }
      if(ring<2){
        for(let floor=3;floor<h-1;floor+=2.65){
          for(let col=-1;col<=1;col++) {
            if(rng()>.27) windows.push({x:x+col*w*.26,y:floor,z:z+d/2+.025,w:w*.18,h:.85,d:.045,color:rng()>.78?0xffc98c:0x80b9e8});
            if(rng()>.38) windows.push({x:x-w/2-.025,y:floor,z:z+col*d*.26,w:.045,h:.85,d:d*.18,color:rng()>.82?0xf2d0a5:0x6595bd});
            if(rng()>.38) windows.push({x:x+col*w*.26,y:floor,z:z-d/2-.025,w:w*.18,h:.85,d:.045,color:0x7ca6ce});
            if(rng()>.38) windows.push({x:x+w/2+.025,y:floor,z:z+col*d*.26,w:.045,h:.85,d:d*.18,color:0x719ac3});
          }
        }
      }
    }
  }
  batch(root,solid,surface(0xffffff,.08,.82));
  batch(root,cap,surface(0x8d979f,.42,.46));
  const windowMaterial=new THREE.MeshStandardMaterial({color:0xfff4e4,emissive:0xffe1b8,emissiveIntensity:.2,roughness:.4,metalness:.04});
  const skylineWindows=batch(root,windows,windowMaterial);
  const beaconMaterial=glow(0xff344e);
  batch(root,beacons,beaconMaterial);
  // Walkable street paint and flush inlays; no new obstructions to district access.
  const asphalt:Block[]=[], lines:Block[]=[], borders:Block[]=[];
  for(const d of CITY_DISTRICTS){
    const x=d.position[0],z=d.position[2],len=Math.hypot(x,z), ux=x/len,uz=z/len;
    const yaw=Math.atan2(ux,uz), start=13,end=len-d.footprintRadius-1;
    if(end<=start)continue;
    const mid=(start+end)/2;
    asphalt.push({x:ux*mid,y:.055,z:uz*mid,w:4.2,h:.018,d:end-start,yaw});
    for(const side of [-1,1]) {
      borders.push({x:ux*mid+uz*side*2.15,y:.075,z:uz*mid-ux*side*2.15,w:.09,h:.018,d:end-start,yaw,color:d.accentHex});
    }
    for(let t=start+.5;t<end;t+=2.4)lines.push({x:ux*t,y:.075,z:uz*t,w:.10,h:.018,d:1.05,yaw});
  }
  batch(root,lines,new THREE.MeshStandardMaterial({color:0xd7d2c3,roughness:.6,metalness:0,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  batch(root,borders,new THREE.MeshStandardMaterial({color:0xffffff,roughness:.55,emissive:0xffffff,emissiveIntensity:.15,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  const inlay=new THREE.MeshStandardMaterial({color:0xcbbd9a,roughness:.48,metalness:.28,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  for(const radius of [10.6,24.2]){
    const ring=new THREE.Mesh(new THREE.RingGeometry(radius-.045,radius+.045,128),inlay);
    ring.rotation.x=-Math.PI/2;ring.position.y=.08;ring.receiveShadow=true;root.add(ring);
  }
  // Procedural atmospheric sky: gradient, sun/moon, subtle stars and horizon haze.
  const skyMat=new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,fog:false,transparent:true,
    uniforms:{top:{value:new THREE.Color(0x050919)},horizon:{value:new THREE.Color(0x243a60)},orb:{value:new THREE.Color(0x9fc8ff)},night:{value:1},time:{value:0},weather:{value:0},clouds:{value:1},sunDirection:{value:new THREE.Vector3(-.50,.38,-.72).normalize()}},
    vertexShader:`varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`varying vec3 vDir;uniform vec3 top;uniform vec3 horizon;uniform vec3 orb;uniform float night;uniform float time;uniform float weather;uniform float clouds;uniform vec3 sunDirection;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      float fbm(vec2 p){float v=0.0,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.04+vec2(7.2,3.5);a*=.5;}return v;}
      void main(){vec3 d=normalize(vDir);float h=clamp(d.y,0.0,1.0);vec3 c=mix(horizon,top,pow(h,0.55));
      float s=dot(d,sunDirection);c+=orb*(pow(max(s,0.0),70.0)*0.18+smoothstep(0.9990,0.9997,s)*0.9);
      vec2 p=vec2(atan(d.z,d.x),asin(d.y))*190.0;float st=hash(floor(p));float star=smoothstep(0.995,1.0,st)*(1.0-smoothstep(0.05,0.17,length(fract(p)-0.5)));
      c+=star*night*smoothstep(0.06,0.38,h)*(0.75+0.25*sin(time*0.6+st*400.0));
      float cloudAlpha=0.0;
      if(clouds>.5&&d.y>.045){vec2 cp=d.xz/max(.12,d.y)*2.5+vec2(time*.004,-time*.002);float n=fbm(cp);float mask=smoothstep(.47,.73,n)*smoothstep(.045,.18,d.y);vec3 cloudColor=mix(vec3(.92,.94,.96),vec3(.55,.6,.68),night);cloudColor+=orb*pow(max(s,0.0),8.0)*.25;c=cloudColor;cloudAlpha=mask*.82;}
      if(weather>0.5 && d.y>0.02){
        vec2 skyUV=d.xz/max(.14,d.y);
        if(weather<1.5){
          float mist=fbm(skyUV*1.3+vec2(time*.009,time*.003));
          c=mix(vec3(.62,.66,.70),vec3(.78,.80,.82),mist);
          cloudAlpha=max(cloudAlpha,.62*smoothstep(.02,.2,d.y));
        }else{
          float wave=.29+.10*sin(d.x*6.+time*.12)+.06*sin(d.z*11.-time*.09);
          float band=exp(-abs(d.y-wave)*13.)*(.42+.58*noise(vec2(d.x*42.+d.z*13.,time*.08)));
          c=mix(vec3(.05,.8,.56),vec3(.49,.19,.76),smoothstep(wave,wave+.17,d.y));
          cloudAlpha=max(cloudAlpha,band);
        }
      }
      if(cloudAlpha<.02) discard;
      gl_FragColor=vec4(c,cloudAlpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
  });
  const sky=new THREE.Mesh(new THREE.SphereGeometry(300,32,20),skyMat);
  sky.frustumCulled=false;sky.renderOrder=-100;root.add(sky);
  let lastMode:Lighting|undefined, lastQuality:Quality|undefined;
  function update(elapsed:number,mode:Lighting,quality:Quality,software:boolean,weather=0){
    skyMat.uniforms.weather.value=weather;
    skyMat.uniforms.time.value=elapsed;
    if(mode!==lastMode){
      const palette=mode==='day'?[0x477eb9,0xc5dceb,0xffe4bb,0]:mode==='dusk'?[0x33466f,0xc27c66,0xffb17b,.35]:[0x050919,0x243a60,0x9fc8ff,1];
      if(mode==='day')skyMat.uniforms.sunDirection.value.set(42,68,38).normalize();else if(mode==='dusk')skyMat.uniforms.sunDirection.value.set(-65,25,-40).normalize();else skyMat.uniforms.sunDirection.value.set(-42,58,-38).normalize();
      skyMat.uniforms.top.value.setHex(palette[0]);skyMat.uniforms.horizon.value.setHex(palette[1]);
      skyMat.uniforms.orb.value.setHex(palette[2]);skyMat.uniforms.night.value=palette[3];
      windowMaterial.emissiveIntensity=mode==='day'?.06:mode==='dusk'?.7:1.25;
      windowMaterial.color.setHex(mode==='day'?0x9aabba:0xfff6ea);
      lastMode=mode;
    }
    if(quality!==lastQuality){
      skylineWindows.visible=!software&&quality!=='low'&&quality!=='mobile';
      skyMat.uniforms.clouds.value=!software&&(quality==='high'||quality==='ultra'||quality==='cinematic')?1:0;
      lastQuality=quality;
    }
    beaconMaterial.color.setRGB(1,.10+.12*Math.sin(elapsed*2),.18);
  }
  return { root, update };
}
