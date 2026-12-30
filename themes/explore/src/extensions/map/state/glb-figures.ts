// Writes the figures of a map into its .glb: every group once, in the pose it has at that moment, and an
// object for each place it stands at. The pose is in the mesh itself: a map with a hundred skeletons is of
// no use to anybody.
import { materialOf, writePart } from "../../../lib/character/glb-part.ts";
import { rigOf } from "../../../lib/character/joints.ts";
import { opacityOf } from "../../../lib/character/materials/shader.ts";
import { poseMesh, stanceOf } from "../../../lib/character/posed.ts";
import type { MeshPart } from "../../../lib/character/skn.ts";
import { type Draft, type Json, METRES } from "../../../lib/scene/glb-file.ts";
import { decompose } from "../../../lib/scene/matrix.ts";
import type { Looks } from "./glb-looks.ts";
import { type Group, worldOf } from "./group.ts";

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
