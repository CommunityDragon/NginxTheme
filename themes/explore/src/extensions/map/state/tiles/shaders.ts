// The shaders of a map made of tiles. Light and pictures are both as the screen wants them (sRGB), and are
// multiplied like that: turning every pixel into light and back takes a machine without a graphics card as long
// as all the rest of the pixel.
import { PAGE_VERTICES } from "./choice.ts";

/** where each input of a vertex comes in (VERTEX_OFFSETS) */
export const ATTRIBUTES = { place: 0, uv: 1, light: 2 };

/** so many pages lie beside each other in the table of the frames, two numbers of four for each, and so many
 *  pictures in the table of theirs. Powers of two, as the pages are: a processor divides by anything else for as
 *  long as it takes for all the rest of a vertex */
export const FRAMES_WIDE = 512;
export const PICTURES_WIDE = 256;

/** an encoded colour is 1.055 * light^(1/2.4) - 0.055 */
const SHIFT = "0.055";
const SCALE = "1.055";

export const TILE_VERTEX = `
layout(location = ${ATTRIBUTES.place}) in uvec4 place;
layout(location = ${ATTRIBUTES.uv}) in vec2 uv;
layout(location = ${ATTRIBUTES.light}) in vec4 light;
uniform mat4 view;
uniform highp sampler2D frames;
uniform highp usampler2D pictures;
out vec3 at;
out vec4 lit;
void main() {
  int page = gl_VertexID >> ${Math.log2(PAGE_VERTICES)};
  ivec2 row = ivec2((page & ${FRAMES_WIDE - 1}) * 2, page >> ${Math.log2(FRAMES_WIDE)});
  vec4 frame = texelFetch(frames, row, 0);
  vec4 spread = texelFetch(frames, row + ivec2(1, 0), 0);
  int picture = int(place.w);
  ivec2 entry = ivec2(picture & ${PICTURES_WIDE - 1}, picture >> ${Math.log2(PICTURES_WIDE)});
  uvec4 wear = texelFetch(pictures, entry, 0);
  gl_Position = view * vec4((frame.xyz + vec3(place.xyz)) * frame.w, 1.0);
  at = vec3(spread.xy + uv * spread.z, float(wear.x));
  lit = vec4((light.rgb + ${SHIFT}) / ${SCALE}, float(wear.y) / 255.0);
}`;

const FRAGMENT = `
precision mediump float;
precision mediump sampler2DArray;
uniform sampler2DArray stack;
in highp vec3 at;
in vec4 lit;
out vec4 color;
vec3 brightened(vec3 base) {
  return (base + ${SHIFT}) * lit.rgb - ${SHIFT};
}`;

/** a shader that leaves nothing out is quicker: the card then need not ask it what is in front */
export const TILE_FRAGMENTS = {
  solid: `${FRAGMENT}
void main() {
  color = vec4(brightened(texture(stack, at).rgb), 1.0);
}`,
  cut: `${FRAGMENT}
void main() {
  vec4 base = texture(stack, at);
  if (base.a < lit.a) discard;
  color = vec4(brightened(base.rgb), 1.0);
}`,
  clear: `${FRAGMENT}
void main() {
  vec4 base = texture(stack, at);
  color = vec4(brightened(base.rgb), base.a);
}`,
};

/** what is behind the map, at the greatest depth there is: two colours that meet at the horizon */
export const SKY_VERTEX = `
uniform mat4 view;
out vec3 far;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0;
  gl_Position = vec4(corner, 1.0, 1.0);
  // the rows of the matrix are where the picture's right, up and depth go
  mat4 rows = transpose(view);
  vec3 across = rows[0].xyz / dot(rows[0].xyz, rows[0].xyz);
  vec3 upward = rows[1].xyz / dot(rows[1].xyz, rows[1].xyz);
  far = rows[3].xyz + corner.x * across + corner.y * upward;
}`;

export const SKY_FRAGMENT = `
precision mediump float;
uniform vec3 above;
uniform vec3 horizon;
uniform vec3 below;
in highp vec3 far;
out vec4 color;
void main() {
  float up = normalize(far).y;
  vec3 sky = mix(horizon, above, smoothstep(0.0, 0.7, up));
  color = vec4(mix(sky, below, smoothstep(0.0, 0.5, -up)), 1.0);
}`;
