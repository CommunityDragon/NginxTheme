// The nav bar's place on iPhone Safari 26.0 (html.edge); main.ts imports it for that alone.

import { onScroll, scrollTop } from "../lib/scroll";
import { $, doc, hasClass } from "./dom";

// Once a keyboard has been up, Safari keeps the visual viewport `gap` px (some 20) shorter than the
// layout viewport whenever its own bar is small, and then draws everything fixed or sticky too
// high: by as much as the page has moved down since it last turned, up to that difference, and back
// again on the way up (WebKit 297779; only restarting Safari clears it). The bar therefore hangs
// from the bottom of the layout viewport (#no, main.css): as Safari's bar shrinks, that bottom goes
// down by as much as Safari takes the bar up, with no script in between. What is left to do here
// is to tell #no how far down that is (--k): min(gap, lift + barOut), where barOut is how far
// Safari's bar is out (100lvh - innerHeight) and lift is how far Safari draws fixed boxes too high,
// counted from the scroll alone (visualViewport.offsetTop is no measure of it) and led by one step
// of the scroll once two go the same way (a first step of 3px or more by 1px only), as what is set
// here reaches the screen a frame or more late. `gap` is read whenever the difference shows (it is
// 100lvh - visualViewport.height then) and kept in sessionStorage by width, as the stale keyboard
// outlives the page; a tab that turns out to have none (no difference with Safari's bar further in
// than `gap`) gives it up. With no gap (any healthy Safari), an open keyboard or a zoomed page
// nothing is set at all. Same as raw's page.js.
const FRAME_MS = 1000 / 60;
/** a difference this large is an open keyboard, not a stale one */
const MAX_GAP = 60;
/** how long the keyboard takes to leave after a field loses focus, ms */
const KEYBOARD_LEAVE_MS = 600;
/** frames still looked at after the last one that brought something new */
const FRAMES_TO_WATCH = 3;
/** looks further apart than this many frames come from events, not from the frame loop */
const MAX_LEAD_FRAMES = 4;
/** a first step of this many px a frame or more leads by 1px */
const FIRST_LEAD_STEP = 3;

const navHolder = $("no");
const viewport = window.visualViewport;

if (hasClass("edge") && navHolder && viewport) {
  // 100lvh, read again whenever the looks start: Safari can lay a page out before its own bars are
  // in place
  let layoutHeight = 0;
  let lift = 0; // how far Safari draws fixed boxes too high, px
  let applied = 0; // what #no has now
  let prevScroll = scrollTop(); // the frame before: the scroll,
  let prevDiff = 0; // the difference,
  let prevStep = 0; // the scroll's step
  let prevTime = 0; // and its time
  let gapWidth = 0; // the width the gap belongs to (a turned phone has its own),
  let gap = 0; // and the gap
  let framesLeft = 0; // frames still to look at
  let frameRequest = 0; // the next frame's look, once asked for
  let holdUntil = 0; // the keyboard is still leaving until then
  const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
  // (by selector rather than raw's tag name test: onKey's below starts the same, so it adds next to
  // nothing to core)
  const isTyping = () => {
    const active = doc.activeElement as HTMLElement | null;
    return active !== null && (active.matches("input,textarea,select") || active.isContentEditable);
  };
  const keepGap = (value: number) => {
    gap = value;
    try {
      sessionStorage[`navg${gapWidth}`] = value;
    } catch {}
  };
  const follow = () => {
    const now = performance.now();
    const frames = (now - prevTime) / FRAME_MS; // frames since the last look
    if (frames < 0.4) {
      return; // this frame has had its look
    }

    // the looks had stopped: what is new came in the frame before
    const hadStopped = framesLeft === 0 && prevTime > 0;
    const steps = hadStopped ? 1 : frames;
    const y = scrollTop();
    // zoomed, typing or the keyboard still leaving: nothing to go by
    const isZoomed = Math.abs(viewport.scale - 1) > 0.01;
    const paused = isZoomed || isTyping() || now < holdUntil;
    const hidden = isZoomed ? 0 : innerHeight - viewport.height; // by a keyboard, there or stale
    const diff = paused ? 0 : hidden;
    const step = y - prevScroll;

    if (framesLeft === 0) {
      layoutHeight = navHolder.getBoundingClientRect().height + applied;
    }
    if (innerWidth !== gapWidth) {
      gapWidth = innerWidth;
      gap = storedGap(gapWidth);
    }

    const barOut = layoutHeight - innerHeight;
    let target = 0;
    const isStaleKeyboard = diff > 0.5 && diff < MAX_GAP;
    if (isStaleKeyboard) {
      if (Math.abs(diff + barOut - gap) > 0.25) {
        keepGap(diff + barOut);
      }
      lift = clamp(lift + step, 0, diff);
      target = clamp(lift + lead(step, prevStep, steps), 0, diff);
    } else {
      // over a keyboard the page can move further up, and stays there when it leaves
      lift = clamp(lift + step, 0, hidden);
      if (!paused && barOut < gap - 1) {
        keepGap(Math.max(barOut, 0));
      }
    }

    if (paused) {
      target = 0;
    } else {
      const onPixel = Math.round((target + barOut) * devicePixelRatio) / devicePixelRatio;
      target = clamp(onPixel, 0, gap);
    }

    const hasNews = step !== 0 || diff !== prevDiff;
    framesLeft = hasNews ? FRAMES_TO_WATCH : Math.max(framesLeft - 1, 0);
    prevScroll = y;
    prevDiff = diff;
    prevStep = frames < MAX_LEAD_FRAMES ? step : 0; // in real frames, even when the looks had stopped
    prevTime = now;

    if (target !== applied) {
      applied = target;
      navHolder.style.setProperty("--k", `${target}px`);
    }
  };

  // looked at on every scroll and resize, and once a frame until three have brought nothing new
  const frame = () => {
    frameRequest = 0;
    follow();
    if (framesLeft > 0) {
      frameRequest = requestAnimationFrame(frame);
    }
  };
  const look = () => {
    follow();
    if (frameRequest === 0) {
      frameRequest = requestAnimationFrame(frame);
    }
  };

  addEventListener(
    "focusout",
    () => {
      holdUntil = performance.now() + KEYBOARD_LEAVE_MS;
      look();
      setTimeout(look, KEYBOARD_LEAVE_MS + FRAME_MS);
    },
    true,
  );
  onScroll(look);
  // (the window's own resize too: Safari's bar moves innerHeight alone while the difference shows)
  addEventListener("resize", look);
  viewport.addEventListener("resize", look);
  viewport.addEventListener("scroll", look);
  look();
}

/** the gap kept for this width, 0 when none is */
function storedGap(width: number): number {
  try {
    return Number(sessionStorage[`navg${width}`]) || 0;
  } catch {
    return 0;
  }
}

/**
 * How far the bar leads the scroll: the scroll's step once the one before went the same way; a
 * first one of FIRST_LEAD_STEP px a frame or more leads by 1px only, all a lead may cost when the
 * finger turns right after it. None when the looks came too far apart to tell.
 */
function lead(step: number, prevStep: number, steps: number): number {
  if (steps >= MAX_LEAD_FRAMES) {
    return 0;
  }
  if (step * prevStep > 0) {
    return step / steps;
  }
  if (Math.abs(step) >= FIRST_LEAD_STEP * steps) {
    return Math.sign(step);
  }
  return 0;
}
