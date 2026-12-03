// One full-size phone display, including a 2532 × 1170 landscape viewport.
// Larger surfaces share the same pixel budget to bound MSAA and fill costs.
const maxPixels = 3_200_000;

export function renderResolution(maxDimension) {
  let target = 1, ratio = 1;
  let elapsed = 0, frames = 0, healthyWindows = 0;

  function resetTiming() {
    elapsed = 0;
    frames = 0;
    healthyWindows = 0;
  }

  function resize(width, height, deviceRatio) {
    target = Math.min(deviceRatio || 1, Math.sqrt(maxPixels / (width * height)),
      maxDimension / width, maxDimension / height);
    ratio = target;
    resetTiming();
    return ratio;
  }

  function sample(interval) {
    // Ignore a single long task or initial shader compile. Several slow
    // frames must contribute before we resize the drawing buffer mid-play.
    elapsed += Math.min(interval, 150);
    frames++;
    if (elapsed < 1800 || frames < 12) return ratio;

    const average = elapsed / frames;
    elapsed = 0;
    frames = 0;
    if (average > 42) {
      ratio = Math.max(Math.min(target, 1.65), ratio * .82);
      healthyWindows = 0;
    } else {
      // The animation loop targets roughly 30 fps. Wait for several healthy
      // windows before spending the recovered GPU headroom on more pixels.
      healthyWindows = average < 35 ? healthyWindows + 1 : 0;
      if (healthyWindows >= 6) {
        ratio = Math.min(target, ratio / .82);
        healthyWindows = 0;
      }
    }
    return ratio;
  }

  return {resize, sample, resetTiming};
}
