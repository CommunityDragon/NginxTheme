// The shaders that surfaces are drawn with (painter.ts). VALORANT's have metal, roughness and glow, and
// stand in the light of a studio that turns with the camera, so that metal has something to mirror; 2XKO's
// colours are painted on and have a contour, as in its fights.
import { SKINNING } from "../../../lib/character/rig.ts";
import { ENCODED } from "../../../lib/scene/srgb.ts";

/** the units that the pictures are bound to; the joints' matrices are in unit 1 (lib/viewer/renderer) */
export const UNITS = { colour: 0, metal: 2, relief: 3, shade: 4, glow: 5 };

export const SURFACE_VERTEX = `
in vec3 position;
in vec3 normal;
in vec2 uv;
uniform mat4 view;
out vec3 place;
out vec3 facing;
out vec2 spot;
${SKINNING}
void main() {
  mat4 skin = skinning();
  vec4 moved = skin * vec4(position, 1.0);
  place = moved.xyz;
  facing = mat3(skin) * normal;
  spot = uv;
  gl_Position = view * moved;
}`;

const HEAD = `
precision highp float;
in vec3 place;
in vec3 facing;
in vec2 spot;
uniform sampler2D colour;
vec4 colourAt() { return texture(colour, spot); }
/** red, green, blue and how solid */
uniform vec4 tint;
/** from how much alpha on it is there, 0 for all of it; -1 when alpha is how solid it is */
uniform float cut;
out vec4 color;
${ENCODED}`;

/** the colour as it is painted */
export const PAINTED_FRAGMENT = `${HEAD}
void main() {
  vec4 texel = colourAt() * tint;
  if (cut > 0.0 && texel.a < cut) discard;
  float solid = cut < 0.0 ? texel.a : 1.0;
  color = vec4(encoded(texel.rgb), 1.0) * solid;
}`;

/** What stands in the light of the studio. In front of it goes what reads the pictures at a spot: `colourAt`,
 *  `metalAt`, `reliefAt` (from -1 to 1), `shadeAt` and `glowAt` */
