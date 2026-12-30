// Draws the figures on a map: every group's pose once a picture, and the group with it wherever it stands. A picture
// has room for so many triangles of them and no more: what looks largest comes first, what is far away has a shorter
// list of triangles, and what finds no room is left out.
import { createBodyPainter } from "../../../lib/character/body.ts";
import type { Figure } from "../../../lib/character/figure.ts";
import type { Moment } from "../../../lib/character/moment.ts";
import { durationOf } from "../../../lib/character/motion.ts";
import { stanceOf } from "../../../lib/character/posed.ts";
import { createPose, setPose } from "../../../lib/character/rig.ts";
import type { MeshBuffers } from "../../../lib/scene/graphics.ts";
import type { Matrix } from "../../../lib/scene/matrix.ts";
import type { Box, IsSeen } from "../../../lib/scene/sight.ts";
import type { View } from "../../../lib/scene/view.ts";
import type { Allowance } from "../../../lib/tiles/machines.ts";
import { type Group, widestOf, worldOf } from "./group.ts";
import type { Placement } from "./placements.ts";

/** one that reaches less far than this share of its distance is far away: its shorter list does */
const FAR = 0.05;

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

/** a group with one of its lists of triangles on the graphics card */
interface Body {
  buffers: MeshBuffers;
  /** what the group shows of it now */
  moment: Moment;
  triangles: number;
}

interface Actor {
  group: Group;
  pose: WebGLTexture;
  spots: Spot[];
  near: MeshBuffers;
  far: MeshBuffers | undefined;
  /** the map's time in its pose; undefined until it has one */
  posedAt: number | undefined;
  bodies: { near: Body; far: Body } | undefined;
}

/** a spot in the picture, and how large it looks */
interface Seen {
  actor: Actor;
  spot: Spot;
  away: number;
  share: number;
}

export function createCrowd(gl: WebGL2RenderingContext, allowance: Allowance) {
  const painter = createBodyPainter(gl);
  let actors: Actor[] = [];
  /** so many groups may move, and those that do in the last picture */
  let movers = allowance.moving;
  let moving = new Set<Actor>();

  /** poses a group for a picture, unless it stands still and has a pose */
  function pose(actor: Actor, seconds: number) {
    const isStill = !moving.has(actor);
    if (actor.bodies && (isStill || actor.posedAt === seconds)) {
      return actor.bodies;
    }
    const { group } = actor;
    const { moment, joints } = stanceOf(group, seconds);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, actor.pose);
    setPose(gl, joints);

    const near = { buffers: actor.near, moment, triangles: trianglesOf(moment) };
    actor.posedAt = seconds;
    actor.bodies = { near, far: farOf(actor, moment) ?? near };
    return actor.bodies;
  }

  /** the same parts of the shorter list */
  function farOf(
    { group: { figure, far }, far: buffers }: Actor,
    moment: Moment,
  ): Body | undefined {
    if (!far || !buffers) {
      return undefined;
    }
    const shown = new Set(moment.parts);
    const parts = far.mesh.parts.filter((_, i) => shown.has(figure.mesh.parts[i]));
    const same = { ...moment, parts };
    return { buffers, moment: same, triangles: trianglesOf(same) };
  }

  function look(view: View, isSeen: IsSeen, stands: Attendance["stands"]): Seen[] {
    return actors
      .flatMap((actor) =>
        actor.spots.map((spot) => {
          const away = awayOf(spot, view);
          return { actor, spot, away, share: spot.reach / away };
        }),
      )
      .filter(
        ({ spot, share }) =>
          share > allowance.smallest && stands(spot.placement) && isSeen(spot.box),
      )
      .sort((one, other) => other.share - one.share);
  }

  return {
    add(group: Group) {
      actors.push({
        group,
        pose: createPose(gl),
        spots: group.places.map((placement) => spotOf(group, placement)),
        near: painter.add(group.figure),
        far: group.far && painter.add(group.far),
        posedAt: undefined,
        bodies: undefined,
      });
    },

    /** takes a group off the card again */
    remove(group: Group) {
      const actor = actors.find((candidate) => candidate.group === group);
      if (actor) {
        painter.remove(group.figure, actor.near);
        if (group.far && actor.far) {
          painter.remove(group.far, actor.far);
        }
        gl.deleteTexture(actor.pose);
        actors = actors.filter((candidate) => candidate !== actor);
      }
    },

    /** the shorter list of a group is there */
    shorten(group: Group, far: Figure) {
      const actor = actors.find((candidate) => candidate.group === group);
      if (actor) {
        group.far = far;
        actor.far = painter.add(far);
        actor.bodies = undefined;
      }
    },

    isMoving: () => moving.size > 0,
    /** fewer groups move; false when none does any more */
    ease() {
      movers = Math.floor(Math.min(movers, moving.size) / 2);
      return movers > 0;
    },

    draw(view: View, isSeen: IsSeen, { stands, seconds }: Attendance) {
      const seen = look(view, isSeen, stands);
      const nearest = [...new Set(seen.map(({ actor }) => actor))].filter(isMotion);
      moving = new Set(nearest.slice(0, movers));

      const drawn = fitIn(seen, allowance.triangles, ({ actor }) => pose(actor, seconds));

      gl.frontFace(gl.CCW);
      gl.disable(gl.CULL_FACE);
      gl.depthFunc(gl.LESS);
      // the farthest first, for what shines through
      for (const { actor, spot, body } of drawn.sort((one, other) => other.away - one.away)) {
        const { parts, now } = body.moment;
        painter.draw(body.buffers, { parts, now, view, pose: actor.pose, world: spot.world });
      }
    },

    clear() {
      painter.clear();
      for (const actor of actors) {
        gl.deleteTexture(actor.pose);
      }
      actors = [];
      moving = new Set();
    },
  };
}

/** What finds room in a picture with so many triangles, and with which of its lists. The largest come first */
export function fitIn<One extends { share: number }, Listed extends { triangles: number }>(
  seen: One[],
  most: number,
  bodiesOf: (one: One) => { near: Listed; far: Listed },
) {
  let room = most;
  return seen.flatMap((one) => {
    const { near, far } = bodiesOf(one);
    const body = one.share < FAR || near.triangles > room ? far : near;
    if (body.triangles > room) {
      return [];
    }
    room -= body.triangles;
    return [{ ...one, body }];
  });
}

const isMotion = ({ group: { motion } }: Actor) => motion !== undefined && durationOf(motion) > 0;

const trianglesOf = ({ parts }: Moment) =>
  parts.reduce((sum, { indexCount }) => sum + indexCount / 3, 0);

function spotOf({ figure, reach }: Group, placement: Placement): Spot {
  const world = worldOf(figure, placement);
  const [x, y, z] = placement.world.subarray(12);
  const far = reach * widestOf(world);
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
