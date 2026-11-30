// The nav bar's place on iPhone Safari 26.0 (html.edge); main.ts imports it for that alone.
import { $, doc, hasClass } from "./dom";
import { onScroll, scrollTop } from "./scroll";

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
const navHolder = $("no");
const viewport = window.visualViewport;
if (hasClass("edge") && navHolder && viewport) {
  const frameMs = 1000 / 60; // a frame, ms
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
    return !!active && (active.matches("input,textarea,select") || active.isContentEditable);
  };
  const keepGap = (value: number) => {
    gap = value;
    try {
      sessionStorage[`navg${gapWidth}`] = value;
    } catch {}
  };
  const follow = () => {
    const now = performance.now();
    const frames = (now - prevTime) / frameMs; // frames since the last look
    if (frames < 0.4) return; // this frame has had its look
    // the looks had stopped: what is new came in the frame before
    const steps = !framesLeft && prevTime ? 1 : frames;
    const y = scrollTop();
    // zoomed, typing or the keyboard still leaving: nothing to go by
    const paused = Math.abs(viewport.scale - 1) > 0.01 || isTyping() || now < holdUntil;
    const diff = paused ? 0 : innerHeight - viewport.height;
    const step = y - prevScroll;
    if (!framesLeft) layoutHeight = navHolder.getBoundingClientRect().height + applied;
    if (innerWidth !== gapWidth) {
      gapWidth = innerWidth;
      gap = 0;
      try {
        gap = +sessionStorage[`navg${gapWidth}`] || 0;
      } catch {}
    }
    const barOut = layoutHeight - innerHeight;
    let target = 0;
    if (diff > 0.5 && diff < 60) {
      if (Math.abs(diff + barOut - gap) > 0.25) keepGap(diff + barOut);
      lift = clamp(lift + step, 0, diff);
      // the scroll's step once the one before went the same way; a first one of 3px a frame or
      // more leads by 1px only, all a lead may cost when the finger turns right after it
      target = clamp(
        lift +
          (steps < 4
            ? step * prevStep > 0
              ? step / steps
              : Math.abs(step) >= 3 * steps
                ? Math.sign(step)
                : 0
            : 0),
        0,
        diff,
      );
    } else {
      lift = 0;
      if (!paused && barOut < gap - 1) keepGap(Math.max(barOut, 0));
    }
    target = paused
      ? 0
      : clamp(Math.round((target + barOut) * devicePixelRatio) / devicePixelRatio, 0, gap);
    framesLeft = step || diff !== prevDiff ? 3 : framesLeft && framesLeft - 1;
    prevScroll = y;
    prevDiff = diff;
    prevStep = frames < 4 ? step : 0; // in real frames, even when the looks had stopped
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
    if (framesLeft) frameRequest = requestAnimationFrame(frame);
  };
  const look = () => {
    follow();
    if (!frameRequest) frameRequest = requestAnimationFrame(frame);
  };
  addEventListener(
    "focusout",
    () => {
      holdUntil = performance.now() + 600;
      look();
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
