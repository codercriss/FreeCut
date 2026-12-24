import type { Clip } from "./types";

export type Mask = NonNullable<Clip["mask"]>;

/** The mask's half width and half height, and corner radius, for a picture w × h. Shared by preview and export. */
export function maskBox({ shape, size }: Mask, w: number, h: number) {
  const k = size / 100;
  if (shape === "circle") {
    const r = (Math.min(w, h) / 2) * k;
    return { x: r, y: r, round: r };
  }
  if (shape === "cinema") return { x: w / 2, y: (h / 2) * 0.76 * k, round: 0 };
  return { x: (w / 2) * k, y: (h / 2) * k, round: Math.min(w, h) * 0.08 * k };
}

/** The preview's clip-path. The picture is fitted inside the frame, so percentages allow for the bars. */
export function maskPath(mask: Mask | undefined, picture: number, frame: number): string {
  if (!mask) return "none";
  const w = Math.min(picture, frame); // in units of the frame's height
  const h = w / picture;
  const { x, y, round } = maskBox(mask, w, h);
  const pc = (v: number, of: number) => `${+((v / of) * 100).toFixed(2)}%`;
  const side = pc(frame / 2 - x, frame);
  const top = pc(0.5 - y, 1);
  return `inset(${top} ${side} ${top} ${side} round ${pc(round, frame)} / ${pc(round, 1)})`;
}
