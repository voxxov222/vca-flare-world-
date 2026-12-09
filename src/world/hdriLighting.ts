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
  let disposed = false;
  let requested: Mode | null = null;
  const loading = new Set<Mode>();

  function apply(mode: Mode) {
    if (disposed) return;
    requested = mode;
    const ready = cache.get(mode);
    if (ready) {
      scene.environment = ready;
      scene.environmentIntensity = mode === 'night' ? 0.55 : mode === 'dusk' ? 0.85 : 1;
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
      const target = pmrem.fromEquirectangular(texture);
      texture.dispose();
      cache.set(mode, target.texture);
      if (requested === mode) {
        scene.environment = target.texture;
        scene.environmentIntensity = mode === 'night' ? 0.55 : mode === 'dusk' ? 0.85 : 1;
      }
    }, undefined, () => {
      loading.delete(mode);
    });
  }

  return {
    apply,
    dispose() {
      disposed = true;
      cache.forEach((texture) => texture.dispose());
      cache.clear();
      pmrem.dispose();
    },
  };
}
