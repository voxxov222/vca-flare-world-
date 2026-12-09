import * as THREE from 'three';

export type HumanAppearance={skin:string;hair:string;hairStyle:'short'|'long'|'bald';outfit:'business'|'casual'|'armor'};
export const DEFAULT_HUMAN:HumanAppearance={skin:'#b98564',hair:'#392c26',hairStyle:'short',outfit:'business'};
export function normalizeHuman(value:unknown):HumanAppearance{
 const v=(value&&typeof value==='object'?value:{}) as Partial<HumanAppearance>;
 const hex=(x:unknown,f:string)=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x)?x:f;
 return {skin:hex(v.skin,DEFAULT_HUMAN.skin),hair:hex(v.hair,DEFAULT_HUMAN.hair),hairStyle:v.hairStyle==='long'||v.hairStyle==='bald'?v.hairStyle:'short',outfit:v.outfit==='casual'||v.outfit==='armor'?v.outfit:'business'};
}
const material=(color:number|string,roughness=.8,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
export function createHumanAvatar(accentHex:number,shadowTex?:THREE.Texture,appearance:HumanAppearance=DEFAULT_HUMAN){
 const group=new THREE.Group(),body=new THREE.Group();group.add(body);
 const obsidianMat=material(0x253144,.86),armorMat=material(0xe4e9ed,.8),accentMat=material(accentHex,.55),skin=material(appearance.skin,.86),hair=material(appearance.hair,.92),shoe=material(0x202126,.57),eye=material(0xf5f4ec,.5),iris=material(0x342c29,.45),lip=material(0x845449,.85);
 const ellipsoid=(parent:THREE.Object3D,mat:THREE.Material,x:number,y:number,z:number,sx:number,sy:number,sz:number,detail=16)=>{
   const m=new THREE.Mesh(new THREE.SphereGeometry(1,detail,Math.max(8,detail-4)),mat);m.scale.set(sx,sy,sz);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;
 };
 const limb=(parent:THREE.Object3D,mat:THREE.Material,x:number,y:number,z:number,rt:number,rb:number,h:number,sx=1,sz=1)=>{
   const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,12),mat);m.position.set(x,y,z);m.scale.set(sx,1,sz);m.castShadow=true;parent.add(m);return m;
 };
 if(shadowTex){const m=new THREE.Mesh(new THREE.CircleGeometry(.53,24),new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,opacity:.46,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.y=.013;group.add(m);}
 const torso=new THREE.Group();torso.position.y=1.12;body.add(torso);
 const jacket=limb(torso,obsidianMat,0,.10,0,.225,.17,.49,1,.62);
 ellipsoid(torso,obsidianMat,0,.29,0,.235,.10,.143);
 const pelvis=ellipsoid(body,obsidianMat,0,.88,0,.175,.125,.12);
 const shirt=new THREE.Mesh(new THREE.PlaneGeometry(.16,.32),armorMat);shirt.rotation.y=Math.PI;shirt.position.set(0,.15,-.145);torso.add(shirt);
 const tie=new THREE.Mesh(new THREE.PlaneGeometry(.045,.23),accentMat);tie.rotation.y=Math.PI;tie.position.set(0,.17,-.151);torso.add(tie);
 const lapels:THREE.Mesh[]=[];
 for(const side of [-1,1]){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute([side*.07,.35,-.151,side*.16,.24,-.157,side*.025,.02,-.148],3));geo.computeVertexNormals();const mat=material(0x334054,.8);mat.side=THREE.DoubleSide;const m=new THREE.Mesh(geo,mat);torso.add(m);lapels.push(m);}
 const neck=limb(body,skin,0,1.48,0,.066,.072,.12);
 const head=new THREE.Group();head.position.set(0,1.65,0);body.add(head);
 ellipsoid(head,skin,0,0,0,.112,.145,.103,24);
 ellipsoid(head,skin,0,-.075,-.015,.088,.065,.087,20);
 ellipsoid(head,skin,0,-.012,-.108,.026,.045,.03,16);
 ellipsoid(head,lip,0,-.066,-.099,.039,.010,.014);
 for(const side of [-1,1]){
   ellipsoid(head,skin,side*.110,-.012,0,.025,.043,.025);
   ellipsoid(head,eye,side*.042,.027,-.093,.028,.014,.017);
   ellipsoid(head,iris,side*.042,.027,-.107,.010,.011,.006);
   ellipsoid(head,hair,side*.043,.053,-.095,.032,.006,.008);
 }
 const scalp=ellipsoid(head,hair,0,.064,.018,.116,.102,.109,20);
 const longHair=ellipsoid(head,hair,0,-.024,.074,.113,.16,.075,20);
 const helmet=ellipsoid(head,armorMat,0,.014,0,.136,.163,.127,20);
 const visor=ellipsoid(head,accentMat,0,.018,-.114,.108,.044,.025,16);
 const arms:THREE.Group[]=[],legs:THREE.Group[]=[],knees:THREE.Group[]=[],elbows:THREE.Group[]=[];
 for(const side of [-1,1]){
   const hip=new THREE.Group();hip.position.set(side*.095,.88,0);body.add(hip);legs.push(hip);
   limb(hip,obsidianMat,0,-.19,0,.081,.065,.36,1,.92);
   const knee=new THREE.Group();knee.position.y=-.38;hip.add(knee);knees.push(knee);
   limb(knee,obsidianMat,0,-.18,0,.064,.044,.36,1,.92);
   ellipsoid(knee,shoe,0,-.407,-.045,.065,.05,.128,16);
   const shoulder=new THREE.Group();shoulder.position.set(side*.23,1.38,0);shoulder.rotation.z=side*.09;body.add(shoulder);arms.push(shoulder);
   ellipsoid(shoulder,obsidianMat,0,-.04,0,.082,.09,.078);
   limb(shoulder,obsidianMat,0,-.135,0,.072,.054,.25);
   const elbow=new THREE.Group();elbow.position.y=-.265;shoulder.add(elbow);elbows.push(elbow);
   limb(elbow,obsidianMat,0,-.115,0,.053,.043,.22);
   limb(elbow,armorMat,0,-.222,0,.044,.044,.035);
   ellipsoid(elbow,skin,0,-.282,-.01,.041,.062,.027);
 }
 const coreLight=tie;
 function applyAppearance(a:HumanAppearance){
   skin.color.set(a.skin);hair.color.set(a.hair);
   scalp.visible=a.hairStyle!=='bald';longHair.visible=a.hairStyle==='long';
   helmet.visible=visor.visible=a.outfit==='armor';shirt.visible=a.outfit==='business';tie.visible=a.outfit==='business';
   lapels.forEach(m=>m.visible=a.outfit==='business');
   obsidianMat.roughness=a.outfit==='armor'?.38:.87;obsidianMat.metalness=a.outfit==='armor'?.45:0;
   jacket.scale.z=a.outfit==='armor'?.8:.62;
 }
 function animate(swing:number,stride:number,time:number){
   const movement=Math.min(1,Math.abs(stride));legs[0].rotation.x=swing;legs[1].rotation.x=-swing;
   arms[0].rotation.x=-swing*.85;arms[1].rotation.x=swing*.85;
   knees[0].rotation.x=Math.max(0,-swing)*.9;knees[1].rotation.x=Math.max(0,swing)*.9;
   elbows[0].rotation.x=-.12-Math.abs(swing)*.4;elbows[1].rotation.x=-.12-Math.abs(swing)*.4;
   body.position.y=Math.sin(time*2.0)*.003+Math.abs(swing)*.025*movement;
   torso.rotation.z=swing*.045;
 }
 applyAppearance(appearance);
 return {group,body,leftLeg:legs[0],rightLeg:legs[1],torso,coreLight,obsidianMat,armorMat,accentMat,head,visor,arms,helmet,applyAppearance,animate};
}
