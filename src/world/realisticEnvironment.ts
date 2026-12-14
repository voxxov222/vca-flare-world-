import * as THREE from 'three';
import { CITY_DISTRICTS } from './districts';
import { blocked, type Obstacle } from './movement';
import { createLake, createParkland, instancedCards, installSurfaces } from './photoreal';
type Quality='mobile'|'low'|'medium'|'high'|'ultra'|'cinematic';
type Mode='day'|'dusk'|'night';
type Instance={x:number;y:number;z:number;sx:number;sy:number;sz:number;rx?:number;ry?:number;rz?:number;color?:number};
type Solid=Obstacle&{height:number};
function seeded(seed:number){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
function meshBatch(root:THREE.Object3D,geo:THREE.BufferGeometry,mat:THREE.Material,items:Instance[],shadow=false){
  const mesh=new THREE.InstancedMesh(geo,mat,items.length);const o=new THREE.Object3D(),c=new THREE.Color();
  for(let i=0;i<items.length;i++){const a=items[i];o.position.set(a.x,a.y,a.z);o.rotation.set(a.rx||0,a.ry||0,a.rz||0);o.scale.set(a.sx,a.sy,a.sz);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);if(a.color!==undefined)mesh.setColorAt(i,c.setHex(a.color));}
  mesh.castShadow=shadow;mesh.receiveShadow=true;mesh.computeBoundingSphere();root.add(mesh);return mesh;
}
function stoneTexture(seed:number,kind:'stone'|'soil'|'wood'|'asphalt'){
  const rng=seeded(seed),c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d')!;
  const base=kind==='stone'?[126,132,135]:kind==='soil'?[92,86,69]:kind==='wood'?[127,89,57]:[68,72,76];
  const im=ctx.createImageData(256,256);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const p=(y*256+x)*4,n=(rng()-.5)*24+Math.sin(x*.08+Math.sin(y*.12)*.5)*3;
    const grain=kind==='wood'?Math.sin(x*.75+Math.sin(y*.06)*2)*10:0;
    for(let k=0;k<3;k++)im.data[p+k]=base[k]+n+grain;im.data[p+3]=255;
  }
  ctx.putImageData(im,0,0);
  if(kind==='stone'){ctx.strokeStyle='rgba(35,39,42,.32)';ctx.lineWidth=2;for(let j=0;j<4;j++){ctx.strokeRect((j%2)*64-64,j*64,128,64);ctx.strokeRect((j%2)*64+64,j*64,128,64);ctx.strokeRect((j%2)*64+192,j*64,128,64);}}
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;return tex;
}
function standard(color:number,roughness=.8,metalness=0){return new THREE.MeshStandardMaterial({color,roughness,metalness});}
function plane(root:THREE.Group,geometry:THREE.BufferGeometry,material:THREE.Material,x:number,z:number,y:number){
 const m=new THREE.Mesh(geometry,material);m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.receiveShadow=true;root.add(m);return m;
}
export function createRealisticEnvironment(scene:THREE.Scene,existing:readonly Solid[],renderer?:THREE.WebGLRenderer){
 const root=new THREE.Group();root.name='Genesis realistic landscape and street detail';scene.add(root);
 const rng=seeded(72164),obstacles:Solid[]=[];
 const surfaces=renderer?installSurfaces(renderer):null;
 const bark=surfaces?.bark??standard(0xffffff,.94),leaves=standard(0xffffff,.89),shrubMat=standard(0xffffff,.95);
 if(!surfaces){const barkTex=stoneTexture(884,'wood');bark.map=barkTex;}
 const soilTex=stoneTexture(918,'soil'),stoneTex=stoneTexture(725,'stone');
 const stone=surfaces?.concrete??standard(0xc2c9cc,.83);
 if(!surfaces) stone.map=stoneTex;
 const soil=standard(0x797e62,.98);soil.map=soilTex;
 const trunk:Instance[]=[],branches:Instance[]=[],crowns:Instance[]=[],shrubs:Instance[]=[],planters:Instance[]=[],flowers:Instance[]=[];
 const leafCards:{x:number;y:number;z:number;sx:number;sy:number;sz:number;rx?:number;ry?:number;rz?:number;cellU:number;cellV:number}[]=[];
 const foliagePalette=[0x476c37,0x65834a,0x365b38,0x73934d,0x547947];
 const poolSites=[[-46,-35],[46,-35],[-47,36],[47,36]];
 const occupied=(x:number,z:number,r:number)=>[...existing,...obstacles].some(o=>Math.hypot(x-o.x,z-o.z)<o.radius+r+1.15);
 const nearPool=(x:number,z:number,r:number)=>poolSites.some(([px,pz])=>Math.hypot(x-px,z-pz)<r+4.8);
 const nearRoute=(x:number,z:number)=>{
   if(Math.hypot(x,z)<14.5)return true;
   return CITY_DISTRICTS.some(d=>{
    if(Math.hypot(x-d.spawnPoint[0],z-d.spawnPoint[2])<5)return true;
    const dx=d.position[0],dz=d.position[2],len2=dx*dx+dz*dz;
    const t=THREE.MathUtils.clamp((x*dx+z*dz)/len2,0,1);
    return Math.hypot(x-t*dx,z-t*dz)<5.4;
   });
 };
 function tree(x:number,z:number,s:number){
  if(occupied(x,z,1.3*s)||nearRoute(x,z)||nearPool(x,z,1.3*s))return;
  const color=foliagePalette[Math.floor(rng()*foliagePalette.length)];
  const h=2.4*s;
  planters.push({x,y:.13,z,sx:2.4*s,sy:.26,sz:2.4*s});
  plane(root,new THREE.CircleGeometry(.99*s,20),soil,x,z,.27);
  trunk.push({x,y:h*.5+.25,z,sx:.14*s,sy:h,sz:.14*s});
  for(let i=0;i<5;i++){
    const a=i*Math.PI*2/5+rng()*.3,l=.75*s,ex=Math.cos(a)*l,ez=Math.sin(a)*l;
    // Branch cylinders lean from the trunk towards each foliage lobe.
    branches.push({x:x+ex*.44,y:h+.35*s,z:z+ez*.44,sx:.065*s,sy:1.2*s,sz:.065*s,rz:-Math.cos(a)*.62,rx:Math.sin(a)*.62});
  }
  crowns.push({x,y:h+.9*s,z,sx:1.55*s,sy:1.25*s,sz:1.55*s,color});
  for(let i=0;i<8;i++){
   const a=rng()*Math.PI*2,rr=(i===0?0:.25+rng()*.55)*s,scale=(1.15+rng()*.75)*s;
   leafCards.push({x:x+Math.cos(a)*rr,y:h+(.35+rng()*1.15)*s,z:z+Math.sin(a)*rr,sx:scale*1.35,sy:scale*(.9+rng()*.4),sz:1,ry:rng()*6.28,rx:(rng()-.5)*.8,cellU:0,cellV:0});
  }
  for(let i=0;i<5;i++){const a=i*Math.PI*2/5;shrubs.push({x:x+Math.cos(a)*.83*s,y:.39*s,z:z+Math.sin(a)*.83*s,sx:.24*s,sy:.21*s,sz:.24*s,color:foliagePalette[i]});}
  obstacles.push({x,z,radius:1.45*s,height:5*s});
 }
 // Vary heights and silhouettes across two landscaped belts, avoiding doors and routes.
 for(let ring=0;ring<3;ring++){const n=ring===0?24:ring===1?32:38;for(let i=0;i<n;i++){const a=(i+ring*.31)/n*Math.PI*2,r=24+ring*19+(rng()-.5)*4;tree(Math.cos(a)*r,Math.sin(a)*r,.76+rng()*.54);}}
 // Pocket gardens with stone edges, shrubs and color, all collision registered.
 for(let i=0;i<16;i++){
  const a=i*Math.PI/8+.13,r=39+(i%2)*10,x=Math.cos(a)*r,z=Math.sin(a)*r;
  if(occupied(x,z,1.9)||nearRoute(x,z)||nearPool(x,z,1.9))continue;
  planters.push({x,y:.16,z,sx:3.5,sy:.32,sz:3.5});
  plane(root,new THREE.CircleGeometry(1.55,24),soil,x,z,.33);
  for(let j=0;j<18;j++){const angle=rng()*Math.PI*2,rad=Math.sqrt(rng())*1.35,px=x+Math.cos(angle)*rad,pz=z+Math.sin(angle)*rad;shrubs.push({x:px,y:.53,z:pz,sx:.29,sy:.24,sz:.29,color:foliagePalette[j%5]});if(j%3===0)flowers.push({x:px,y:.75,z:pz,sx:.11,sy:.09,sz:.11,color:j%2?0xf2c5aa:0xd4d9ee});}
  obstacles.push({x,z,radius:1.9,height:.9});
 }
 const trees=meshBatch(root,new THREE.CylinderGeometry(1,1.5,1,8),bark,trunk,true);
 const limbs=meshBatch(root,new THREE.CylinderGeometry(.5,1,1,6),bark,branches,true);
 leaves.envMapIntensity=.45;bark.envMapIntensity=.55;stone.envMapIntensity=.7;
 const foliage=meshBatch(root,new THREE.IcosahedronGeometry(1,1),surfaces?.canopy??leaves,crowns,false);
 const leafMesh=surfaces?instancedCards(root,surfaces.leaves,leafCards,'center'):null;
 const hedge=meshBatch(root,new THREE.IcosahedronGeometry(1,1),shrubMat,shrubs,true);
 const bloom=meshBatch(root,new THREE.IcosahedronGeometry(1,1),standard(0xffffff,.9),flowers);
 meshBatch(root,new THREE.CylinderGeometry(.5,.53,1,24),stone,planters,true);
 // Real street-scale curbs, drainage grates and crosswalk markings.
 const curb:Instance[]=[],drains:Instance[]=[],cross:Instance[]=[];
 for(const d of CITY_DISTRICTS){
  const x=d.position[0],z=d.position[2],len=Math.hypot(x,z),ux=x/len,uz=z/len,yaw=Math.atan2(ux,uz),end=len-d.footprintRadius-1;
  if(end<15)continue;
  for(const side of [-1,1]){
    for(let t=14;t<end;t+=2.1){curb.push({x:ux*t+uz*side*3.95,y:.08,z:uz*t-ux*side*3.95,sx:.22,sy:.14,sz:1.98,ry:yaw});}
    for(let t=17;t<end;t+=9){for(let k=-2;k<=2;k++)drains.push({x:ux*t+uz*side*3.45+ux*k*.065,y:.092,z:uz*t-ux*side*3.45+uz*k*.065,sx:.45,sy:.018,sz:.032,ry:yaw});}
  }
  for(let j=-3;j<=3;j++){const t=end-1.3;cross.push({x:ux*t+uz*j*.49,y:.092,z:uz*t-ux*j*.49,sx:.25,sy:.012,sz:1.15,ry:yaw});}
 }
 meshBatch(root,new THREE.BoxGeometry(1,1,1),stone,curb);
 meshBatch(root,new THREE.BoxGeometry(1,1,1),standard(0x343b40,.6,.5),drains);
 meshBatch(root,new THREE.BoxGeometry(1,1,1),standard(0xbac5c9,.9),cross);
 // Terraced reflecting pools on unused land; no change to the playable ground height.
 const waterMat=surfaces?.water??new THREE.MeshPhysicalMaterial({color:0x8eadae,metalness:.04,roughness:.07,clearcoat:1,clearcoatRoughness:.1,envMapIntensity:1.5});
 // Analytic tileable wave normals; linear color space for physical normal data.
 const normalSize=128,data=new Uint8Array(normalSize*normalSize*4);
 for(let y=0;y<normalSize;y++)for(let x=0;x<normalSize;x++){
   const a=x/normalSize*Math.PI*2,b=y/normalSize*Math.PI*2;
   const dx=.15*Math.cos(a*3+b*2)+.08*Math.cos(a*5-b*3);
   const dy=.10*Math.cos(a*3+b*2)-.048*Math.cos(a*5-b*3);
   const p=(y*normalSize+x)*4;
   data[p]=Math.round((.5-dx*.5)*255);data[p+1]=Math.round((.5-dy*.5)*255);data[p+2]=Math.round((.5+.5*Math.sqrt(1-dx*dx-dy*dy))*255);data[p+3]=255;
 }
 const waterNormals=new THREE.DataTexture(data,normalSize,normalSize,THREE.RGBAFormat);
 waterNormals.wrapS=waterNormals.wrapT=THREE.RepeatWrapping;waterNormals.magFilter=THREE.LinearFilter;waterNormals.minFilter=THREE.LinearMipmapLinearFilter;waterNormals.generateMipmaps=true;waterNormals.repeat.set(4,4);waterNormals.needsUpdate=true;
 waterMat.normalMap=waterNormals;waterMat.normalScale.set(.42,.42);
 const ripples:THREE.Mesh[]=[];
 for(const [x,z] of poolSites){
  if(occupied(x,z,4.2)||nearRoute(x,z)||blocked(x,z,existing))continue;
  const basin=new THREE.Mesh(new THREE.CylinderGeometry(3.65,3.85,.42,48),stone);basin.position.set(x,.21,z);basin.castShadow=true;basin.receiveShadow=true;root.add(basin);
  plane(root,new THREE.CircleGeometry(3.35,48),waterMat,x,z,.432);
  for(let j=0;j<3;j++){
   const radius=1+j*.72,mat=new THREE.MeshBasicMaterial({color:0xd4f3ff,transparent:true,opacity:.20,depthWrite:false});
   const ripple=plane(root,new THREE.RingGeometry(radius,radius+.026,48),mat,x,z,.444+j*.002);ripple.userData.phase=j+Math.abs(x);ripples.push(ripple);
  }
  obstacles.push({x,z,radius:3.9,height:.55});
 }
 // A continuous, irregular mountain ridgeline instead of isolated geometric peaks.
 const hills=new THREE.Group();root.add(hills);
 if(!surfaces)for(let layer=0;layer<2;layer++){
   const n=144,positions:number[]=[],indices:number[]=[];
   const ridge=(a:number)=> 14+8*Math.sin(a*5+layer*2)+5*Math.sin(a*11+1.7)+3.5*Math.sin(a*23+layer)+2*Math.sin(a*41);
   for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,r=252+layer*24;
     positions.push(Math.cos(a)*(r-12),-3,Math.sin(a)*(r-12),Math.cos(a)*r,ridge(a)+layer*7,Math.sin(a)*r,Math.cos(a)*(r+16),-3,Math.sin(a)*(r+16));
     if(i<n){const k=i*3;indices.push(k,k+3,k+1,k+1,k+3,k+4,k+1,k+4,k+2,k+2,k+4,k+5);}
   }
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();
   const mat=new THREE.MeshStandardMaterial({color:layer?0x9aa7ad:0x6d7874,roughness:1,side:THREE.DoubleSide});hills.add(new THREE.Mesh(geo,mat));
 }
 // A few warm architectural lights; bounded count, no additional shadow passes.
 const practicalLights:THREE.PointLight[]=[];
 for(const [x,z] of [[-8,8],[8,8],[0,-9]]){
   const lamp=new THREE.PointLight(0xffd2a0,0,13,2);lamp.position.set(x,3.8,z);root.add(lamp);practicalLights.push(lamp);
 }
 const grassBlades:Instance[]=[];
 for(let i=0;i<520;i++){
  const a=rng()*Math.PI*2,r=48+rng()*100,x=Math.cos(a)*r,z=Math.sin(a)*r;
  if(nearRoute(x,z)||occupied(x,z,1.2)||nearPool(x,z,1.2))continue;
  grassBlades.push({x,y:0,z,sx:.5+rng()*.45,sy:.4+rng()*.6,sz:1,ry:rng()*6.2,color:foliagePalette[Math.floor(rng()*foliagePalette.length)]});
 }
 for(const d of CITY_DISTRICTS){
  const x=d.position[0],z=d.position[2],len=Math.hypot(x,z);if(len<15)continue;const ux=x/len,uz=z/len,yaw=Math.atan2(ux,uz),end=len-d.footprintRadius-2;
  for(const side of [-1,1])for(let t=18;t<end;t+=1.35){
    if(rng()>.55)continue;
    const px=ux*t+uz*side*3.35+(rng()-.5)*.35,pz=uz*t-ux*side*3.35+(rng()-.5)*.35;
    grassBlades.push({x:px,y:0,z:pz,sx:.55+rng()*.4,sy:.55+rng()*.7,sz:1,ry:yaw+(rng()>.5?0:1.2),color:foliagePalette[Math.floor(rng()*foliagePalette.length)]});
  }
 }
 const bladeCanvas=document.createElement('canvas');bladeCanvas.width=64;bladeCanvas.height=128;
 const bladePen=bladeCanvas.getContext('2d')!;
 bladePen.clearRect(0,0,64,128);
 for(let i=0;i<7;i++){
  bladePen.fillStyle=`rgba(${40+i*8},${90+i*12},${38+i*4},0.92)`;
  bladePen.beginPath();bladePen.moveTo(32,120);bladePen.quadraticCurveTo(18+i*6,60,28+i*2,8);bladePen.quadraticCurveTo(34,70,32,120);bladePen.fill();
 }
 const bladeTex=new THREE.CanvasTexture(bladeCanvas);bladeTex.colorSpace=THREE.SRGBColorSpace;
 const bladeGeo=new THREE.PlaneGeometry(.7,.9);bladeGeo.translate(0,.45,0);
 const bladeMat=new THREE.MeshStandardMaterial({map:bladeTex,alphaTest:.35,side:THREE.DoubleSide,roughness:.9,metalness:0});
 const grassCards=grassBlades.flatMap(b=>{
  const cell=Math.floor((b.x*13+b.z*7)%12+12)%12;
  const card={x:b.x,y:b.y,z:b.z,sx:b.sx*.9,sy:b.sy,sz:1,ry:b.ry,cellU:(cell%6)/6,cellV:Math.floor(cell/6)/2};
  return [card,{...card,ry:(b.ry||0)+Math.PI/2,cellU:((cell+3)%6)/6}];
 });
 const grass=surfaces&&grassCards.length?instancedCards(root,surfaces.blades,grassCards,'ground'):grassBlades.length?meshBatch(root,bladeGeo,bladeMat,grassBlades,false):null;
 const grassCross=!surfaces&&grassBlades.length?meshBatch(root,bladeGeo,bladeMat,grassBlades.map(b=>({...b,ry:(b.ry||0)+Math.PI/2})),false):null;
 if(surfaces){root.add(createParkland(surfaces.grass));root.add(createLake(waterMat));
  const boulder=new THREE.IcosahedronGeometry(1,1);
  const rocks:Instance[]=[];
  for(let i=0;i<32;i++){const a=i/32*Math.PI*2,r=165+(i%2)*3;rocks.push({x:Math.cos(a)*r,y:.35,z:Math.sin(a)*r,sx:.7+rng()*.5,sy:.45+rng()*.3,sz:.7+rng()*.4,ry:rng()*6});}
  meshBatch(root,boulder,surfaces.rock,rocks,true);
 }
 for(let i=0;i<110;i++){const a=i/110*Math.PI*2;obstacles.push({x:Math.cos(a)*170,z:Math.sin(a)*170,radius:5.4,height:1.3});}
 const grassFull=grass?.count??0;
 let lastQuality:Quality|undefined,lastMode:Mode|undefined;
 function update(t:number,mode:Mode,quality:Quality,software:boolean){
  if(quality!==lastQuality){
    const cheap=quality==='low'||quality==='mobile';
    const detailed=!software&&!cheap;
    limbs.visible=detailed;bloom.visible=detailed;hills.visible=detailed;hedge.castShadow=detailed;trees.castShadow=detailed;
    foliage.visible=detailed||quality==='medium';
    if(leafMesh)leafMesh.visible=detailed;
    const blades=software||cheap?0:quality==='medium'?Math.floor(grassFull*.5):grassFull;
    if(grass)grass.count=blades;if(grassCross)grassCross.count=Math.min(blades,grassBlades.length);
    lastQuality=quality;
  }
  if(!surfaces&&mode!==lastMode){waterMat.color.setHex(mode==='day'?0x477d8d:mode==='dusk'?0x40566d:0x25495c);lastMode=mode;}
  waterNormals.offset.set(t*.009,t*.006);
  for(const lamp of practicalLights)lamp.intensity=!software&&quality!=='low'&&quality!=='mobile'?(mode==='day'?0:mode==='dusk'?18:32):0;
  for(const r of ripples){r.visible=quality!=='low'&&quality!=='mobile'&&!software;const phase=t*.8+Number(r.userData.phase);r.scale.setScalar(1+.12*Math.sin(phase));(r.material as THREE.MeshBasicMaterial).opacity=.11+.09*Math.sin(phase);}
 }
 return {update,obstacles};
}
