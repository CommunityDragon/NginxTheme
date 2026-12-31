// Puts a look (looks.ts) and a material's own numbers and switches together: the code of its shader, and
// the textures it needs.

import { always, type Condition, type Situation } from "../drivers.ts";
import { isBlank, isPlain, type Material, type Swap } from "../material.ts";
import { LOOKS, type Look, SOLID_SHADERS } from "./looks.ts";

/** a part's material with its pictures loaded */
export interface Dress {
  material: Material;
  look: Look;
  /** by their paths; one that is missing is left out */
  images: Map<string, ImageBitmap>;
  /** its turn among the parts that shine through */
  turn: number;
}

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
/** where the picture begins on the canvas, from the left and from below, and how high that is */
uniform vec3 canvas;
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
  onScreen = (gl_FragCoord.xy + canvas.xy) / canvas.z;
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

/** whether a material changes on its own as it is drawn here */
export const isMoving = ({ code }: Look, { isTimed }: Material) =>
  isTimed || /\bseconds\b|\bmoving\(/.test(code);

type Switches = Pick<Material, "switches">;

const isOn = (look: Look, { switches }: Switches, name: string) =>
  switches.get(name) ?? look.switches?.includes(name) ?? false;

/** whether a part is solid whatever the alpha of its picture says */
export function isWhole(material: Material) {
  const look = lookOf(material);
  const needs = look?.alphaSwitch;
  return look && needs !== undefined
    ? needs === "" || !isOn(look, material, needs)
    : SOLID_SHADERS.has(material.shader);
}

/** how much of a part shows at most: 0 for a box that is only there to be clicked on */
export function opacityOf(material: Material) {
  const usual = lookOf(material)?.values.Alpha;
  // an empty list stands for zeros
  const [opacity = 0] = (usual && material.values.get("Alpha")) ?? usual ?? [1];
  return Math.min(1, opacity);
}

/** a texture of a look, and what it can be: the first one whose condition holds */
export interface Picture {
  name: string;
  sources: Source[];
}

/** a file, or a colour when the path is "" */
export interface Source {
  holds: Condition;
  path: string;
  isWhite: boolean;
}

export function picturesOf(look: Look, material: Material): Picture[] {
  return Object.entries(look.textures).map(([name, needs]) => {
    const isWanted = needs === "" || isOn(look, material, needs);
    const path = isWanted ? (material.textures.get(name) ?? "") : "";
    const swaps = isWanted ? (material.swaps.get(name) ?? []) : [];
    const isWhite = look.white?.includes(name) ?? false;
    return {
      name,
      sources: [...swaps, { holds: always, path }].map((source) => sourceOf(source, isWhite)),
    };
  });
}

/** `isWhite` is the colour of a texture the material does not have */
function sourceOf({ holds, path }: Swap, isWhite: boolean): Source {
  // "blank" is see-through, so it is a file like any other
  const isColor = isPlain(path) && !isBlank(path);
  return isColor
    ? { holds, path: "", isWhite: path.endsWith("white.png") }
    : { holds, path, isWhite };
}

/** a look's number, four in one, now */
export interface Value {
  name: string;
  at(now: Situation): number[];
}

export const valuesOf = (look: Look, { values, changes }: Material): Value[] =>
  Object.entries(look.values).map(([name, usual]) => {
    const still = fourOf(values.get(name) ?? usual);
    const change = changes.get(name);
    return {
      name,
      at(now) {
        const changed = change?.(now);
        // what the viewer cannot know stays as the material has it
        return changed && !changed.some(Number.isNaN) ? fourOf(changed) : still;
      },
    };
  });

const fourOf = (numbers: number[]) => [0, 1, 2, 3].map((i) => numbers[i] ?? 0);

export function fragmentOf(look: Look, material: Switches): string {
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
