// Sidebar extras under the channel list: where you are (the patch, the last few ancestor folders,
// then the folders inside this one) and the folders you opened recently (cd.recent, written by
// core).
//
// mount() sets up, in order:
// 1. under a game root, points the channel links into it;
// 2. renders the side panel into #sidex;
// 3. fits the page (lib/fit) to the taller sidebar.
import { render } from "preact";
import type { Ctx } from "../../core/ext/api";
import { fit } from "../../lib/fit";
import { SidePanel } from "./components/SidePanel";

/** the sidebar's Location and Recent lists */
export default function mount({ CD }: Ctx) {
  if (CD.gameRoot) {
    pointChannelsInto(CD.gameRoot);
  }

  const panelHost = document.getElementById("sidex");
  if (panelHost) {
    render(<SidePanel CD={CD} />, panelHost);
  }

  fit();
}

/** under a game root the channel links point into it (/val/latest/, All patches = /val/) */
function pointChannelsInto(gameRoot: string) {
  const links = document.querySelectorAll<HTMLAnchorElement>("#side a[data-ch],#side a[data-all]");
  for (const link of links) {
    const channelFolder = link.dataset.ch ? `${link.dataset.ch}/` : "";
    link.href = `/${gameRoot}/${channelFolder}`;
  }
}
