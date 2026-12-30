// The shaders of a painted map (protocol.ts), whose light is a picture. Colours are multiplied as the screen wants
// them, as the game's own files have them. There is one shader for each way of drawing that a map has, and each does
// no more than that: a machine without a card pays for every line of it in every pixel.
import { PAGE_VERTICES } from "./choice.ts";
import { Style } from "./painted-plan.ts";
import { FRAMES_WIDE, PICTURES_WIDE } from "./shaders.ts";

/** where each input of a vertex comes in */
export const PAINTED_ATTRIBUTES = { place: 0, uv: 1, facing: 2, lightPicture: 3, lightUv: 4 };

/** what is needed for which bit of a style */
const NAMES: [keyof typeof Style, string][] = [
  ["cut", "CUT"],
  ["clear", "CLEAR"],
  ["onGround", "ON_GROUND"],
  ["overlaid", "OVERLAID"],
  ["lit", "LIT"],
  ["bare", "BARE"],
];

const definesOf = (style: number) =>
  NAMES.filter(([bit]) => (style & Style[bit]) !== 0)
    .map(([, name]) => `#define ${name}\n`)
    .join("");

/** what goes from the corners to the pixels */
const between = (way: "in" | "out") => `
${way} highp vec3 at;
${way} vec4 worn;
#ifdef OVERLAID
${way} vec3 overlay;
#endif
#ifdef ON_GROUND
${way} highp vec2 groundAt;
#endif
#ifdef LIT
${way} highp vec3 lightAt;
${way} float slant;
#endif`;

const VERTEX = `
layout(location = ${PAINTED_ATTRIBUTES.place}) in uvec4 place;
layout(location = ${PAINTED_ATTRIBUTES.uv}) in vec2 uv;
layout(location = ${PAINTED_ATTRIBUTES.facing}) in vec2 facing;
layout(location = ${PAINTED_ATTRIBUTES.lightPicture}) in uint lightPicture;
layout(location = ${PAINTED_ATTRIBUTES.lightUv}) in vec2 lightUv;
uniform mat4 view;
uniform highp sampler2D frames;
uniform highp usampler2D pictures;
uniform highp sampler2D colors;
uniform vec4 ground;
uniform vec3 sunDirection;
${between("out")}

/** the direction is a point of a square: its lower half is folded over the upper one */
vec3 normalOf(vec2 code) {
  vec2 folded = code * 2.0 - 1.0;
  float ahead = 1.0 - abs(folded.x) - abs(folded.y);
  float over = max(0.0, -ahead);
  folded -= vec2(folded.x < 0.0 ? -over : over, folded.y < 0.0 ? -over : over);
  return normalize(vec3(folded, ahead));
}

uvec4 entryOf(uint picture) {
  int row = int(picture);
  return texelFetch(
    pictures, ivec2(row & ${PICTURES_WIDE - 1}, row >> ${Math.log2(PICTURES_WIDE)}), 0);
}

void main() {
  int page = gl_VertexID >> ${Math.log2(PAGE_VERTICES)};
  ivec2 row = ivec2((page & ${FRAMES_WIDE - 1}) * 2, page >> ${Math.log2(FRAMES_WIDE)});
  vec4 frame = texelFetch(frames, row, 0);
  vec4 spread = texelFetch(frames, row + ivec2(1, 0), 0);
  uvec4 wear = entryOf(place.w);
  vec3 spot = (frame.xyz + vec3(place.xyz)) * frame.w;
  gl_Position = view * vec4(spot, 1.0);
  at = vec3(spread.xy + uv * spread.z, float(wear.x));
#ifdef BARE
  // what has no picture is grey, and lighter where it faces up
  float shade = 0.24 + 0.16 * normalOf(facing).y;
  worn = vec4(shade, shade, shade * 1.08, 0.0);
#else
  worn = vec4(texelFetch(colors, ivec2(0, wear.z), 0).rgb, float(wear.y) / 255.0);
#endif
#ifdef OVERLAID
  overlay = texelFetch(colors, ivec2(1, wear.z), 0).rgb;
#endif
#ifdef ON_GROUND
  groundAt = spot.xz * ground.xy + ground.zw;
#endif
#ifdef LIT
  lightAt = vec3(lightUv, float(entryOf(lightPicture).x));
  slant = dot(normalOf(facing), sunDirection);
#endif
}`;

const FRAGMENT = `
precision mediump float;
precision mediump sampler2DArray;
uniform sampler2DArray stack;
uniform sampler2DArray paint;
uniform sampler2DArray earth;
uniform float earthLayer;
uniform float lightScale;
uniform vec3 sun;
uniform float least;
${between("in")}
out vec4 color;
void main() {
  vec4 base = texture(stack, at);
#ifdef CLEAR
  if (base.a < max(worn.a, least)) discard;
#elif defined(CUT)
  if (base.a < worn.a) discard;
#endif
  vec3 shade = base.rgb;
#ifdef OVERLAID
  vec3 dark = 2.0 * shade * overlay;
  vec3 bright = 1.0 - 2.0 * (1.0 - shade) * (1.0 - overlay);
  shade = mix(dark, bright, step(0.5, shade));
#endif
  shade *= worn.rgb;
#ifdef ON_GROUND
  shade *= texture(earth, vec3(groundAt, earthLayer)).rgb * 2.0;
#endif
#ifdef LIT
  vec4 light = texture(paint, lightAt);
  shade *= light.rgb * lightScale + sun * (light.a * max(0.0, slant));
#endif
#ifdef CLEAR
  color = vec4(shade, base.a);
#else
  color = vec4(shade, 1.0);
#endif
}`;

/** the shader for a style */
export const paintedShader = (style: number) => ({
  vertex: definesOf(style) + VERTEX,
  fragment: definesOf(style) + FRAGMENT,
});

/** what is behind the map, at the greatest depth there is: a light spot over the middle, as the stage has it before
 *  the map is there */
export const BACKDROP_VERTEX = `
out vec2 place;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0;
  gl_Position = vec4(corner, 1.0, 1.0);
  place = (corner * 0.5 + 0.5 - vec2(0.5, 0.6)) / vec2(0.9, 0.8);
}`;

export const BACKDROP_FRAGMENT = `
precision mediump float;
uniform vec3 middle;
uniform vec3 edge;
in vec2 place;
out vec4 color;
void main() {
  color = vec4(mix(middle, edge, min(1.0, length(place))), 1.0);
}`;
