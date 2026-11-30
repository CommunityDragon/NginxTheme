// The views are Preact markup plus event delegation, so each owns a few .vx boxes and renders into
// them.
import { type ComponentChildren, Fragment, render } from "preact";

/** render into box as a new tree each time, as the innerHTML it replaces did: focus, a half-loaded
 *  image or a clicked button never carry over to the next render */
export const freshRenderer = (box: Element) => {
  let renderCount = 0;
  return (children: ComponentChildren) =>
    render(<Fragment key={++renderCount}>{children}</Fragment>, box);
};

/** make a box to render into (marked .vx so the hide-the-listing rule leaves it alone) */
export const viewContainer = (tag: string, extraClass = "") => {
  const box = document.createElement(tag);
  box.className = `vx ${extraClass}`.trim();
  return box;
};
