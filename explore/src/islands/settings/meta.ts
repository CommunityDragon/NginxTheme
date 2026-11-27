import type { IslandMeta } from "../../core/islands";

// the gear button in the nav (the phone menu's Settings clicks it too). The chunk is fetched a moment
// after load, without mounting, so the first open is instant rather than a download away.
// Only a bare data-set: the cdn tool's option chips carry data-set="key=value".
export default {
  on: '[data-set=""]',
  idle: () => {
    setTimeout(() => import("./index"), 2500);
    return false;
  },
} satisfies IslandMeta;
