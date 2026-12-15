import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export type TimeMode = 'day' | 'dusk' | 'night';

type CardItem = {
  x: number; y: number; z: number;
  sx: number; sy: number; sz: number;
  rx?: number; ry?: number; rz?: number;
  cellU?: number; cellV?: number;
};

type SurfaceFiles = { diff: string; nor?: string; rough?: string };

const SURFACES: Record<string, SurfaceFiles> = {
  asphalt: { diff: 'asphalt-diff.jpg', nor: 'asphalt-normal.jpg', rough: 'asphalt-rough.jpg' },
  concrete: { diff: 'concrete-diff.jpg', nor: 'concrete-normal.jpg', rough: 'concrete-rough.jpg' },
  brick: { diff: 'brick-diff.jpg', nor: 'brick-normal.jpg', rough: 'brick-rough.jpg' },
  metal: { diff: 'metal-diff.jpg', nor: 'metal-normal.jpg' },
  bark: { diff: 'bark-diff.jpg', nor: 'bark-normal.jpg', rough: 'bark-rough.jpg' },
  grass: { diff: 'grass-diff.jpg', rough: 'grass-rough.jpg' },
  rock: { diff: 'rock-diff.jpg', nor: 'rock-normal.jpg', rough: 'rock-rough.jpg' },
};

const WORLD_VERTEX = `
vec4 photoWorld = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  photoWorld = instanceMatrix * photoWorld;
#endif
photoWorld = modelMatrix * photoWorld;
vPhotoWorld = photoWorld.xyz;
vec3 photoObjectN = objectNormal;
#ifdef USE_INSTANCING
  photoObjectN = mat3(instanceMatrix) * photoObjectN;
#endif
vPhotoNormal = normalize(mat3(modelMatrix) * photoObjectN);
vec3 photoAbsN = abs(vPhotoNormal);
vec2 photoWuv = photoAbsN.y >= photoAbsN.x && photoAbsN.y >= photoAbsN.z
  ? vPhotoWorld.xz
  : photoAbsN.x >= photoAbsN.z ? vPhotoWorld.zy : vPhotoWorld.xy;
photoWuv *= uUvScale;
#ifdef USE_MAP
  vMapUv = photoWuv;
#endif
#ifdef USE_NORMALMAP
  vNormalMapUv = photoWuv;
#endif
#ifdef USE_ROUGHNESSMAP
  vRoughnessMapUv = photoWuv;
#endif
#ifdef USE_AOMAP
  vAoMapUv = photoWuv;
#endif
#include <project_vertex>
`;

