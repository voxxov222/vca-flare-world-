export type QualityTier = 'low' | 'medium' | 'high' | 'ultra';

const ORDER: QualityTier[] = ['low', 'medium', 'high', 'ultra'];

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
