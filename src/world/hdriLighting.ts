import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const FILES = {
  day: '/world-assets/sky-day.hdr',
  dusk: '/world-assets/sky-dusk.hdr',
  night: '/world-assets/sky-night.hdr',
} as const;

type Mode = keyof typeof FILES;

/** Image-based lighting from CC0 Poly Haven HDRIs. The room probe stays until a file loads. */
export function createHdriLighting(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const loader = new RGBELoader();
  const cache = new Map<Mode, THREE.Texture>();
  const skies = new Map<Mode, THREE.Texture>();
  let disposed = false;
  let requested: Mode | null = null;
  const loading = new Set<Mode>();

  function show(mode: Mode) {
    const ready = cache.get(mode);
    const sky = skies.get(mode);
    if (ready) scene.environment = ready;
    if (sky) {
      sky.mapping = THREE.EquirectangularReflectionMapping;
      scene.background = sky;
      scene.backgroundBlurriness = 0;
    }
    const environmentIntensity = mode === 'night' ? 0.42 : mode === 'dusk' ? 0.92 : 1.05;
    const backgroundIntensity = mode === 'night' ? 0.4 : mode === 'dusk' ? 0.98 : 1.08;
    scene.environmentIntensity = environmentIntensity;
    scene.backgroundIntensity = backgroundIntensity;
  }

  function apply(mode: Mode) {
    if (disposed) return;
    requested = mode;
    if (cache.has(mode)) {
      show(mode);
      return;
    }
    if (loading.has(mode)) return;
    loading.add(mode);
    loader.load(FILES[mode], (texture) => {
      loading.delete(mode);
      if (disposed) {
        texture.dispose();
        return;
      }
      texture.mapping = THREE.EquirectangularReflectionMapping;
      const target = pmrem.fromEquirectangular(texture);
      skies.set(mode, texture);
      cache.set(mode, target.texture);
      if (requested === mode) show(mode);
    }, undefined, () => {
      loading.delete(mode);
    });
  }

  return {
    apply,
    dispose() {
      disposed = true;
      cache.forEach((texture) => texture.dispose());
      skies.forEach((texture) => texture.dispose());
      cache.clear();
      skies.clear();
      pmrem.dispose();
    },
  };
}