const ROOM_FRAGMENT = `
vec3 photoN = normalize(vPhotoNormal);
vec2 photoFace;
vec3 photoT;
vec3 photoB;
if (abs(photoN.y) > 0.72) {
  photoFace = vPhotoWorld.xz;
  photoT = vec3(1.0, 0.0, 0.0);
  photoB = vec3(0.0, 0.0, 1.0);
} else if (abs(photoN.x) > abs(photoN.z)) {
  photoFace = vec2(vPhotoWorld.z, vPhotoWorld.y);
  photoT = vec3(0.0, 0.0, 1.0);
  photoB = vec3(0.0, 1.0, 0.0);
} else {
  photoFace = vec2(vPhotoWorld.x, vPhotoWorld.y);
  photoT = vec3(1.0, 0.0, 0.0);
  photoB = vec3(0.0, 1.0, 0.0);
}
vec2 photoCell = photoFace / vec2(0.86, 1.12);
vec2 photoId = floor(photoCell);
vec2 photoF = fract(photoCell);
float photoSeed = fract(sin(dot(photoId, vec2(127.1, 311.7))) * 43758.5453);
float photoMargin = mix(0.22, 0.07, uWindow);
float photoGlass = smoothstep(photoMargin, photoMargin + 0.025, photoF.x);
photoGlass *= smoothstep(1.0 - photoMargin, 1.0 - photoMargin - 0.025, photoF.x);
photoGlass *= smoothstep(photoMargin + 0.05, photoMargin + 0.08, photoF.y);
photoGlass *= smoothstep(1.0 - photoMargin, 0.97 - photoMargin, photoF.y);
if (abs(photoN.y) > 0.72) photoGlass = 0.0;
vec3 photoView = normalize(cameraPosition - vPhotoWorld);
vec2 photoSlide = vec2(dot(photoView, photoT), dot(photoView, photoB)) / max(0.3, abs(dot(photoView, photoN)));
vec3 photoRo = vec3(photoF * 2.0 - 1.0, 0.0);
vec3 photoRd = normalize(vec3(-photoSlide * 0.9, 1.0));
float photoHit = 1.45 / max(photoRd.z, 0.2);
vec2 photoBack = clamp(photoRo.xy + photoRd.xy * photoHit, vec2(-1.0), vec2(1.0));
vec3 photoWall = mix(vec3(0.46, 0.39, 0.32), vec3(0.27, 0.33, 0.39), photoSeed);
photoWall = mix(photoWall, vec3(0.58, 0.52, 0.45), step(0.84, photoSeed));
float photoShade = 0.42 + 0.58 * smoothstep(-0.8, 0.9, photoBack.y);
float photoLamp = smoothstep(0.46, 0.0, length(photoBack - vec2(0.0, 0.42)));
float photoOccupied = step(0.36, photoSeed);
vec3 photoRoom = photoWall * photoShade * (0.28 + 0.45 * (1.0 - uNight));
photoRoom += vec3(1.0, 0.76, 0.46) * photoLamp * photoOccupied * (0.12 + 1.25 * uNight);
diffuseColor.rgb = mix(diffuseColor.rgb, photoRoom, photoGlass);
metalnessFactor = mix(metalnessFactor, 0.02, photoGlass);
roughnessFactor = mix(roughnessFactor, mix(0.16, 0.045, uNight), photoGlass);
totalEmissiveRadiance += photoRoom * photoGlass * photoOccupied * (0.03 + 0.95 * uNight);
#include <emissivemap_fragment>
`;

function compileMapped(material: THREE.Material, uvScale: number, rooms: boolean, windowAmount = 0) {
  const night = { value: 0 };
  const scale = { value: uvScale };
  const opening = { value: windowAmount };
  material.userData.night = night;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uUvScale = scale;
    shader.uniforms.uNight = night;
    shader.uniforms.uWindow = opening;
    shader.vertexShader = `varying vec3 vPhotoWorld;\nvarying vec3 vPhotoNormal;\nuniform float uUvScale;\n${shader.vertexShader}`;
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', WORLD_VERTEX);
    if (rooms) {
      shader.fragmentShader = `varying vec3 vPhotoWorld;\nvarying vec3 vPhotoNormal;\nuniform float uNight;\nuniform float uWindow;\n${shader.fragmentShader}`;
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', ROOM_FRAGMENT);
    }
  };
  return material;
}

const startedLoads = new Set<string>();

function loadMap(file: string, colorSpace: boolean, anisotropy: number) {
  if (startedLoads.has(file)) return;
  startedLoads.add(file);
  const loader = new THREE.TextureLoader();
  loader.load(`/world-assets/${file}`, (texture) => {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = anisotropy;
    if (colorSpace) texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    const targets = pending.get(file);
    if (!targets) return;
    for (const target of targets) target(texture);
  }, undefined, () => undefined);
}

const pending = new Map<string, Array<(texture: THREE.Texture) => void>>();

function whenLoaded(file: string, apply: (texture: THREE.Texture) => void) {
  const queue = pending.get(file) ?? [];
  queue.push(apply);
  pending.set(file, queue);
}

function bindMaps(material: THREE.MeshStandardMaterial, kind: string, anisotropy: number) {
  const files = SURFACES[kind];
  whenLoaded(files.diff, (texture) => {
    material.map = texture;
    material.needsUpdate = true;
  });
  if (files.nor) {
    whenLoaded(files.nor, (texture) => {
      material.normalMap = texture;
      material.normalScale = new THREE.Vector2(0.85, 0.85);
      material.needsUpdate = true;
    });
  }
  if (files.rough) {
    whenLoaded(files.rough, (texture) => {
      material.roughnessMap = texture;
      material.needsUpdate = true;
    });
  }
  loadMap(files.diff, true, anisotropy);
  if (files.nor) loadMap(files.nor, false, anisotropy);
  if (files.rough) loadMap(files.rough, false, anisotropy);
}

