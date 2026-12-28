// Writes the figures of a map into its .glb: every group once, in the pose it has at that moment, and an
// object for each place it stands at. The pose is in the mesh itself: a map with a hundred skeletons is of
// no use to anybody.
import { materialOf, writePart } from "../../../lib/character/glb-part.ts";
import { opacityOf } from "../../../lib/character/materials/shader.ts";
import { type Rig, rigOf } from "../../../lib/character/rig.ts";
import type { Mesh, MeshPart } from "../../../lib/character/skn.ts";
import { type Draft, type Json, METRES } from "../../../lib/scene/glb-file.ts";
import { decompose, type Matrix } from "../../../lib/scene/matrix.ts";
import type { Looks } from "./glb-looks.ts";
import { type Group, stanceOf, worldOf } from "./group.ts";

/** what is as clear as this is not there */
const UNSEEN = 0.01;

/** a group's mesh, and the nodes that show it */
interface Written {
  mesh: Json;
  nodes: Json[];
}

export function writeFigures(
  draft: Draft,
  looks: Looks,
  { figures, seconds }: { figures: Group[]; seconds: number },
): Written[] {
  return figures.flatMap((group) => {
    const { figure, places } = group;
    const { moment, joints } = stanceOf(group, seconds);
    const parts = moment.parts.filter(
      (part) => part.indexCount > 0 && opacityIn(figure, part) > UNSEEN,
    );
    // glTF has no empty lists
    if (parts.length === 0 || places.length === 0) {
      return [];
    }

    const mesh = poseMesh(figure.mesh, rigOf(figure.mesh, figure.skeleton), joints);
    const primitives = parts.map((part) => ({
      ...writePart(draft, mesh, part, undefined),
      material: lookOf(looks, figure, part),
    }));
    const [{ character: name }] = places;
    const nodes = places.map((place) => {
      const { translation, rotation, scale } = decompose(worldOf(figure, place));
      return { name, translation: translation.map((value) => value * METRES), rotation, scale };
    });
    return [{ mesh: { name, primitives }, nodes }];
  });
}

const opacityIn = ({ dresses }: Group["figure"], part: MeshPart) => {
  const dress = dresses.get(part);
  return dress ? opacityOf(dress.material) : 1;
};

/** the number of a part's material: figures that wear the same share it */
function lookOf(looks: Looks, figure: Group["figure"], part: MeshPart) {
  const picture = figure.textures.get(part)?.path ?? "";
  const isSolid = figure.solid.has(part);
  const opacity = opacityIn(figure, part);
  return looks.once(`${part.name} ${picture} ${isSolid} ${opacity}`, looks.materials, () =>
    materialOf(part, { texture: looks.textureOf(picture, [true, true]), isSolid, opacity }),
  );
}

/** the mesh as its joints hold it. The viewers leave this to the graphics card (rig.ts) */
function poseMesh(mesh: Mesh, { joints, weights }: Rig, matrices: Matrix): Mesh {
  const count = mesh.positions.length / 3;
  const [positions, normals] = [new Float32Array(count * 3), new Float32Array(count * 3)];
  const skin = new Float32Array(16);
  for (let vertex = 0; vertex < count; vertex += 1) {
    skin.fill(0);
    for (let i = vertex * 4; i < vertex * 4 + 4; i += 1) {
      const from = joints[i] * 16;
      for (let k = 0; k < 16; k += 1) {
        skin[k] += matrices[from + k] * weights[i];
      }
    }

    const at = vertex * 3;
    const place = turned(skin, mesh.positions.subarray(at, at + 3));
    positions.set([place[0] + skin[12], place[1] + skin[13], place[2] + skin[14]], at);
    const facing = turned(skin, mesh.normals.subarray(at, at + 3));
    const length = Math.hypot(...facing);
    normals.set(length > 0 ? facing.map((part) => part / length) : [0, 1, 0], at);
  }
  return { ...mesh, positions, normals };
}

/** a direction as a matrix turns and sizes it */
const turned = (matrix: Matrix, [x, y, z]: Float32Array) =>
  [0, 1, 2].map((row) => matrix[row] * x + matrix[row + 4] * y + matrix[row + 8] * z);
