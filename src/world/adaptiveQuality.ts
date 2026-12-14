export const QUALITY_TIERS = ['mobile', 'low', 'medium', 'high', 'ultra', 'cinematic'] as const;
export type QualityTier = (typeof QUALITY_TIERS)[number];

const ORDER: QualityTier[] = [...QUALITY_TIERS];

export function nextQuality(tier: QualityTier): QualityTier {
  const index = ORDER.indexOf(tier);
  return ORDER[(index + 1) % ORDER.length];
}

export function qualityAtLeast(tier: QualityTier, minimum: QualityTier) {
  return ORDER.indexOf(tier) >= ORDER.indexOf(minimum);
}

/** Phones start lower. Ultra and Cinematic stay off until someone chooses them. */
export function initialQuality(): QualityTier {
  if (typeof window === 'undefined') return 'high';
  const asked = new URLSearchParams(window.location.search).get('quality');
  if (asked && (QUALITY_TIERS as readonly string[]).includes(asked)) return asked as QualityTier;
  const coarse = window.matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4;
  return coarse ? 'medium' : 'high';
}

export function graphicsApiLabel() {
  const webgpu = typeof navigator !== 'undefined' && 'gpu' in navigator;
  return webgpu
    ? 'WebGL2. This device can do WebGPU, and the city still uses WebGL2 so the existing light and anti-aliasing keep working.'
    : 'WebGL2';
}

export function createAdaptiveScaler(start: QualityTier) {
  let index = ORDER.indexOf(start);
  let ceiling = start;
  let smoothed = 60;
  let slowFrames = 0;
  let fastFrames = 0;
  let warmup = 2.5;

  function sample(dt: number, requested: QualityTier): QualityTier {
    const cap = Math.max(0, ORDER.indexOf(requested));
    if (requested !== ceiling) {
      ceiling = requested;
      index = cap;
      slowFrames = 0;
      fastFrames = 0;
      warmup = 1.2;
    }
    if (index > cap) index = cap;
    warmup = Math.max(0, warmup - dt);
    const fps = 1 / Math.max(dt, 1 / 144);
    smoothed = smoothed * 0.9 + fps * 0.1;
    if (warmup > 0) return ORDER[index];
    if (smoothed < 30) {
      fastFrames = 0;
      slowFrames++;
      if (slowFrames >= 40 && index > 0) {
        index--;
        slowFrames = 0;
        warmup = 1.4;
      }
    } else if (smoothed > 55 && index < cap) {
      slowFrames = 0;
      fastFrames++;
      if (fastFrames >= 180) {
        index++;
        fastFrames = 0;
      }
    } else {
      slowFrames = 0;
      fastFrames = 0;
    }
    return ORDER[index];
  }

  return { sample };
}