function standard(color: number, roughness: number, metalness: number, kind: string, uvScale: number, anisotropy: number, rooms = false, windowAmount = 0) {
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    envMapIntensity: kind === 'metal' ? 1.15 : 0.85,
  });
  material.userData.dryRoughness = roughness;
  material.userData.dryEnv = material.envMapIntensity;
  compileMapped(material, uvScale, rooms, windowAmount);
  bindMaps(material, kind, anisotropy);
  return material;
}

function cardMaterial(colorFile: string, alphaFile: string, wind: number, near: number, far: number, anisotropy: number) {
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
  });
  const time = { value: 0 };
  const windUniform = { value: wind };
  const cell = { value: new THREE.Vector2(1, 1) };
  material.userData.time = time;
  material.userData.cell = cell;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.uniforms.uWind = windUniform;
    shader.uniforms.uCell = cell;
    shader.vertexShader = `attribute vec2 leafCell;\nvarying float vFade;\nuniform float uTime;\nuniform float uWind;\nuniform vec2 uCell;\n${shader.vertexShader}`;
    shader.vertexShader = shader.vertexShader
      .replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_MAP
  vMapUv = uv * uCell + leafCell;
#endif
#ifdef USE_ALPHAMAP
  vAlphaMapUv = uv * uCell + leafCell;
#endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
float photoSway = sin(uTime * 1.65 + float(gl_InstanceID) * 0.37) * uWind * transformed.y;
transformed.x += photoSway;
transformed.z += photoSway * 0.4;`)
      .replace('#include <project_vertex>', `vec4 photoWorld = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  photoWorld = instanceMatrix * photoWorld;
#endif
photoWorld = modelMatrix * photoWorld;
vFade = smoothstep(${far.toFixed(1)}, ${near.toFixed(1)}, length(photoWorld.xyz - cameraPosition));
#include <project_vertex>`);
    shader.fragmentShader = `varying float vFade;\n${shader.fragmentShader}`;
    shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', `diffuseColor.a *= vFade;\n#include <alphatest_fragment>`);
  };
  whenLoaded(colorFile, (texture) => {
    material.map = texture;
    material.needsUpdate = true;
  });
  whenLoaded(alphaFile, (texture) => {
    material.alphaMap = texture;
    material.needsUpdate = true;
  });
  loadMap(colorFile, true, anisotropy);
  loadMap(alphaFile, false, anisotropy);
  return material;
}

export type SurfaceLibrary = {
  asphalt: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  brick: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  rock: THREE.MeshStandardMaterial;
  glassFacade: THREE.MeshStandardMaterial;
  brickFacade: THREE.MeshStandardMaterial;
  concreteFacade: THREE.MeshStandardMaterial;
  leaves: THREE.MeshStandardMaterial;
  blades: THREE.MeshStandardMaterial;
  canopy: THREE.MeshStandardMaterial;
  water: THREE.MeshPhysicalMaterial;
  setCell(material: THREE.Material, columns: number, rows: number): void;
  setAtmosphere(mode: TimeMode, time: number, wet: number): void;
};

let current: SurfaceLibrary | null = null;

