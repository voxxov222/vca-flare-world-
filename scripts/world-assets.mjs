import {execFile} from 'node:child_process';
import {mkdir,writeFile,readdir,copyFile,rm} from 'node:fs/promises';
import {promisify} from 'node:util';
const unzip=promisify(execFile);
const dir=new URL('../public/world-assets/',import.meta.url);
await mkdir(dir,{recursive:true});
const base='https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_pavement/concrete_pavement_';
const assets={
  earth:'https://cdn.jsdelivr.net/npm/three-globe@2.27.4/example/img/earth-blue-marble.jpg',
  pavement:base+'diff_1k.jpg',
  'pavement-normal':base+'nor_gl_1k.jpg',
  'pavement-ao':base+'ao_1k.jpg',
  'pavement-rough':base+'rough_1k.jpg',
};
const hdris={
  'sky-day':'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kloofendal_48d_partly_cloudy_puresky_1k.hdr',
  'sky-dusk':'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/venice_sunset_1k.hdr',
  'sky-night':'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/dikhololo_night_1k.hdr',
};
await Promise.all(Object.entries(assets).map(async([name,url])=>{
  const response=await fetch(url,{signal:AbortSignal.timeout(25000)});
  if(!response.ok)throw Error(name+' returned '+response.status);
  const bytes=new Uint8Array(await response.arrayBuffer());
  if(bytes[0]!==255||bytes[1]!==216)throw Error('Expected JPEG '+name);
  await writeFile(new URL(name+'.jpg',dir),bytes);console.log('Bundled '+name+' '+bytes.length+' bytes');
}));
const surfaces={
  asphalt:'asphalt_04',
  concrete:'concrete_panels',
  brick:'brick_wall_006',
  metal:'metal_plate_02',
  bark:'bark_brown_02',
  grass:'grass_ground',
  rock:'rock_wall_02',
};
for (const [name,slug] of Object.entries(surfaces)) {
  const root=`https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/${slug}/${slug}`;
  const maps={diff:`${root}_diff_1k.jpg`,normal:`${root}_nor_gl_1k.jpg`};
  if(name!=='metal'&&name!=='grass') maps.rough=`${root}_rough_1k.jpg`;
  if(name==='grass') maps.rough=`${root}_rough_1k.jpg`;
  for (const [slot,url] of Object.entries(maps)) {
    if(name==='grass'&&slot==='normal') continue;
    const response=await fetch(url,{signal:AbortSignal.timeout(60000)});
    if(!response.ok) throw Error(name+' '+slot+' returned '+response.status);
    const bytes=new Uint8Array(await response.arrayBuffer());
    if(bytes[0]!==255||bytes[1]!==216) throw Error('Expected JPEG '+name+' '+slot);
    await writeFile(new URL(`${name}-${slot}.jpg`,dir),bytes);
    console.log('Bundled '+name+'-'+slot+' '+bytes.length+' bytes');
  }
}
async function atlas(id,colorName,opacityName){
  const response=await fetch(`https://ambientcg.com/get?file=${id}_1K-JPG.zip`,{signal:AbortSignal.timeout(60000)});
  if(!response.ok) throw Error(id+' returned '+response.status);
  const zip=new URL(`../${id}.zip`,dir);
  const extract=new URL(`../${id}-extract/`,dir);
  await writeFile(zip,Buffer.from(await response.arrayBuffer()));
  await unzip('unzip',['-o',zip.pathname,'-d',extract.pathname]);
  const files=await readdir(extract);
  const color=files.find(file=>file.endsWith('_Color.jpg'));
  const opacity=files.find(file=>file.endsWith('_Opacity.jpg'));
  if(!color||!opacity) throw Error('Missing atlas maps for '+id);
  await copyFile(new URL(color,extract),new URL(colorName,dir));
  await copyFile(new URL(opacity,extract),new URL(opacityName,dir));
  await rm(zip);await rm(extract,{recursive:true});
  console.log('Bundled '+id+' atlas');
}
await atlas('LeafSet001','leaves-color.jpg','leaves-opacity.jpg');
await atlas('Foliage004','blades-color.jpg','blades-opacity.jpg');
await Promise.all(Object.entries(hdris).map(async([name,url])=>{
  const response=await fetch(url,{signal:AbortSignal.timeout(60000)});
  if(!response.ok)throw Error(name+' returned '+response.status);
  const bytes=new Uint8Array(await response.arrayBuffer());
  if(bytes[0]!==0x23||bytes[1]!==0x3f)throw Error('Expected Radiance HDR '+name);
  await writeFile(new URL(name+'.hdr',dir),bytes);console.log('Bundled '+name+' '+bytes.length+' bytes');
}));

// Original CC0 vehicle and display track from Innerscene. Inspect the GLB before bundling.
const railResponse=await fetch('https://www.innerscene.com/api/library/light-rail-vehicle-2-sections-on-ballasted-track-52769f3d/download',{signal:AbortSignal.timeout(25000)});
if(!railResponse.ok)throw Error('Rail car download '+railResponse.status);
const railBytes=Buffer.from(await railResponse.arrayBuffer());
if(railBytes.toString('ascii',0,4)!=='glTF')throw Error('Invalid rail model');
const doc=JSON.parse(railBytes.toString('utf8',20,20+railBytes.readUInt32LE(12)));
const fixed=new Set(doc.nodes.flatMap((node,i)=>/ - (Ballast|Concrete sleepers|Rails)$/.test(node.name)?[i]:[]));
if(fixed.size!==3)throw Error('Unexpected rail model structure');
for(const node of doc.nodes)if(node.children)node.children=node.children.filter(i=>!fixed.has(i));
const originalLength=railBytes.readUInt32LE(12),json=Buffer.from(JSON.stringify(doc));
const chunk=Buffer.alloc(Math.ceil(json.length/4)*4,32);json.copy(chunk);
const output=Buffer.concat([railBytes.subarray(0,20),chunk,railBytes.subarray(20+originalLength)]);
output.writeUInt32LE(output.length,8);output.writeUInt32LE(chunk.length,12);
await writeFile(new URL('light-rail.glb',dir),output);
console.log('Bundled two-section light rail vehicle',output.length,'bytes');
