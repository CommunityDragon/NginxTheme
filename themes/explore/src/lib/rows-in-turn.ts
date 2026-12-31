// A long table answers a press with the rows that are seen, and draws the others after them, a few at a time: until
// their turn they stay as they were, and those that were never drawn are an empty row of the same height.
import type { RefObject } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";

/** what a row shows; another object with the same in it is the same row */
export interface RowFace {
  key: string;
}

/** more than fit in a window before anybody scrolls */
const AT_FIRST = 24;
/** how far beside the window a row counts as seen */
const NEAR = 6;
const PER_TURN = 40;
/** time for the next press, or the next step of a slider, to come first */
const PAUSE_MS = 40;

/** the places of the rows that the window shows; all are as high as the first */
export function placesInSight(body: HTMLElement | null) {
  const height = body?.firstElementChild?.getBoundingClientRect().height;
  if (!body || !height) {
    return { first: 0, last: AT_FIRST };
  }
  const { top } = body.getBoundingClientRect();
  return {
    first: Math.floor(-top / height) - NEAR,
    last: Math.ceil((window.innerHeight - top) / height) + NEAR,
  };
}

const isSame = <Face extends RowFace>(one: Face, other: Face) =>
  Object.entries(one).every(([field, value]) => other[field as keyof Face] === value);

/** what every row of the table shows now, undefined for one that waits for its first turn */
export function useRowsInTurn<Face extends RowFace>(
  body: RefObject<HTMLElement>,
  wanted: Face[],
): (Face | undefined)[] {
  const drawn = useRef(new Map<string, Face>());
  const isTurn = useRef(false);
  const [, setTurn] = useState(0);

  const others = isTurn.current ? PER_TURN : 0;
  const { faces, isBehind } = facesNow(wanted, drawn.current, {
    ...placesInSight(body.current),
    others,
  });

  useEffect(() => {
    drawn.current = new Map(faces.flatMap((face) => (face ? [[face.key, face]] : [])));
    isTurn.current = false;
    if (!isBehind) {
      return;
    }
    const timer = setTimeout(() => {
      isTurn.current = true;
      setTurn((turn) => turn + 1);
    }, PAUSE_MS);
    return () => clearTimeout(timer);
  });
  return faces;
}

interface Places {
  /** the first and the last place that is seen */
  first: number;
  last: number;
  /** how many of the other rows have their turn */
  others: number;
}

/** the new face for the rows that are seen or have their turn, the one that is drawn for the others */
export function facesNow<Face extends RowFace>(
  wanted: Face[],
  drawn: Map<string, Face>,
  { first, last, others }: Places,
) {
  let turnsLeft = others;
  let isBehind = false;
  const faces = wanted.map((face, place) => {
    const old = drawn.get(face.key);
    if (old && isSame(old, face)) {
      return old;
    }
    if (place >= first && place <= last) {
      return face;
    }

    if (turnsLeft > 0) {
      turnsLeft -= 1;
      return face;
    }
    isBehind = true;
    return old;
  });
  return { faces, isBehind };
}
