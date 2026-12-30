// Draws the figures on a map: every group's pose once a picture, and the group with it wherever it stands.
import { createBodyPainter } from "../../../lib/character/body.ts";
import type { Moment } from "../../../lib/character/moment.ts";
import { durationOf } from "../../../lib/character/motion.ts";
import { createPose, setPose } from "../../../lib/character/rig.ts";
import type { MeshBuffers } from "../../../lib/scene/graphics.ts";
import type { Matrix } from "../../../lib/scene/matrix.ts";
import type { Box, IsSeen } from "../../../lib/scene/sight.ts";
import type { View } from "../../../lib/scene/view.ts";
import { type Group, stanceOf, worldOf } from "./group.ts";
import type { Placement } from "./placements.ts";

/** a figure that reaches less far than this share of its distance is a dot, and is left out */
const SMALLEST = 0.004;

/** who is on the map now, and what time it is there */
export interface Attendance {
  stands(placement: Placement): boolean;
  seconds: number;
}

/** a place a group stands at */
interface Spot {
  placement: Placement;
  world: Matrix;
  /** the space it takes in the game's files */
  box: Box;
  reach: number;
}

/** a group on the graphics card */
interface Actor {
  group: Group;
  body: MeshBuffers;
  pose: WebGLTexture;
  spots: Spot[];
  /** what it does in the picture that is drawn */
  moment: Moment | undefined;
}

export function createCrowd(gl: WebGL2RenderingContext) {
  const painter = createBodyPainter(gl);
  let actors: Actor[] = [];

  /** poses a group for a picture */
  function pose(actor: Actor, seconds: number) {
    const { moment, joints } = stanceOf(actor.group, seconds);
    actor.moment = moment;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, actor.pose);
    setPose(gl, joints);
    return moment;
  }

  return {
    add(group: Group) {
      const spots = group.places.map((placement) => spotOf(group, placement));
      const body = painter.add(group.figure);
      actors.push({ group, body, pose: createPose(gl), spots, moment: undefined });
    },

    isMoving: () => actors.some(({ group: { motion } }) => motion && durationOf(motion) > 0),

    draw(view: View, isSeen: IsSeen, { stands, seconds }: Attendance) {
      const isNear = ({ spot, away }: { spot: Spot; away: number }) => spot.reach > away * SMALLEST;
      const seen = actors
        .flatMap((actor) => actor.spots.map((spot) => ({ actor, spot, away: awayOf(spot, view) })))
        .filter((one) => stands(one.spot.placement) && isNear(one) && isSeen(one.spot.box));
      for (const actor of actors) {
        actor.moment = undefined;
      }

      gl.frontFace(gl.CCW);
      gl.disable(gl.CULL_FACE);
      gl.depthFunc(gl.LESS);
      // the farthest first, for what shines through
      for (const { actor, spot } of seen.sort((one, other) => other.away - one.away)) {
        const { parts, now } = actor.moment ?? pose(actor, seconds);
        painter.draw(actor.body, { parts, now, view, pose: actor.pose, world: spot.world });
      }
    },

    clear() {
      painter.clear();
      for (const actor of actors) {
        gl.deleteTexture(actor.pose);
      }
      actors = [];
    },
  };
}

function spotOf({ figure, reach }: Group, placement: Placement): Spot {
  const world = worldOf(figure, placement);
  const [x, y, z] = placement.world.subarray(12);
  const widest = Math.max(...[0, 4, 8].map((at) => Math.hypot(...world.subarray(at, at + 3))));
  const far = reach * widest;
  return {
    placement,
    world,
    box: { low: [x - far, y - far, z - far], high: [x + far, y + far, z + far] },
    reach: far,
  };
}

/** how far a spot is from the camera */
const awayOf = ({ world }: Spot, { eye }: View) =>
  Math.hypot(world[12] - eye[0], world[13] - eye[1], world[14] - eye[2]);
