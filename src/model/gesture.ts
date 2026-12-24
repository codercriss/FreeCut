export interface Pose {
  zoom: number;
  x: number;
  y: number;
  rotation: number;
}
export type Point = { x: number; y: number };

const mid = (p: Point[]) => ({
  x: p.reduce((n, q) => n + q.x, 0) / p.length,
  y: p.reduce((n, q) => n + q.y, 0) / p.length,
});
const span = (p: Point[]) => Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y);
const angle = (p: Point[]) => Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x);

/** Where a drag (one finger) or pinch and twist (two) puts a picture, from its pose when the fingers went down. */
export function gesture(
  start: Point[],
  now: Point[],
  frameW: number,
  frameH: number,
  pose: Pose,
): Pose {
  const from = mid(start);
  const to = mid(now);
  const two = start.length > 1 && now.length > 1 && span(start) > 0;
  const turn = two ? ((angle(now) - angle(start)) * 180) / Math.PI : 0;
  return {
    x: pose.x + ((to.x - from.x) / frameW) * 100,
    y: pose.y + ((to.y - from.y) / frameH) * 100,
    zoom: two ? pose.zoom * (span(now) / span(start)) : pose.zoom,
    rotation: pose.rotation + ((((turn + 180) % 360) + 360) % 360) - 180,
  };
}
