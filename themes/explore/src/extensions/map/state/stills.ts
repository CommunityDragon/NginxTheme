// The figures of a map for a machine that has room for few of them: they stand still, and a figure is only fetched
// once somebody comes near one. When their pictures take more than their share of the memory, the ones that have been
// out of sight for longest go again.
import { NO_CLIPS } from "../../../lib/character/clips.ts";
import { inMesh } from "../../../lib/character/figure.ts";
import { bareLook } from "../../../lib/character/skin.ts";
import type { Mesh } from "../../../lib/character/skn.ts";
import type { IsSeen } from "../../../lib/scene/sight.ts";
import type { View } from "../../../lib/scene/view.ts";
import type { Allowance } from "../../../lib/tiles/machines.ts";
import type { Still } from "../../../workers/things/protocol.ts";
import { groupBy } from "./figures.ts";
import { type Group, widestOf } from "./group.ts";
import type { Placement } from "./placements.ts";
import type { Finder } from "./things.ts";

/** how far one reaches that is not here yet: about as far as a large monster */
const UNKNOWN_REACH = 350;
/** The camera has rested for so many ms before a figure is fetched, one after the other: while it moves, the map needs all
 *  that such a machine can do */
const REST = 250;
/** as long as no two pictures were seen from the same spot, so much time may be between two of a slow machine */
const PAUSE = 1500;
/** triangles of a figure far away */
const FAR_TRIANGLES = 300;
/** a picture's pixel takes four bytes on the card, and its smaller copies a third more */
const PIXEL_BYTES = (4 * 4) / 3;

/** one skin that does one thing, wherever it stands */
interface Kind {
  places: Placement[];
  /** undefined until it is here, and for one that cannot be loaded */
  group?: Group;
  isAsked: boolean;
  bytes: number;
  /** the number of the last picture it was in */
  seenIn: number;
}

/** what becomes of the figures */
interface Stage {
  add(group: Group): void;
  remove(group: Group): void;
}

/** what is in a picture */
interface Sight {
  view: View;
  isSeen: IsSeen;
  stands(placement: Placement): boolean;
}

export type Stills = ReturnType<typeof createStills>;

export function createStills(
  { game, placements, allowance }: { game: string; placements: Placement[]; allowance: Allowance },
  finder: Finder,
  stage: Stage,
) {
  const kinds: Kind[] = groupBy(
    placements,
    ({ character, skin, idle }) => `${character} ${skin} ${idle.toLowerCase()}`,
  ).map((places) => ({
    places,
    isAsked: false,
    bytes: 0,
    seenIn: 0,
  }));
  let pictures = 0;
  let isFetching = false;
  /** what the last picture had room for, the largest first */
  let wanted: Kind[] = [];
  let lastEye: number[] = [];
  let isResting = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** how large the largest of a kind looks, 0 for none in the picture */
  function sizeOf({ places, group }: Kind, { view: { eye }, isSeen, stands }: Sight) {
    const own = group ? group.reach * group.figure.look.scale : UNKNOWN_REACH;
    const shares = places.filter(stands).map(({ world }) => {
      const [x, y, z] = world.subarray(12);
      const reach = own * widestOf(world);
      const low = [x - reach, y - reach, z - reach];
      const high = [x + reach, y + reach, z + reach];
      // the eye is in the mirrored space
      const away = Math.hypot(x + eye[0], y - eye[1], z - eye[2]);
      return isSeen({ low, high }) ? reach / away : 0;
    });
    return Math.max(0, ...shares);
  }

  /** whether there is room for one more, after those have gone that nobody sees */
  function makeRoom() {
    const here = kinds.filter(({ group }) => group);
    let taken = here.reduce((sum, { bytes }) => sum + bytes, 0);
    const unseen = here.filter(({ seenIn }) => seenIn < pictures);
    for (const kind of unseen.sort((one, other) => one.seenIn - other.seenIn)) {
      if (taken < allowance.pictureBytes) {
        break;
      }
      if (kind.group) {
        stage.remove(kind.group);
      }
      taken -= kind.bytes;
      Object.assign(kind, { group: undefined, isAsked: false, bytes: 0 });
    }
    return taken < allowance.pictureBytes;
  }

  function fetchSoon() {
    clearTimeout(timer);
    timer = setTimeout(fetchNext, isResting ? REST : PAUSE);
  }

  async function fetchNext() {
    timer = undefined;
    const next = wanted.find(({ isAsked }) => !isAsked);
    if (isFetching || !next || !makeRoom()) {
      return;
    }
    isFetching = true;
    await fetchKind(next);
    isFetching = false;
    fetchSoon();
  }

  async function fetchKind(kind: Kind) {
    const [{ character, skin, idle }] = kind.places;
    const { side, still } = allowance;
    kind.isAsked = true;
    const triangles = [still, FAR_TRIANGLES];
    const made = await finder
      .still({ game, character, skin, idle, side, triangles })
      .catch(console.warn);
    if (made) {
      kind.group = groupOf(made, kind.places);
      kind.bytes = bytesOf(made);
      stage.add(kind.group);
    }
  }

  return {
    /** notes who is in the picture, and fetches them once the camera rests */
    look(sight: Sight) {
      pictures += 1;
      wanted = kinds
        .map((kind) => ({ kind, size: sizeOf(kind, sight) }))
        .filter(({ size }) => size > allowance.smallest)
        .sort((one, other) => other.size - one.size)
        .map(({ kind }) => kind);
      for (const kind of wanted) {
        kind.seenIn = pictures;
      }

      const { eye } = sight.view;
      const rests = eye.every((value, i) => value === lastEye[i]);
      if (!rests || !isResting || timer === undefined) {
        isResting = rests;
        fetchSoon();
      }
      lastEye = eye;
    },
    stop: () => clearTimeout(timer),
  };
}

const countsOf = ({ parts }: Mesh, counts: number[]) =>
  new Map(parts.map((part, i) => [part, counts[i]]));

function groupOf(made: Still, places: Placement[]): Group {
  const { wears, scale, reach } = made;
  const [near, far] = made.meshes;
  const [solidNear, solidFar] = made.solidCounts;
  const figure: Group["figure"] = {
    bin: {},
    look: { ...bareLook("", ""), scale },
    looks: [],
    mesh: near,
    skeleton: undefined,
    textures: new Map(near.parts.map((part, i) => [part, { image: wears[i].image, path: "" }])),
    solid: new Set(near.parts.filter((_, i) => wears[i].isSolid)),
    solidCounts: countsOf(near, solidNear),
    dresses: new Map(),
    states: [],
    clips: NO_CLIPS,
  };

  return {
    figure,
    far: { ...inMesh(figure, far), solidCounts: countsOf(far, solidFar) },
    clip: undefined,
    motion: undefined,
    reach,
    places,
  };
}

const bytesOf = ({ wears }: Still) =>
  [...new Set(wears.flatMap(({ image }) => image ?? []))].reduce(
    (sum, { width, height }) => sum + width * height * PIXEL_BYTES,
    0,
  );
