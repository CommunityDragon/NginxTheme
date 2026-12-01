// Search as an extension: activating reads the saved file list into memory (a press, focus, or the
// phone menu opening; a hover only fetches the code), and registers search.open, which the search
// buttons, "/" and Ctrl/Cmd+K run (core/ext/host.ts). The palette is ./components/Palette.tsx,
// mounted by ./state/mount.tsx in #searchRoot, an overlay box made on the first open. deactivate()
// closes it at once, so turning it off in Settings applies without a reload.
import "./search.css";
import type { Ctx } from "../../core/ext/api";
import { disconnect, warmSearch } from "./state/link";
import { mountSearch, unmountSearch } from "./state/mount";

/** reads the patch's saved file list into memory and registers search.open */
export function activate(ctx: Ctx) {
  warmSearch(ctx.route);
  let host: HTMLElement | undefined;
  const searchRoot = () => {
    host ??= ctx.mount("overlay", { id: "searchRoot" });
    return host;
  };
  ctx.commands.register("search.open", (e, from) =>
    // keyboard: a key, or a button pressed with Enter/Space (a click with no pointer)
    mountSearch(searchRoot(), {
      ...ctx.route,
      from,
      fromKeyboard: !(e instanceof MouseEvent) || e.detail === 0,
    }),
  );
}

/** turned off: the palette closes, its tree goes and the worker stops (the overlay box goes with
 *  ctx.signal) */
export function deactivate() {
  unmountSearch();
  disconnect();
}
