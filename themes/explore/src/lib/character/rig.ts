// A mesh tied to its skeleton: which joints move each vertex, and the buffers and shader code that do so on
// the graphics card.
import { createVertices, INPUTS, type MeshBuffers } from "../scene/graphics.ts";
import type { Skeleton } from "./skl.ts";
import type { Mesh } from "./skn.ts";

/** what ties a mesh to its skeleton: four joints and their weights for each vertex */
export interface Rig {
  joints: Uint16Array;
  weights: Float32Array;
}

/** each vertex's joints by their place in the skeleton. glTF wants 0 where the weight is 0, and a
 *  joint only once a vertex */
export function jointsOf({ influences, weights }: Mesh, skeleton: Skeleton): Rig {
  const joints = new Uint16Array(influences.length);
  const merged = new Float32Array(weights);
  for (let i = 0; i < influences.length; i += 1) {
    const start = i - (i % 4);
    const joint = weights[i] > 0 ? (skeleton.influences[influences[i]] ?? 0) : 0;
    joints[i] = joint;
    for (let earlier = start; earlier < i && merged[i] > 0; earlier += 1) {
      if (joints[earlier] === joint && merged[earlier] > 0) {
        merged[earlier] += merged[i];
        merged[i] = 0;
        joints[i] = 0;
      }
    }
  }
  return { joints, weights: merged };
}

/** without a skeleton every vertex follows the one matrix there is */
export const rigOf = (mesh: Mesh, skeleton: Skeleton | undefined): Rig =>
  skeleton
    ? jointsOf(mesh, skeleton)
    : { joints: new Uint16Array(mesh.influences.length), weights: mesh.weights };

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
  // stiff things hang on one joint, and without a graphics card each look into the texture takes long
  if (weights.x > 0.999) return joint(joints.x);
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
  const rig = rigOf(mesh, skeleton);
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