export const IN_THE_STUDIO = `
/** how rough, how much of metal, how deep the relief is */
uniform vec3 body;
uniform vec3 glowing;
uniform vec3 eye;
/** the camera's right, up and back */
uniform mat3 stand;

/** the normal with the relief on it, which goes along the picture */
vec3 raised(vec3 normal) {
  vec3 turn = reliefAt();
  vec3 acrossX = dFdx(place);
  vec3 acrossY = dFdy(place);
  vec2 stepX = dFdx(spot);
  vec2 stepY = dFdy(spot);
  vec3 one = cross(acrossY, normal);
  vec3 other = cross(normal, acrossX);
  vec3 along = one * stepX.x + other * stepY.x;
  vec3 down = one * stepX.y + other * stepY.y;
  float size = max(dot(along, along), dot(down, down));
  if (size <= 0.0) return normal;
  // green points up in the relief, and the picture's rows go down
  turn.xy *= vec2(body.z, -body.z);
  return normalize(mat3(along, down, normal * sqrt(size)) * turn);
}

/** a soft box in the studio, seen in a mirror as rough as this */
float box(vec3 seen, vec3 from, float size, float rough) {
  float blur = 0.03 + rough * rough * 0.9;
  float near = dot(seen, from) - size;
  return smoothstep(-blur, blur, near) / (1.0 + rough * rough * 4.0);
}

/** what comes from a direction of the camera's space: a light ceiling, a dark floor, a large box over the
 *  shoulder, a strip on the other side and a rim behind */
vec3 studio(vec3 seen, float rough) {
  float blur = 0.25 + rough * 0.75;
  vec3 light = mix(vec3(0.15, 0.15, 0.17), vec3(0.62, 0.64, 0.68), smoothstep(-blur, blur, seen.y));
  light += vec3(3.4, 3.3, 3.1) * box(seen, normalize(vec3(-0.45, 0.75, 0.6)), 0.86, rough);
  light += vec3(1.5, 1.6, 1.8) * box(seen, normalize(vec3(0.95, 0.15, 0.35)), 0.93, rough);
  light += vec3(1.3, 1.35, 1.5) * box(seen, normalize(vec3(0.3, 0.45, -0.9)), 0.8, rough);
  return light;
}

/** the light on a surface that spreads it */
vec3 spread(vec3 normal) {
  vec3 light = mix(vec3(0.36, 0.36, 0.39), vec3(0.74, 0.76, 0.8), normal.y * 0.5 + 0.5);
  light += vec3(0.72, 0.7, 0.66) * max(0.0, dot(normal, normalize(vec3(-0.45, 0.75, 0.6))));
  light += vec3(0.16, 0.17, 0.2) * max(0.0, dot(normal, normalize(vec3(0.95, 0.15, 0.35))));
  return light;
}

/** how much of the studio a surface mirrors, by how flat it is looked at (after Karis) */
vec3 mirrored(vec3 base, float rough, float flatness) {
  vec4 part = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
  float bend = min(part.x * part.x, exp2(-9.28 * flatness)) * part.x + part.y;
  return base * (-1.04 * bend + part.z) + 1.04 * bend + part.w;
}

/** keeps the colours as they are and only takes back what is too bright (after Khronos, PBR neutral) */
vec3 toned(vec3 light) {
  float most = max(light.r, max(light.g, light.b));
  if (most < 0.76) return light;
  float kept = 1.0 - 0.0576 / (most - 0.52);
  return mix(light * kept / most, vec3(kept), 1.0 - 1.0 / (0.15 * (most - kept) + 1.0));
}

void main() {
  vec4 texel = colourAt() * tint;
  if (cut > 0.0 && texel.a < cut) discard;
  float solid = cut < 0.0 ? texel.a : 1.0;

  vec3 normal = raised(normalize(gl_FrontFacing ? facing : -facing)) * stand;
  vec3 toEye = normalize(eye - place) * stand;
  vec4 parts = metalAt();
  float rough = clamp(parts.g * body.x, 0.06, 1.0);
  float metallic = parts.b * body.y;
  float open = shadeAt();

  vec3 mirror = mirrored(mix(vec3(0.04), texel.rgb, metallic), rough, max(dot(normal, toEye), 0.0));
  vec3 shine = studio(reflect(-toEye, normal), rough) * mirror * mix(open, 1.0, 0.25);
  vec3 matte = spread(normal) * texel.rgb * (1.0 - metallic) * mix(open, 1.0, 0.1);
  vec3 lamp = glowAt() * glowing;
  // what shines on a pane of glass is as bright however clear that is
  color = vec4(encoded(toned(matte * solid + shine + lamp)), 0.0);
  color.a = max(solid, min(1.0, max(color.r, max(color.g, color.b))) * float(cut < 0.0));
}`;

export const LIT_FRAGMENT = `${HEAD}
uniform sampler2D metal;
uniform sampler2D relief;
uniform sampler2D shade;
uniform sampler2D glow;
vec4 metalAt() { return texture(metal, spot); }
vec3 reliefAt() { return texture(relief, spot).xyz * 2.0 - 1.0; }
float shadeAt() { return texture(shade, spot).r; }
vec3 glowAt() { return texture(glow, spot).rgb; }
${IN_THE_STUDIO}`;

/** the model once more, a little larger and seen from inside: what is left of it is a line around it */
export const CONTOUR_VERTEX = `
in vec3 position;
in vec3 outward;
in vec2 uv;
uniform mat4 view;
/** how thick, in the scene's measure, and the least and the most of that in the height of the canvas */
uniform vec3 line;
out vec2 spot;
${SKINNING}
void main() {
  mat4 skin = skinning();
  vec4 moved = skin * vec4(position, 1.0);
  float away = (view * moved).w;
  float thick = clamp(line.x, line.y * away, line.z * away);
  moved.xyz += normalize(mat3(skin) * outward) * thick;
  spot = uv;
  gl_Position = view * moved;
}`;

/** as dark as ink, with a little of the colour beside it */
export const CONTOUR_FRAGMENT = `
precision mediump float;
in vec2 spot;
uniform sampler2D colour;
out vec4 color;
void main() {
  color = vec4(texture(colour, spot).rgb * 0.16, 1.0);
}`;
