// Sidebar extras under the channel list: where you are (the patch, the last few ancestor folders,
// then the folders inside this one) and the folders you opened recently (cd.recent, written by core).
import { render } from "preact";
import type { Ctx } from "../../core/ext/api";
import { fit } from "../../lib/fit";
import { SidePanel } from "./components/side-panel";

export default function mount({ CD }: Ctx) {
  // under a game root the channel links point into it (/val/latest/, All patches = /val/)
  if (CD.gameRoot)
    for (const a of document.querySelectorAll<HTMLAnchorElement>(
      "#side a[data-ch],#side a[data-all]",
    ))
      a.href = `/${CD.gameRoot}/${a.dataset.ch ? `${a.dataset.ch}/` : ""}`;
  const el = document.getElementById("sidex");
  if (el) render(<SidePanel CD={CD} />, el);
  fit();
}
