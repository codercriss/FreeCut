import { STILL, type Motion } from "../model/motion";
import type { filterOf } from "../model/filters";
import { effectAmounts } from "../model/effects";
import type { Adjust, Clip } from "../model/types";

const VERTEX = `attribute vec2 p; varying vec2 uv;
void main() { uv = vec2(p.x + 1.0, 1.0 - p.y) / 2.0; gl_Position = vec4(p, 0.0, 1.0); }`;
// same order and weights as the CSS filters in model/look.ts
const FRAGMENT = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec4 look; uniform vec3 tint; uniform vec4 motion; uniform vec4 more; uniform vec2 extra; uniform vec4 fx; uniform float vig; uniform float time; uniform vec2 size; varying vec2 uv; uniform sampler2D image; uniform vec3 k; uniform vec4 key;
vec2 hue(vec3 c) { return vec2(dot(c, vec3(-0.169, -0.331, 0.5)), dot(c, vec3(0.5, -0.419, -0.081))); }
void main() {
  vec2 p = uv;
  if (extra.y > 0.0 && p.x > 0.5) p.x = 1.0 - p.x; // mirror the left half
  if (more.a > 0.0) {
    float zoom = 1.0 - more.a * 0.08; // a little closer, so the edges never show
    p = (p - 0.5) * zoom + 0.5 + more.a * 0.035 * vec2(sin(time * 47.0), cos(time * 39.0));
  }
  if (more.x > 0.0) {
    float band = floor(p.y * 14.0);
    float n = fract(sin(band * 91.7 + floor(time * 9.0) * 13.3) * 437.5);
    if (n > 0.7) p.x += (n - 0.85) * more.x * 0.6;
  }
  if (more.y > 0.0) p.x += sin(p.y * 90.0 + time * 12.0) * 0.004 * more.y;
  if (fx.x > 0.0) {
    float block = 1.0 + fx.x * size.x / 18.0;
    p = (floor(uv * size / block) + 0.5) * block / size;
  }
  vec4 t = texture2D(image, p);
  if (any(notEqual(motion, vec4(0.0)))) {
    t = vec4(0.0);
    for (int i = -6; i <= 6; i++) {
      float k = float(i) / 12.0;
      vec2 q = (p - 0.5) * size * (1.0 - motion.z * k);
      float a0 = -motion.w * k;
      q = vec2(q.x * cos(a0) - q.y * sin(a0), q.x * sin(a0) + q.y * cos(a0)) / size;
      t += texture2D(image, q + 0.5 - motion.xy * k);
    }
    t /= 13.0;
  }
  if (fx.y > 0.0) {
    vec2 r = fx.y * (size.x / 60.0) / size;
    for (int x = -1; x <= 1; x++)
      for (int y = -1; y <= 1; y++) t += texture2D(image, p + vec2(float(x), float(y)) * r);
    t /= 10.0;
  }
  if (more.y > 0.0 || more.x > 0.0) {
    float d = 0.012 * max(more.y, more.x);
    t.r = texture2D(image, p + vec2(d, 0.0)).r;
    t.b = texture2D(image, p - vec2(d, 0.0)).b;
  }
  if (fx.z > 0.0) {
    t.r = texture2D(image, p + vec2(fx.z * 0.03, 0.0)).r;
    t.b = texture2D(image, p - vec2(fx.z * 0.03, 0.0)).b;
  }
  vec3 c = clamp(t.rgb * k.x, 0.0, 1.0);
  c = clamp((c - 0.5) * k.y + 0.5, 0.0, 1.0);
  c = clamp(mix(vec3(dot(c, vec3(0.213, 0.715, 0.072))), c, k.z), 0.0, 1.0);
  if (look.a > 0.0) {
    vec3 g = mix(vec3(dot(c, vec3(0.213, 0.715, 0.072))), c, look.x);
    g = clamp(((g - 0.5) * look.y + 0.5) * tint + look.z, 0.0, 1.0);
    c = mix(c, g, look.a);
  }
  float a = t.a;
  if (key.a > 0.0) a *= smoothstep(key.a, key.a + 0.08, distance(hue(t.rgb), hue(key.rgb)));
  if (more.z > 0.0) {
    vec3 halo = vec3(0.0);
    for (int x = -2; x <= 2; x++)
      for (int y = -2; y <= 2; y++)
        halo += max(texture2D(image, p + vec2(float(x), float(y)) * size.x / 130.0 / size).rgb - 0.45, 0.0);
    c = clamp(c + halo / 25.0 * more.z * 2.4, 0.0, 1.0);
  }
  if (more.y > 0.0) c *= 1.0 - more.y * 0.22 * step(0.5, fract(uv.y * size.y / 4.0));
  if (extra.x > 0.0) c = mix(c, vec3(1.0), extra.x * pow(max(sin(time * 12.566), 0.0), 10.0));
  if (fx.w > 0.0) {
    float noise = fract(sin(dot(uv * size + mod(time, 10.0) * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
    c += (noise - 0.5) * fx.w * 0.6;
  }
  c = clamp(c * (1.0 - vig * smoothstep(0.3, 0.75, distance(uv, vec2(0.5)))), 0.0, 1.0);
  gl_FragColor = vec4(c * a, a);
}`;

/** Recolours pictures with the GPU, because older iPhones ignore `ctx.filter` on a canvas. */
export function createGrader() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl");
  if (!gl) throw new Error("This device cannot apply colour effects (no WebGL).");
  const program = gl.createProgram()!;
  for (const [type, code] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  const k = gl.getUniformLocation(program, "k");
  const key = gl.getUniformLocation(program, "key");
  const lookAt = gl.getUniformLocation(program, "look");
  const more = gl.getUniformLocation(program, "more");
  const motion = gl.getUniformLocation(program, "motion");
  const extra = gl.getUniformLocation(program, "extra");
  const tint = gl.getUniformLocation(program, "tint");
  const [fx, vig, time, size] = ["fx", "vig", "time", "size"].map((n) =>
    gl.getUniformLocation(program, n),
  );

  return (
    source: CanvasImageSource,
    w: number,
    h: number,
    a: Adjust,
    chroma?: Clip["chroma"],
    amounts = effectAmounts(undefined),
    seconds = 0,
    filter: ReturnType<typeof filterOf> = null,
    move: Motion = STILL,
  ): HTMLCanvasElement => {
    gl.uniform4f(motion, move.x, move.y, move.zoom, move.turn);
    const { saturation = 1, contrast = 1, lift = 0, strength = 0 } = filter ?? {};
    gl.uniform4f(more, amounts.glitch, amounts.vhs, amounts.glow, amounts.shake);
    gl.uniform2f(extra, amounts.flash, amounts.mirror);
    gl.uniform4f(lookAt, saturation, contrast, lift, strength);
    gl.uniform3f(tint, ...(filter?.tint ?? [1, 1, 1]));
    gl.uniform4f(fx, amounts.pixelate, amounts.blur, amounts.rgb, amounts.grain);
    gl.uniform1f(vig, amounts.vignette);
    gl.uniform1f(time, seconds);
    gl.uniform2f(size, w, h);
    const n = parseInt(chroma?.color.slice(1) ?? "0", 16);
    const reach = (chroma?.strength ?? 0) / 250;
    gl.uniform4f(key, ((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, reach);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source as TexImageSource);
    gl.uniform3f(k, 1 + a.brightness / 100, 1 + a.contrast / 100, 1 + a.saturation / 100);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return canvas;
  };
}
