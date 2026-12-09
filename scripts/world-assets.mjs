import {mkdir,writeFile} from 'node:fs/promises';
const dir=new URL('../public/world-assets/',import.meta.url);
await mkdir(dir,{recursive:true});
const base='https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_pavement/concrete_pavement_';
const assets={
  earth:'https://cdn.jsdelivr.net/npm/three-globe@2.27.4/example/img/earth-blue-marble.jpg',
  pavement:base+'diff_1k.jpg',
  'pavement-normal':base+'nor_gl_1k.jpg'
};
await Promise.all(Object.entries(assets).map(async([name,url])=>{
  const response=await fetch(url,{signal:AbortSignal.timeout(25000)});
  if(!response.ok)throw Error(name+' returned '+response.status);
  const bytes=new Uint8Array(await response.arrayBuffer());
  if(bytes[0]!==255||bytes[1]!==216)throw Error('Expected JPEG '+name);
  await writeFile(new URL(name+'.jpg',dir),bytes);console.log('Bundled '+name+' '+bytes.length+' bytes');
}));
