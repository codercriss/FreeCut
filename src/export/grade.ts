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
uniform vec4 fx; uniform float vig; uniform float time; uniform vec2 size; varying vec2 uv; uniform sampler2D image; uniform vec3 k; uniform vec4 key;
vec2 hue(vec3 c) { return vec2(dot(c, vec3(-0.169, -0.331, 0.5)), dot(c, vec3(0.5, -0.419, -0.081))); }
void main() {
  vec2 p = uv;
  if (fx.x > 0.0) {
    float block = 1.0 + fx.x * size.x / 18.0;
    p = (floor(uv * size / block) + 0.5) * block / size;
  }
  vec4 t = texture2D(image, p);
  if (fx.y > 0.0) {
    vec2 r = fx.y * (size.x / 60.0) / size;
    for (int x = -1; x <= 1; x++)
      for (int y = -1; y <= 1; y++) t += texture2D(image, p + vec2(float(x), float(y)) * r);
    t /= 10.0;
  }
  if (fx.z > 0.0) {
    t.r = texture2D(image, p + vec2(fx.z * 0.03, 0.0)).r;
    t.b = texture2D(image, p - vec2(fx.z * 0.03, 0.0)).b;
  }
  vec3 c = clamp(t.rgb * k.x, 0.0, 1.0);
  c = clamp((c - 0.5) * k.y + 0.5, 0.0, 1.0);
  c = clamp(mix(vec3(dot(c, vec3(0.213, 0.715, 0.072))), c, k.z), 0.0, 1.0);
  float a = t.a;
  if (key.a > 0.0) a *= smoothstep(key.a, key.a + 0.08, distance(hue(t.rgb), hue(key.rgb)));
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
  ): HTMLCanvasElement => {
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
