export const SHAPES = [
  { ratio: "16:9", width: 1920, height: 1080 },
  { ratio: "9:16", width: 1080, height: 1920 },
  { ratio: "1:1", width: 1080, height: 1080 },
  { ratio: "4:5", width: 1080, height: 1350 },
];

/** A canvas the shape of a picture: long edge 1920, even numbers (video encoders need them). */
export function shapeOf(width: number, height: number) {
  const k = 1920 / Math.max(width, height);
  const even = (n: number) => Math.round((n * k) / 2) * 2;
  return { ratio: "Original", width: even(width), height: even(height) };
}
