// The shaders for a model in its light form (light-painter.ts). They show what surface-shaders.ts and League's
// painter (lib/character/body.ts) show, from other numbers: directions are folded flat, and all pictures lie in
// stacks, as the screen wants them.
import { SKINNING } from "../../../lib/character/rig.ts";
import { ENCODED } from "../../../lib/scene/srgb.ts";
import { IN_THE_STUDIO } from "./surface-shaders.ts";

/** the units that the pictures are bound to; the joints' matrices are in unit 1 (lib/viewer/renderer) */
export const UNITS = { colour: 0, metal: 2, relief: 3, shade: 4, glow: 5 };

const UNFOLDED = `
vec3 unfolded(vec2 flat_) {
  vec3 way = vec3(flat_, 1.0 - abs(flat_.x) - abs(flat_.y));
  float over = max(-way.z, 0.0);
  way.x += way.x >= 0.0 ? -over : over;
  way.y += way.y >= 0.0 ? -over : over;
  return normalize(way);
}`;

const STILL = `
uniform mat4 world;
mat4 skinning() { return world; }`;

const VERTEX = (hasJoints: boolean) => `
in vec3 position;
in vec2 uv;
uniform mat4 view;
/** the lowest corner of the box that the vertices are in and its size, and the same on the pictures */
uniform vec4 room;
uniform vec3 picture;
out vec2 spot;
${UNFOLDED}
${hasJoints ? SKINNING : STILL}
vec4 placed(mat4 skin) {
  spot = picture.xy + uv * picture.z;
  return skin * vec4(room.xyz + position * room.w, 1.0);
}`;

/** what a surface needs to know of a vertex */
export const surfaceVertex = (hasJoints: boolean) => `
in vec2 normal;
out vec3 place;
out vec3 facing;
${VERTEX(hasJoints)}
void main() {
  mat4 skin = skinning();
  vec4 moved = placed(skin);
  place = moved.xyz;
  facing = mat3(skin) * unfolded(normal);
  gl_Position = view * moved;
}`;

/** colours that are painted on have no light on them */
export const paintedVertex = (hasJoints: boolean) => `
${VERTEX(hasJoints)}
void main() {
  gl_Position = view * placed(skinning());
}`;

/** the model a little larger, for the line around it (CONTOUR_VERTEX) */
export const contourVertex = (hasJoints: boolean) => `
in vec2 outward;
/** how thick, in the scene's measure, and the least and the most of that in the height of the canvas */
uniform vec3 line;
${VERTEX(hasJoints)}
void main() {
  mat4 skin = skinning();
  vec4 moved = placed(skin);
  float away = (view * moved).w;
  float thick = clamp(line.x, line.y * away, line.z * away);
  moved.xyz += normalize(mat3(skin) * unfolded(outward)) * thick;
  gl_Position = view * moved;
}`;

/** `linear(colour)` is how bright a colour of a picture really is: a curve close to the exact one, which takes a
 *  processor far longer */
const LINEAR = `
vec3 linear(vec3 stored) {
  return stored * (stored * (stored * 0.305306011 + 0.682171111) + 0.012522878);
}`;

/** `layers` says where the pictures lie in their stacks: the colour, the metal, the relief and the shade */
const HEAD = (precision: string) => `
precision ${precision} float;
precision mediump sampler2DArray;
in highp vec2 spot;
uniform sampler2DArray colour;
uniform highp vec4 layers;
/** from how much alpha on it is there, 0 for all of it; -1 when alpha is how solid it is */
uniform float cut;
out vec4 color;`;

/** the colour as it is painted: `tint` is encoded as the picture is, and times that it is as good as exact */
export const LIGHT_PAINTED = `${HEAD("mediump")}
uniform vec4 tint;
void main() {
  vec4 texel = texture(colour, vec3(spot, layers.x));
  texel = vec4((texel.rgb + 0.055) * tint.rgb - 0.055, texel.a * tint.a);
  if (cut > 0.0 && texel.a < cut) discard;
  float solid = cut < 0.0 ? texel.a : 1.0;
  color = vec4(max(texel.rgb, 0.0), 1.0) * solid;
}`;

/** as dark as ink, with a little of the colour beside it */
export const LIGHT_CONTOUR = `${HEAD("mediump")}
${LINEAR}
void main() {
  color = vec4(linear(texture(colour, vec3(spot, layers.x)).rgb) * 0.16, 1.0);
}`;

export const LIGHT_LIT = `${HEAD("highp")}
in vec3 place;
in vec3 facing;
/** red, green, blue and how solid */
uniform vec4 tint;
uniform sampler2DArray metal;
uniform sampler2DArray relief;
uniform sampler2DArray shade;
uniform sampler2DArray glow;
uniform float glowLayer;
/** a relief in blocks has its x in the alpha and its y in the colours; a picture has them as they were drawn */
uniform float isInBlocks;
${ENCODED}
${LINEAR}
vec4 colourAt() {
  vec4 texel = texture(colour, vec3(spot, layers.x));
  return vec4(linear(texel.rgb), texel.a);
}
vec4 metalAt() { return texture(metal, vec3(spot, layers.y)); }
vec3 reliefAt() {
  vec4 texel = texture(relief, vec3(spot, layers.z));
  vec2 turn = mix(texel.rg, texel.ag, isInBlocks) * 2.0 - 1.0;
  return vec3(turn, sqrt(max(0.0, 1.0 - dot(turn, turn))));
}
float shadeAt() { return texture(shade, vec3(spot, layers.w)).r; }
vec3 glowAt() { return linear(texture(glow, vec3(spot, glowLayer)).rgb); }
${IN_THE_STUDIO}`;

/** League's look: light and shadow are painted in, so there is only a little more light from above and in front */
export const LIGHT_BODY = (full: number) => `${HEAD("mediump")}
in highp vec3 facing;
/** what to draw now: from how solid to how solid */
uniform vec2 range;
void main() {
  vec4 texel = texture(colour, vec3(spot, layers.x));
  float solid = cut < 0.0 ? texel.a : step(cut, texel.a);
  if (solid < range.x || solid >= range.y) discard;
  if (solid >= ${full}) solid = 1.0;
  vec3 normal = normalize(gl_FrontFacing ? facing : -facing);
  float light = 0.86 + 0.2 * dot(normal, normalize(vec3(0.3, 0.8, 0.6)));
  color = vec4(texel.rgb * light, 1.0) * solid;
}`;
