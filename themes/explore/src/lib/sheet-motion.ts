// A sheet (components/Tearsheet) comes up from below and goes down again, over a page that stands still. Only the
// sheet itself moves, so a list of any length under it costs nothing.

const GOING_UP: KeyframeAnimationOptions = {
  duration: 360,
  easing: "cubic-bezier(0.32, 0.72, 0, 1)",
};

const GOING_DOWN: KeyframeAnimationOptions = {
  duration: 220,
  easing: "cubic-bezier(0.4, 0, 0.9, 0.7)",
  // it is gone until it is closed
  fill: "forwards",
};

const BELOW = { transform: "translateY(100%)" };
const IN_PLACE = { transform: "none" };
const BRIGHT = { opacity: 0 };
const DARK = { opacity: 1 };

/** the strip behind the iPhone's clock with the page at its top: the body's own colour, which the styles darken for as
 *  long as a sheet is open (tearsheet.css) */
const STRIP_BRIGHT = { backgroundColor: "var(--sbc)" };

const isOverPage = (sheet: HTMLDialogElement) => !sheet.parentElement?.closest("dialog[open]");

/** all stop at once for who wants nothing to move */
function move(sheet: HTMLDialogElement, isUp: boolean) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return [];
  }
  const options = isUp ? GOING_UP : GOING_DOWN;
  const shading = { ...options, easing: "linear" };
  const inTurn = (first: Keyframe, second: Keyframe) => (isUp ? [first, second] : [second, first]);
  const moves = [
    sheet.animate(inTurn(BELOW, IN_PLACE), options),
    sheet.animate(inTurn(BRIGHT, DARK), { ...shading, pseudoElement: "::backdrop" }),
  ];
  if (document.documentElement.classList.contains("edge") && isOverPage(sheet)) {
    const { backgroundColor } = getComputedStyle(document.body);
    moves.push(document.body.animate(inTurn(STRIP_BRIGHT, { backgroundColor }), shading));
  }
  return moves;
}

let isRising = false;

/** sheets that are drawn by `show` come up; one that is there when its address is opened stands there */
export async function rising(show: () => Promise<void>) {
  isRising = true;
  await show();
  isRising = false;
}

/** for the sheet itself, before it is seen */
export function raise(sheet: HTMLDialogElement) {
  if (isRising) {
    move(sheet, true);
  }
}

let onItsWay: Animation[] = [];

/** a sheet goes down, and can be neither pressed nor closed again meanwhile */
export const isLowering = () => onItsWay.length > 0;

/** sheets that lie on each other go down as one, and `show` draws the page without them once they are out of sight */
export async function lower(sheets: HTMLDialogElement[], show: () => Promise<void>) {
  onItsWay = sheets.flatMap((sheet) => move(sheet, false));
  const moves = onItsWay;
  await Promise.allSettled(moves.map(({ finished }) => finished));
  await show();
  onItsWay = [];
  // it is where it belongs when it opens the next time
  for (const one of moves) {
    one.cancel();
  }
}

/** ends what goes down now */
export function hurry() {
  for (const one of onItsWay) {
    one.finish();
  }
}
