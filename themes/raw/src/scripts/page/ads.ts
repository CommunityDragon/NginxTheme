// The ads (Google auto ads), loaded once the page is usable. The ad script starts with a long task
// (0.7 s on a laptop, more on a phone), so it waits for a pause: 2.5 s with nothing scrolled,
// touched, clicked or typed (8 s if the visitor has not started yet). A first scroll is usually
// the start of several, so a fixed delay after it put the task in the middle of them. (Auto ads
// place themselves: there are no slots to watch for.)

const PAUSE_MS = 2500;
const FIRST_PAUSE_MS = 8000; // before the visitor has done anything
const IDLE_TIMEOUT_MS = 2000; // the longest the script waits for an idle moment after the pause

/** Loads the ad script once the page has loaded and the visitor pauses. */
export function initAds() {
  const loadAdScript = () => {
    const script = document.createElement("script");
    script.async = true;
    script.crossOrigin = "anonymous";
    script.src =
      "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js" +
      "?client=ca-pub-9244612115606151";
    document.head.append(script);
  };

  // The events that count as the visitor being busy. They are listened to in the capture phase:
  // #page-scroll's scroll (html.is-iphone-safari) does not bubble.
  const activityEvents = ["pointerdown", "keydown", "wheel", "touchstart", "scroll"];
  let pauseTimer = 0;

  /** The pause has come: stop listening and load the script when the browser is idle. */
  const startWhenIdle = () => {
    // Not every browser has requestIdleCallback; without it the script loads right away.
    for (const eventName of activityEvents) {
      removeEventListener(eventName, onActivity, true);
    }
    const idleCallback = window.requestIdleCallback as typeof requestIdleCallback | undefined;
    if (idleCallback) {
      requestIdleCallback(loadAdScript, { timeout: IDLE_TIMEOUT_MS });
    } else {
      loadAdScript();
    }
  };

  /** Any activity starts the 2.5 s pause over. */
  const onActivity = () => {
    clearTimeout(pauseTimer);
    pauseTimer = setTimeout(startWhenIdle, PAUSE_MS);
  };

  addEventListener("load", () => {
    for (const eventName of activityEvents) {
      addEventListener(eventName, onActivity, { capture: true, passive: true });
    }
    pauseTimer = setTimeout(startWhenIdle, FIRST_PAUSE_MS);
  });
}
