// A workaround for a bug in iPhone Safari 26.0 (pages with html.is-iphone-safari, see
// head/head.ts).
//
// The bug (WebKit 297779; only restarting Safari clears it): once a keyboard has been up, Safari
// keeps the visual viewport a "stale gap" G (some 20px) shorter than the layout viewport whenever
// its own toolbar is collapsed. It then draws everything fixed or sticky too high: by as much as
// the page has scrolled down since the scroll last changed direction, up to G, and back again on
// the way up.
//
// The fix: the nav bar hangs from the bottom of the layout viewport (#nav-edge-sticky,
// parts/nav.css), so as Safari's toolbar shrinks, that bottom moves down by as much as Safari
// draws the bar too high, with no script involved. What is left for this module is to tell
// #nav-edge-sticky how far down to move (--toolbar-offset): min(G, drawnTooHighBy + toolbarExtent).
// toolbarExtent is how far Safari's toolbar is out (100lvh - innerHeight). drawnTooHighBy is how
// far Safari draws fixed boxes too high, worked out from the scroll alone (visualViewport.offsetTop
// doesn't measure it). Once two scroll steps go the same way it is led by one more step, since what
// is set here reaches the screen a frame or more late; a first step of 3px a frame or more leads by
// 1px only.
//
// G is measured whenever the gap shows (it is then 100lvh - visualViewport.height) and kept in
// sessionStorage per window width, since the stale keyboard outlives the page. A tab that turns
// out not to have the bug (no gap while Safari's toolbar is further in than G) drops it. With no G
// (any healthy Safari), with a keyboard open or with the page zoomed, nothing is set at all.
// The explore theme's main.ts has the same code.
//
// initSafariFix() starts the looks; updateOffset() is one look. The steps follow in the order
// they are called.
import { $ } from "../../shared/dom.ts";
import { rootElement } from "../../shared/page.ts";

const FRAME_MS = 1000 / 60;

// What initSafariFix() finds: #nav-edge-sticky, and window.visualViewport.
let navOuter: HTMLElement;
let visualViewport: VisualViewport;

// What the fix has worked out, and what it has set.
let largeViewportHeight = 0; // 100lvh, read again whenever a run of looks starts (see updateOffset)
let drawnTooHighBy = 0; // how far Safari draws fixed boxes too high, px
let appliedOffset = 0; // the --toolbar-offset that #nav-edge-sticky has now

// The state at the previous look:
let lastScrollY = 0; // the scroll position (initSafariFix() reads the first),
let lastGap = 0; // the gap between the layout and the visual viewport,
let lastScrollStep = 0; // the scroll's step,
let lastLookTime = 0; // and the time.

// G, kept per window width:
let staleGapWidth = 0; // the window width staleGap belongs to (a turned phone has its own),
let staleGap = 0; // and G itself

// When to look next:
let framesToWatch = 0; // frames still to look at, once a frame
let frameRequest = 0; // the requestAnimationFrame of the next look, once asked for
let keyboardLeavingUntil = 0; // the keyboard is still going away until this time

/** Starts the workaround on iPhone Safari 26.0 (html.is-iphone-safari); does nothing anywhere else. */
export function initSafariFix() {
  const edgeSticky = $("#nav-edge-sticky") as HTMLElement | null;
  const viewport = window.visualViewport;
  if (!rootElement.classList.contains("is-iphone-safari") || !edgeSticky || !viewport) {
    return;
  }

  navOuter = edgeSticky;
  visualViewport = viewport;
  lastScrollY = scrollY;

  // Looks happen on every scroll and resize, and then once a frame until three frames have
  // brought nothing new.
  addEventListener("focusout", onFocusOut, true);
  addEventListener("scroll", look, { passive: true });
  // The window's own resize too: Safari's toolbar changes innerHeight alone while the gap shows.
  addEventListener("resize", look);
  visualViewport.addEventListener("resize", look);
  visualViewport.addEventListener("scroll", look);
  look();
}

/** A text field lost the focus: give the keyboard 600 ms to go away before measuring, and look again then. */
function onFocusOut() {
  keyboardLeavingUntil = performance.now() + 600;
  look();
  setTimeout(look, 600 + FRAME_MS);
}

/** Looks now, and then once a frame (onFrame()) for as long as framesToWatch says. */
function look() {
  updateOffset();
  if (!frameRequest) {
    frameRequest = requestAnimationFrame(onFrame);
  }
}

function onFrame() {
  frameRequest = 0;
  updateOffset();
  if (framesToWatch) {
    frameRequest = requestAnimationFrame(onFrame);
  }
}

/**
 * Looks at the viewport and the scroll, and sets --toolbar-offset on #nav-edge-sticky if it
 * should change.
 */
