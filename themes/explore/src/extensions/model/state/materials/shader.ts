// Puts a look (looks.ts) and a material's own numbers and switches together: the code of its shader, and
// the textures it needs.
import { LOOKS, type Look } from "./looks.ts";
import { isPlain, type Material } from "./material.ts";

/** the game writes its switches in capitals, and nothing else in the looks is */
const SWITCH = /\b[A-Z][A-Z0-9_]{4,}\b/g;

/** what every look may use, before its own code */
const START = `
precision highp float;
in vec3 facing;
in vec3 place;
in vec2 spot;
uniform vec3 eye;
uniform vec3 right;
uniform vec3 up;
uniform vec2 canvas;
uniform float seconds;
/** 1 draws what is solid, 0 what shines through */
uniform float isSolid;
out vec4 color;
vec2 uv;
vec2 onScreen;
vec2 ball;
vec3 normal;
float front;
float light;

float edge(float thickness, float softness) {
  float start = 1.0 - thickness - softness;
  return smoothstep(start, max(1.0 - thickness, start + 0.001), 1.0 - front);
}
float strongest(vec3 value) {
  return clamp(max(value.r, max(value.g, value.b)), 0.0, 1.0);
}
/** a small bright spot, as from a light above the camera */
float highlight(float sharpness) {
  vec3 halfway = normalize(normalize(eye - place) + normalize(up * 0.8 + right * 0.3));
  return pow(max(dot(normal, halfway), 0.0), max(sharpness, 1.0));
}
/** a colour from left to right on a picture, there and back */
vec4 ramp(sampler2D picture, float at) {
  return texture(picture, vec2(abs(fract(at * 0.5) * 2.0 - 1.0) * 0.98 + 0.01, 0.5));
}
vec4 moving(sampler2D picture, vec4 tile, vec4 speed) {
  return texture(picture, uv * tile.xy + seconds * speed.xy);
}
/** one frame of a picture with several, counted from its top left */
vec4 frameOf(sampler2D picture, vec2 at, vec2 grid, float number) {
  vec2 size = max(grid, 1.0);
  float which = mod(number, size.x * size.y);
  vec2 cell = vec2(mod(which, size.x), floor(which / size.x));
  return texture(picture, (cell + clamp(at, 0.005, 0.995)) / size);
}
`;

const END = `
void main() {
  uv = spot;
  onScreen = gl_FragCoord.xy / canvas.y;
  onScreen.y = 1.0 - onScreen.y;
  normal = normalize(gl_FrontFacing ? facing : -facing);
  front = clamp(dot(normal, normalize(eye - place)), 0.0, 1.0);
  ball = vec2(dot(normal, right), -dot(normal, up)) * 0.49 + 0.5;
  light = 0.86 + 0.2 * dot(normal, normalize(vec3(0.3, 0.8, 0.6)));
  vec4 seen = look();
  seen.a = clamp(seen.a, 0.0, 1.0);
  bool isFull = seen.a > 0.96;
  if (isFull != (isSolid > 0.5) || seen.a < 0.01) discard;
  color = vec4(clamp(seen.rgb, 0.0, 1.0), 1.0) * (isFull ? 1.0 : seen.a);
}`;

export const lookOf = ({ shader }: Material): Look | undefined => LOOKS[shader];

/** whether a look changes on its own */
export const isMoving = ({ code }: Look) => /\bseconds\b|\bmoving\(/.test(code);

const isOn = (look: Look, { switches }: Material, name: string) =>
  switches.get(name) ?? look.switches?.includes(name) ?? false;

/** a texture of a look: its file, or the colour it has when the material does not use it */
export interface Picture {
  name: string;
  path: string;
  isWhite: boolean;
}

export function picturesOf(look: Look, material: Material): Picture[] {
  return Object.entries(look.textures).map(([name, needs]) => {
    const isWanted = needs === "" || isOn(look, material, needs);
    const path = isWanted ? (material.textures.get(name) ?? "") : "";
    const plain = isPlain(path) ? path : "";
    const isWhite = plain ? plain.endsWith("white.png") : (look.white?.includes(name) ?? false);
    // "blank" is see-through, so it is a file like any other
    return { name, path: plain && !plain.endsWith("blank.png") ? "" : path, isWhite };
  });
}

/** the numbers of a look, four each */
export const valuesOf = (look: Look, { values }: Material) =>
  Object.entries(look.values).map(([name, usual]) => {
    const given = values.get(name) ?? usual;
    return { name, value: [0, 1, 2, 3].map((i) => given[i] ?? 0) };
  });

export function fragmentOf(look: Look, material: Material): string {
  const switches = [...new Set(look.code.match(SWITCH) ?? [])];
  return [
    START,
    ...Object.keys(look.textures).map((name) => `uniform sampler2D ${name};`),
    ...Object.keys(look.values).map((name) => `uniform vec4 ${name};`),
    ...switches.map((name) => `const bool ${name} = ${isOn(look, material, name)};`),
    look.code,
    END,
  ].join("\n");
}
