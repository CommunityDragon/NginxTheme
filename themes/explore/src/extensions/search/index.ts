// Search as an extension: starting reads the saved file list into memory (a press, focus, or the
// phone menu opening; a hover only fetches the code), and gives the search.open command, which the
// search buttons, "/" and Ctrl/Cmd+K run (core/ext/host.ts). The palette is
// ./components/Palette.tsx, mounted by ./state/mount.tsx in #searchRoot, an overlay box made on
// the first open. Turned off, it closes at once: the page unlocks and the worker stops.
import "../../styles/augment-tints.css";
import "./search.css";
import { defineExtension, FIND_PICTURE } from "../../api";
import { findUrl } from "../../lib/find-url";
import { pageUrl } from "../../lib/page-url";
import type manifest from "./manifest";
import { disconnect, warmSearch } from "./state/link";
import { mountSearch, unmountSearch } from "./state/mount";

export default defineExtension<typeof manifest>(({ route, page, signal, use }) => {
  warmSearch(route);

  /** when its page could not be loaded here, the visitor can still give the picture there */
  const showPicture = async (picture: File) => {
    const [show] = await use(FIND_PICTURE);
    if (show) {
      show(picture);
    } else {
      location.assign(pageUrl(findUrl(route.patch || route.home)));
    }
  };

  // the overlay box goes with the signal, the palette's tree and the worker here
  signal.addEventListener(
    "abort",
    () => {
      unmountSearch();
      disconnect();
    },
    { once: true },
  );

  let host: HTMLElement | null = null;
  const open = (e?: Event, from?: Element | null) => {
    host ??= page.mount("overlay", { id: "searchRoot" });
    // keyboard: a key, or a button pressed with Enter/Space (a click with no pointer)
    mountSearch(host, {
      ...route,
      from,
      onPicture: showPicture,
      fromKeyboard: !(e instanceof MouseEvent) || e.detail === 0,
    });
  };
  return { commands: { "search.open": open } };
});
