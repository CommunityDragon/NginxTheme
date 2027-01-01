// The way from a sheet to another page.
import type { TargetedMouseEvent } from "preact";

/** a link takes the place of the sheet in the history: Back then leads to the page under it, and not to the sheet */
export function leaveFor(event: TargetedMouseEvent<HTMLElement>) {
  const link = (event.target as Element).closest("a");
  const isPlain = event.button === 0 && !(event.ctrlKey || event.metaKey || event.shiftKey);
  if (link && isPlain) {
    event.preventDefault();
    window.location.replace(link.href);
  }
}
