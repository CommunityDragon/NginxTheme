// Search as an extension: activating reads the saved file list into memory (a press, focus, or the
// phone menu opening; a hover only fetches the code), and registers search.open, which the search
// buttons, "/" and Ctrl/Cmd+K run (core/ext/host.ts). The palette is ./palette.ts.
import type { Ctx } from "../../core/ext/api";
import { mountSearch, warmSearch } from "./palette";

export function activate(ctx: Ctx) {
  warmSearch(ctx.route);
  ctx.commands.register("search.open", (e, from) =>
    // keyboard: a key, or a button pressed with Enter/Space (a click with no pointer)
    mountSearch(null, {
      ...ctx.route,
      from,
      kb: !(e instanceof MouseEvent) || e.detail === 0,
    }),
  );
}
