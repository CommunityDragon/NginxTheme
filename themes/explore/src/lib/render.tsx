// The views are Preact markup plus event delegation, so each owns a few .vx boxes and renders into
// them.
import { type ComponentChildren, Fragment, render } from "preact";

/** render into box as a new tree each time, as the innerHTML it replaces did: focus, a half-loaded
 *  image or a clicked button never carry over to the next render */
export const fresh = (box: Element) => {
  let n = 0;
  return (v: ComponentChildren) => render(<Fragment key={++n}>{v}</Fragment>, box);
};

/** make a box to render into (marked .vx so the hide-the-listing rule leaves it alone) */
export const vx = (tag: string, cls = "") => {
  const e = document.createElement(tag);
  e.className = `vx ${cls}`.trim();
  return e;
};
