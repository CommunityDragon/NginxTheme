// The ads (Google auto ads), loaded once the page is usable. The ad script starts with a long task
// (0.7 s on a laptop, more on a phone), so it waits for a pause: 2.5 s with nothing scrolled,
// touched, clicked or typed (8 s if the visitor has not started yet). A first scroll is usually
// the start of several, so a fixed delay after it put the task in the middle of them. (Auto ads
// place themselves: there are no slots to watch for.)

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
    for (const eventName of activityEvents) removeEventListener(eventName, onActivity, true);
    const idleCallback = window.requestIdleCallback as typeof requestIdleCallback | undefined;
    if (idleCallback) requestIdleCallback(loadAdScript, { timeout: 2000 });
    else loadAdScript();
  };

  /** Any activity starts the 2.5 s pause over. */
  const onActivity = () => {
    clearTimeout(pauseTimer);
    pauseTimer = setTimeout(startWhenIdle, 2500);
  };

  addEventListener("load", () => {
    for (const eventName of activityEvents)
      addEventListener(eventName, onActivity, { capture: true, passive: true });
    pauseTimer = setTimeout(startWhenIdle, 8000);
  });
}
