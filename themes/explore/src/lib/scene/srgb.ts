// The colours of a picture are stored brighter than they are. Shaders that let light fall on them work with
// how bright they really are, and put them back at the end.

/** GLSL: `encoded(light)` is what the screen wants for so much light */
export const ENCODED = `
vec3 encoded(vec3 light) {
  vec3 low = light * 12.92;
  vec3 high = 1.055 * pow(max(light, 0.0), vec3(1.0 / 2.4)) - 0.055;
  return mix(high, low, lessThanEqual(light, vec3(0.0031308)));
}`;
