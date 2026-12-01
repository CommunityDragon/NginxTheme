// Sidebar extras under the channel list: where you are (the patch, the last few ancestor folders,
// then the folders inside this one) and the folders you opened recently (cd.recent, written by
// core).
//
// mount() sets up, in order:
// 1. under a game root, points the channel links into it (back when it turns off);
// 2. renders the side panel into its place (side.panel, #sidex);
// 3. fits the page (lib/fit) to the taller sidebar.
import type { Ctx } from "../../core/ext/api";
import { fit } from "../../lib/fit";
import { SidePanel } from "./components/SidePanel";

/** the sidebar's Location and Recent lists */
export default function mount({ CD, render, signal }: Ctx) {
  if (CD.gameRoot) {
    pointChannelsInto(CD.gameRoot, signal);
  }
  render("side.panel", <SidePanel CD={CD} />);
  fit();
}

/** under a game root the channel links point into it (/val/latest/, All patches = /val/); they
 *  point back when it turns off */
function pointChannelsInto(gameRoot: string, signal: AbortSignal) {
  const links = document.querySelectorAll<HTMLAnchorElement>("#side a[data-ch],#side a[data-all]");
  for (const link of links) {
    const before = link.getAttribute("href") || "";
    const channelFolder = link.dataset.ch ? `${link.dataset.ch}/` : "";
    link.href = `/${gameRoot}/${channelFolder}`;
    signal.addEventListener("abort", () => link.setAttribute("href", before));
  }
}
