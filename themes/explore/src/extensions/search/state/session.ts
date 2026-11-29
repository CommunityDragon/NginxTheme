import type { Res } from "../types.ts";

/** what survives closing the palette (until reload): query, scope and results */
export const session = {
  q: "",
  /** q is still being typed (core's stand-in field took it while the chunk loaded) */
  typing: false,
  scope: null as "dir" | "all" | null,
  res: null as Res | null,
};
