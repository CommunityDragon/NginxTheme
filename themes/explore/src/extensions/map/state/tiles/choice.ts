// Which pieces of a map a picture gets. It begins with those at the top, and the piece that shows the largest
// error on the screen is replaced by the two below it, again and again, until as many triangles are used as the
// machine can draw. So what a picture costs depends on the machine and never on the map.
import type { Tree } from "../../../../workers/tiles/protocol.ts";
import { createHeap } from "./heap.ts";

/** the memory is made of pages: each has room for so many vertices on the card, and for the corners of as many
 *  triangles on the page */
export const PAGE_VERTICES = 256;
export const PAGE_CORNERS = PAGE_VERTICES * 3;

export const pagesFor = (vertices: number, triangles: number) =>
  Math.ceil(Math.max(vertices, triangles) / PAGE_VERTICES);

/** what one picture may have */
export interface Budget {
  triangles: number;
  /** so many pages have room for what is drawn, and what is above that */
  pages: number;
  /** errors of fewer pixels than this do not matter */
  pixels: number;
}

/** what is known of the pieces from where the camera is */
export interface Scope {
  isShown(piece: number): boolean;
  distanceTo(piece: number): number;
  /** how many pixels a metre has, a metre away */
  pixels(): number;
}

/** a list that is used again and again: only its first `count` numbers are good */
export interface Listed {
  items: Uint32Array;
  count: number;
}

/** a piece that was replaced in the last picture is so much more likely to be replaced again: without this two
 *  pieces that are about as important would take turns while the camera moves */
const STICKY = 1.15;

export type Chooser = ReturnType<typeof createChooser>;

export function createChooser(tree: Tree) {
  const { errors, children, triangles } = tree;
  const count = errors.length;
  const pages = Uint8Array.from(tree.vertices, (one, i) => pagesFor(one, triangles[i]));
  const listed = (): Listed => ({ items: new Uint32Array(count), count: 0 });
  /** what the picture should have, what is above that, and what it gets for now */
  const wanted = listed();
  const open = listed();
  const drawn = listed();
  const heap = createHeap(count);
  /** the error of a piece on the screen, in pixels, as of the last choice that looked at it */
  const shownErrors = new Float32Array(count);
  /** in which choice a piece was wanted or replaced: these count on, so nothing has to be wiped */
  const wantedIn = new Uint32Array(count);
  const openIn = new Uint32Array(count);
  let round = 1;
  /** the triangles that are used, and the pages that are left */
  let used = 0;
  let room = 0;

  const add = (list: Listed, piece: number) => {
    list.items[list.count] = piece;
    list.count += 1;
  };

  function want(piece: number) {
    wantedIn[piece] = round;
    add(wanted, piece);
  }

  /** looks at a piece that may get smaller ones in its place */
  function consider(piece: number, scope: Scope) {
    const error = (errors[piece] * scope.pixels()) / scope.distanceTo(piece);
    shownErrors[piece] = error;
    heap.push(piece, openIn[piece] === round - 1 ? error * STICKY : error);
  }

  /** starts anew with the pieces at the top (`tops`) */
  function choose(tops: readonly number[], scope: Scope, budget: Budget) {
    round += 1;
    wanted.count = 0;
    open.count = 0;
    heap.clear();
    used = 0;
    room = budget.pages;
    for (const top of tops) {
      if (scope.isShown(top)) {
        consider(top, scope);
        used += triangles[top];
        room -= pages[top];
      }
    }

    while (heap.count() > 0) {
      const error = heap.heaviest();
      const piece = heap.pop();
      const isFine = children[piece] === 0 || error < budget.pixels;
      if (isFine || !replace(piece, scope, budget)) {
        want(piece);
      }
    }
  }

  /** puts the two pieces below one in its place, or those of them that show; false when there is no room */
  function replace(piece: number, scope: Scope, budget: Budget) {
    const child = children[piece];
    let more = -triangles[piece];
    let morePages = 0;
    for (let one = child; one < child + 2; one += 1) {
      if (scope.isShown(one)) {
        more += triangles[one];
        morePages += pages[one];
      }
    }
    if (used + more > budget.triangles || morePages > room) {
      return false;
    }

    used += more;
    room -= morePages;
    openIn[piece] = round;
    add(open, piece);
    for (let one = child; one < child + 2; one += 1) {
      if (scope.isShown(one)) {
        consider(one, scope);
      }
    }
    return true;
  }

  /** what is drawn while some of the wanted pieces are still on their way: in their place comes what is above
   *  them, with everything below that left out. So there is never a hole, and never something twice */
  function standIn(tops: readonly number[], isThere: (piece: number) => boolean) {
    drawn.count = 0;
    for (const top of tops) {
      cover(top, isThere);
    }
    return drawn;
  }

  /** draws a piece or what is below it; false when neither is there */
  function cover(piece: number, isThere: (piece: number) => boolean): boolean {
    if (openIn[piece] === round) {
      const before = drawn.count;
      const child = children[piece];
      if (cover(child, isThere) && cover(child + 1, isThere)) {
        return true;
      }
      drawn.count = before;
    } else if (wantedIn[piece] !== round) {
      // out of sight
      return true;
    }
    if (!isThere(piece)) {
      return false;
    }
    add(drawn, piece);
    return true;
  }

  return {
    choose,
    standIn,
    wanted,
    open,
    /** how many triangles the wanted pieces have */
    triangles: () => used,
    /** the error of a piece on the screen, in pixels, for one that was looked at last time */
    errorOf: (piece: number) => shownErrors[piece],
  };
}