function updateOffset() {
  const now = performance.now();
  const framesSinceLook = (now - lastLookTime) / FRAME_MS;
  if (framesSinceLook < 0.4) {
    return; // this frame has had its look already
  }

  // When the looks had stopped, whatever changed came in during the frame just before.
  const stepFrames = !framesToWatch && lastLookTime ? 1 : framesSinceLook;
  const currentScrollY = scrollY;
  // Zoomed in, typing, or the keyboard still leaving: there is nothing to go by.
  const isZoomed = Math.abs(visualViewport.scale - 1) > 0.01;
  const unmeasurable = isZoomed || isTyping() || now < keyboardLeavingUntil;
  // What a keyboard hides, one that is there or a stale one.
  const hidden = isZoomed ? 0 : innerHeight - visualViewport.height;
  const gap = unmeasurable ? 0 : hidden;
  const scrollStep = currentScrollY - lastScrollY;

  // Safari can lay a page out before its own toolbars are in place, so 100lvh is read again
  // whenever a run of looks starts.
  if (!framesToWatch) {
    largeViewportHeight = navOuter.getBoundingClientRect().height + appliedOffset;
  }
  if (innerWidth !== staleGapWidth) {
    readStaleGap();
  }
  const toolbarExtent = largeViewportHeight - innerHeight;

  let offset = 0;
  if (gap > 0.5 && gap < 60) {
    offset = followScroll({ gap, toolbarExtent, scrollStep, stepFrames });
  } else {
    // Over a keyboard the page can move further up, and stays there when the keyboard leaves.
    drawnTooHighBy = clamp(drawnTooHighBy + scrollStep, 0, hidden);
    onNoGap(unmeasurable, toolbarExtent);
  }
  // Add the toolbar's extent, round to whole device pixels, and keep it between 0 and G.
  offset = unmeasurable
    ? 0
    : clamp(
        Math.round((offset + toolbarExtent) * devicePixelRatio) / devicePixelRatio,
        0,
        staleGap,
      );

  // Keep looking every frame until three frames have brought nothing new.
  framesToWatch = scrollStep || gap !== lastGap ? 3 : Math.max(0, framesToWatch - 1);
  lastScrollY = currentScrollY;
  lastGap = gap;
  // Counted in real frames, even when the looks had stopped.
  lastScrollStep = framesSinceLook < 4 ? scrollStep : 0;
  lastLookTime = now;

  if (offset !== appliedOffset) {
    appliedOffset = offset;
    navOuter.style.setProperty("--toolbar-offset", offset + "px");
  }
}

/** Whether a text field has the focus, so the keyboard is (or may be) up. */
function isTyping() {
  const focused = document.activeElement;
  return (
    focused !== null &&
    (/^(INPUT|TEXTAREA|SELECT)$/.test(focused.tagName) ||
      (focused as HTMLElement).isContentEditable)
  );
}

/** The window has a new width: G is the one kept for that width, if any. */
function readStaleGap() {
  staleGapWidth = innerWidth;
  staleGap = 0;
  try {
    staleGap = Number(sessionStorage.getItem("navg" + staleGapWidth)) || 0;
  } catch {}
}

/** What a look found while the gap shows (see updateOffset). */
interface GapLook {
  /** The gap between the layout and the visual viewport, px. */
  gap: number;
  /** How far Safari's toolbar is out (100lvh - innerHeight), px. */
  toolbarExtent: number;
  /** How far the page scrolled since the last look, and over how many frames. */
  scrollStep: number;
  stepFrames: number;
}

/**
 * The bug shows: measures G, and follows the scroll. Returns how far Safari draws fixed boxes too
 * high, with the lead (scrollLead()), between 0 and the gap.
 */
function followScroll({ gap, toolbarExtent, scrollStep, stepFrames }: GapLook) {
  if (Math.abs(gap + toolbarExtent - staleGap) > 0.25) {
    rememberStaleGap(gap + toolbarExtent);
  }
  drawnTooHighBy = clamp(drawnTooHighBy + scrollStep, 0, gap);
  return clamp(drawnTooHighBy + scrollLead(scrollStep, stepFrames), 0, gap);
}

/**
 * How far to lead by: by the scroll's step once the step before went the same way; a first step of
 * 3px a frame or more leads by 1px only, which is all a lead can cost when the finger turns right
 * after it. No lead after a pause of 4 frames or more.
 */
function scrollLead(scrollStep: number, stepFrames: number) {
  if (stepFrames >= 4) {
    return 0;
  }
  if (scrollStep * lastScrollStep > 0) {
    return scrollStep / stepFrames;
  }
  if (Math.abs(scrollStep) >= 3 * stepFrames) {
    return Math.sign(scrollStep);
  }
  return 0;
}

/**
 * No gap, or a keyboard. No gap although Safari's toolbar is further in than G means
 * this tab has no (or a smaller) stale gap.
 */
function onNoGap(unmeasurable: boolean, toolbarExtent: number) {
  if (!unmeasurable && toolbarExtent < staleGap - 1) {
    rememberStaleGap(Math.max(toolbarExtent, 0));
  }
}

/** Keeps G, in sessionStorage too (per window width), since the stale keyboard outlives the page. */
function rememberStaleGap(value: number) {
  staleGap = value;
  try {
    sessionStorage.setItem("navg" + staleGapWidth, "" + value);
  } catch {}
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}
