// What a mesh with joints needs on the graphics card, for the model (renderer.ts) and the effects
// (effects/painter.ts).
import { createVertices, INPUTS, type MeshBuffers } from "../../../lib/scene/graphics.ts";
import { jointsOf } from "./glb.ts";
import type { Skeleton } from "./skl.ts";
import type { Mesh } from "./skn.ts";

/** the floor that nothing shows through is this far under the feet, as many effects lie flat on the ground */
export const FLOOR_HEIGHT = -4;

/** the shader code that moves a vertex along with its joints. Their matrices are in a texture, as some
 *  skeletons have more joints than a shader may have plain inputs */
export const SKINNING = `
in uvec4 joints;
in vec4 weights;
uniform highp sampler2D pose;
mat4 joint(uint i) {
  int row = int(i);
  return mat4(
    texelFetch(pose, ivec2(0, row), 0), texelFetch(pose, ivec2(1, row), 0),
    texelFetch(pose, ivec2(2, row), 0), texelFetch(pose, ivec2(3, row), 0));
}
mat4 skinning() {
  return joint(joints.x) * weights.x + joint(joints.y) * weights.y
    + joint(joints.z) * weights.z + joint(joints.w) * weights.w;
}`;

export function uploadMesh(
  gl: WebGL2RenderingContext,
  mesh: Mesh,
  skeleton: Skeleton | undefined,
): MeshBuffers {
  const { floats, upload, done } = createVertices(gl);
  floats(INPUTS.position, mesh.positions, 3);
  floats(INPUTS.normal, mesh.normals, 3);
  floats(INPUTS.uv, mesh.uvs, 2);
  // without a skeleton every vertex follows the one matrix there is
  const rig = skeleton
    ? jointsOf(mesh, skeleton)
    : { joints: new Uint16Array(mesh.influences.length), weights: mesh.weights };
  floats(INPUTS.weights, rig.weights, 4);
  upload(gl.ARRAY_BUFFER, rig.joints);
  gl.enableVertexAttribArray(INPUTS.joints);
  gl.vertexAttribIPointer(INPUTS.joints, 4, gl.UNSIGNED_SHORT, 0, 0);
  upload(gl.ELEMENT_ARRAY_BUFFER, mesh.indices);
  return done();
}

/** the texture the joints' matrices go in, a row each */
export function createPose(gl: WebGL2RenderingContext) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  return texture;
}

/** puts the joints' matrices (motion.ts skinMatrices) in the texture bound now */
export function setPose(gl: WebGL2RenderingContext, matrices: Float32Array) {
  const rows = matrices.length / 16;
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 4, rows, 0, gl.RGBA, gl.FLOAT, matrices);
}