export function installSurfaces(renderer: THREE.WebGLRenderer): SurfaceLibrary {
  if (current) return current;
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const asphalt = standard(0xffffff, 0.92, 0.04, 'asphalt', 0.16, anisotropy);
  const concrete = standard(0xffffff, 0.86, 0.02, 'concrete', 0.28, anisotropy);
  const brick = standard(0xffffff, 0.84, 0.02, 'brick', 0.42, anisotropy);
  const metal = standard(0xffffff, 0.38, 0.78, 'metal', 0.55, anisotropy);
  const bark = standard(0xffffff, 0.9, 0.02, 'bark', 0.7, anisotropy);
  const grass = standard(0xffffff, 0.95, 0, 'grass', 0.11, anisotropy);
  const rock = standard(0xffffff, 0.94, 0.02, 'rock', 0.09, anisotropy);
  const glassFacade = standard(0xb7c0c6, 0.42, 0.72, 'metal', 0.7, anisotropy, true, 0.9);
  const brickFacade = standard(0xffffff, 0.84, 0.06, 'brick', 0.42, anisotropy, true, 0.62);
  const concreteFacade = standard(0xffffff, 0.88, 0.04, 'concrete', 0.32, anisotropy, true, 0.5);
  const leaves = cardMaterial('leaves-color.jpg', 'leaves-opacity.jpg', 0.07, 48, 110, anisotropy);
  const blades = cardMaterial('blades-color.jpg', 'blades-opacity.jpg', 0.16, 22, 55, anisotropy);
  const canopy = new THREE.MeshStandardMaterial({
    color: 0x6f8a4e,
    roughness: 0.9,
    transparent: true,
    opacity: 1,
    depthWrite: false,
  });
  canopy.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying float vFade;\n${shader.vertexShader}`.replace('#include <project_vertex>', `vec4 photoWorld = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  photoWorld = instanceMatrix * photoWorld;
#endif
photoWorld = modelMatrix * photoWorld;
vFade = smoothstep(80.0, 130.0, length(photoWorld.xyz - cameraPosition));
#include <project_vertex>`);
    shader.fragmentShader = `varying float vFade;\n${shader.fragmentShader}`.replace('#include <opaque_fragment>', `diffuseColor.a *= vFade;\n#include <opaque_fragment>`);
  };
  const water = new THREE.MeshPhysicalMaterial({
    color: 0x8eadae,
    metalness: 0.04,
    roughness: 0.07,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.55,
    ior: 1.33,
  });
  const facades = [glassFacade, brickFacade, concreteFacade];
  const wettable = [asphalt, concrete, grass];
  current = {
    asphalt, concrete, brick, metal, bark, grass, rock,
    glassFacade, brickFacade, concreteFacade, leaves, blades, canopy, water,
    setCell(material, columns, rows) {
      const cell = material.userData.cell as { value: THREE.Vector2 } | undefined;
      if (cell) cell.value.set(1 / columns, 1 / rows);
    },
    setAtmosphere(mode, time, wet) {
      const night = mode === 'night' ? 1 : mode === 'dusk' ? 0.55 : 0;
      for (const facade of facades) {
        const uniform = facade.userData.night as { value: number } | undefined;
        if (uniform) uniform.value = night;
      }
      const leafTime = leaves.userData.time as { value: number } | undefined;
      const bladeTime = blades.userData.time as { value: number } | undefined;
      if (leafTime) leafTime.value = time;
      if (bladeTime) bladeTime.value = time;
      for (const material of wettable) {
        const dryRough = Number(material.userData.dryRoughness ?? material.roughness);
        const dryEnv = Number(material.userData.dryEnv ?? material.envMapIntensity);
        material.roughness = THREE.MathUtils.lerp(dryRough, 0.16, wet);
        material.envMapIntensity = THREE.MathUtils.lerp(dryEnv, 1.5, wet);
      }
      water.roughness = THREE.MathUtils.lerp(0.07, 0.02, wet);
      water.color.setHex(mode === 'day' ? 0x8eadae : mode === 'dusk' ? 0x8a6d62 : 0x1b3944);
    },
  };
  current.setCell(leaves, 1, 1);
  current.setCell(blades, 1, 1);
  return current;
}

export function releaseSurfaces() {
  current = null;
  pending.clear();
  startedLoads.clear();
}

