// The League of Legends line of the games menu (".game-versions": the dropdown's and the phone
// sheet's): what latest and pbe point at, as "Latest 16.23 · PBE 16.24". The last line known is
// written from the start, so no text arrives under the finger. The current versions are fetched
// while the page is idle (or as soon as a finger heads for the menu), and a changed line fades in.
// Each half is a no-wrap span, so a narrow tile breaks the line at the dot, never inside "Latest
// 16.23". The sheet keeps room for two lines (parts/nav-phone-menu.css), so the tile never grows
// under the finger.
// Called by initNav (nav.ts).
import { shortVersion, versionOf } from "../../shared/versions.ts";

/** Fills the games menu's LoL line, first from the last one known, then from the patches. */
export function initGamesMenu() {
  /**
   * Writes a line such as "Latest 16.23 · PBE 16.24" into an element, with each part (split at
   * " · ") in a no-wrap span of its own.
   */
  const setLine = (element: Element, line: string) =>
    element.replaceChildren(
      ...line.split(" · ").flatMap((part, index) => {
        const span = document.createElement("span");
        span.textContent = part;
        return index ? [" · ", span] : [span];
      }),
    );

  /**
   * Shows a new line in every ".game-versions" element where it differs, fading it in unless motion
   * is reduced.
   */
  const showLine = (line: string) => {
    for (const element of document.querySelectorAll(".game-versions")) {
      if (element.textContent === line) {
        continue;
      }
      setLine(element, line);
      if (!matchMedia("(prefers-reduced-motion:reduce)").matches) {
        element.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
      }
    }
  };

  // The last line that was fetched (localStorage.gv). Storage can be unavailable or full, so every
  // access is guarded.
  try {
    if (localStorage.gv) {
      for (const element of document.querySelectorAll(".game-versions")) {
        setLine(element, localStorage.gv);
      }
    }
  } catch {}

  // The versions are fetched at most once, whichever trigger comes first.
  let started: Promise<void> | undefined;
  const loadVersions = () =>
    (started ??= Promise.all(["latest", "pbe"].map(versionOf)).then(([latest, pbe]) => {
      // if either could not be read, keep what is shown
      if (!latest || !pbe) {
        return;
      }
      const line = `Latest ${shortVersion(latest.v)} · PBE ${shortVersion(pbe.v)}`;
      try {
        localStorage.gv = line;
      } catch {}
      showLine(line);
    }));

  // Fetch when the browser is idle (a browser without requestIdleCallback uses a timeout)...
  const scheduleLoad = window.requestIdleCallback || setTimeout;
  scheduleLoad(loadVersions);
  // ...or at once when a finger or pointer goes down on the buttons that open the menu.
  for (const button of document.querySelectorAll("#nav-games-button,#nav-projects-button")) {
    button.addEventListener("pointerdown", loadVersions, { once: true, passive: true });
  }
}
