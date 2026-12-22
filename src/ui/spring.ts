/**
 * A damped spring from 0 to 1, sampled as evenly spaced progress values for Web Animations. `damping` below 1
 * overshoots a little and settles, which is what makes movement feel physical.
 */
export function springCurve(stiffness = 320, damping = 0.72, steps = 30, seconds = 0.5): number[] {
  const w = Math.sqrt(stiffness);
  const wd = w * Math.sqrt(1 - damping * damping);
  return Array.from({ length: steps + 1 }, (_, i) => {
    if (i === steps) return 1;
    const t = (i / steps) * seconds;
    const decay = Math.exp(-damping * w * t);
    return 1 - decay * (Math.cos(wd * t) + ((damping * w) / wd) * Math.sin(wd * t));
  });
}

export const reducedMotion = (): boolean =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