export function instancedCards(root: THREE.Object3D, material: THREE.Material, items: CardItem[], anchor: 'center' | 'ground') {
  if (!items.length) return null;
  const geometry = new THREE.PlaneGeometry(1, 1);
  if (anchor === 'ground') geometry.translate(0, 0.5, 0);
  const cells = new Float32Array(items.length * 2);
  const dummy = new THREE.Object3D();
  items.forEach((item, index) => {
    cells[index * 2] = item.cellU ?? 0;
    cells[index * 2 + 1] = item.cellV ?? 0;
    dummy.position.set(item.x, item.y, item.z);
    dummy.rotation.set(item.rx ?? 0, item.ry ?? 0, item.rz ?? 0);
    dummy.scale.set(item.sx, item.sy, item.sz);
    dummy.updateMatrix();
    items[index] = item;
  });
  geometry.setAttribute('leafCell', new THREE.InstancedBufferAttribute(cells, 2));
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  items.forEach((item, index) => {
    dummy.position.set(item.x, item.y, item.z);
    dummy.rotation.set(item.rx ?? 0, item.ry ?? 0, item.rz ?? 0);
    dummy.scale.set(item.sx, item.sy, item.sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  root.add(mesh);
  return mesh;
}

export function createParkland(material: THREE.Material) {
  const geometry = new THREE.RingGeometry(152, 420, 160, 24);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const radius = Math.hypot(x, y);
    const angle = Math.atan2(y, x);
    let height = 0;
    if (radius > 168 && radius < 218) {
      const basin = Math.min(
        THREE.MathUtils.smoothstep(radius, 168, 178),
        THREE.MathUtils.smoothstep(radius, 218, 206),
      );
      height = -0.95 * basin;
    }
    if (radius > 230) {
      const noise = Math.sin(angle * 3) * 0.8 + Math.sin(angle * 7 + 1.4) * 0.5 + Math.sin(angle * 15) * 0.28;
      height += THREE.MathUtils.smoothstep(radius, 240, 400) * (6 + noise * 8);
    }
    position.setZ(i, height);
  }
  geometry.computeVertexNormals();
  geometry.rotateX(-Math.PI / 2);
  const uv = geometry.attributes.uv;
  const placed = geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, placed.getX(i) * 0.045, placed.getZ(i) * 0.045);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = 0.02;
  mesh.receiveShadow = true;
  return mesh;
}

export function createLake(material: THREE.Material) {
  const geometry = new THREE.RingGeometry(178, 208, 120, 1);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = -0.16;
  mesh.receiveShadow = true;
  return mesh;
}

export function createGradePass() {
  const night = { value: 0 };
  const material = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: null },
      uNight: night,
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uNight;
      void main(){
        vec4 color = texture2D(tDiffuse, vUv);
        float vig = smoothstep(0.95, 0.32, length(vUv - 0.5));
        color.rgb *= mix(0.8, 1.0, vig);
        color.rgb = mix(color.rgb, color.rgb * vec3(1.03, 1.0, 0.96), 0.16 * (1.0 - uNight));
        gl_FragColor = color;
      }`,
  });
  material.toneMapped = false;
  return { pass: new ShaderPass(material), night };
}

export function createRain(scene: THREE.Scene) {
  const count = 520;
  const geometry = new THREE.PlaneGeometry(0.018, 0.85);
  const material = new THREE.MeshBasicMaterial({
    color: 0xd7e6f0,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  const seeds = Array.from({ length: count }, () => ({
    x: (Math.random() - 0.5) * 26,
    y: Math.random() * 14,
    z: (Math.random() - 0.5) * 26,
    speed: 8 + Math.random() * 6,
  }));
  const dummy = new THREE.Object3D();
  return {
    update(camera: THREE.Camera, enabled: boolean, quality: string) {
      const active = enabled && quality !== 'low' && quality !== 'mobile';
      mesh.visible = active;
      if (!active) return;
      const time = performance.now() * 0.001;
      for (let i = 0; i < count; i++) {
        const seed = seeds[i];
        const y = ((seed.y - time * seed.speed) % 14 + 14) % 14;
        dummy.position.set(camera.position.x + seed.x, camera.position.y - 5 + y, camera.position.z + seed.z);
        dummy.rotation.set(0.15, 0, 0.04);
        dummy.scale.set(1, 0.75 + seed.speed * 0.04, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
