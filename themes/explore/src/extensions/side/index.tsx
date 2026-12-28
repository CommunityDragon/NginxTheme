// Sidebar extras under the channel list: where you are (the patch, the last few ancestor folders,
// then the folders inside this one) and the folders you opened recently (cd.recent, written by
// core).
//
// The setup, in order:
// 1. under a game root, points the channel links into it (back when it turns off);
// 2. renders the side panel into its place (side.panel, #sidex);
// 3. fits the page (lib/fit) to the taller sidebar.
import { defineExtension } from "../../api";
import { fit } from "../../lib/fit";
import { pageUrl } from "../../lib/page-url";
import { SidePanel } from "./components/SidePanel";
import type manifest from "./manifest";

export default defineExtension<typeof manifest>(({ CD, page, signal }) => {
  if (CD.gameRoot) {
    pointChannelsInto(CD.gameRoot, signal);
  }
  page.render("side.panel", <SidePanel CD={CD} />);
  fit();
});

/** under a game root the channel links point into it (/val/latest/, All patches = /val/); they
 *  point back when it turns off */
function pointChannelsInto(gameRoot: string, signal: AbortSignal) {
  const links = document.querySelectorAll<HTMLAnchorElement>("#side a[data-ch],#side a[data-all]");
  for (const link of links) {
    const before = link.getAttribute("href") || "";
    const channelFolder = link.dataset.ch ? `${link.dataset.ch}/` : "";
    link.href = pageUrl(`/${gameRoot}/${channelFolder}`);
    signal.addEventListener("abort", () => link.setAttribute("href", before));
  }
}
