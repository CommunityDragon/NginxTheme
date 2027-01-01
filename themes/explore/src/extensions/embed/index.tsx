// The sheet with the line of HTML that shows the page's 3D view on somebody else's page. What such a page looks like
// is src/embed; what its address says is lib/embed-address.
import { signal } from "@preact/signals";
import { defineExtension } from "../../api";
import { EmbedSheet } from "./components/EmbedSheet";
import type manifest from "./manifest";
import { createEmbedSheet } from "./state/open";
import "../../styles/tearsheet.css";
import "../../styles/toggle-switch.css";
import "./embed-sheet.css";

/** the sheet, opened by the Embed buttons */
export default defineExtension<typeof manifest>((ext) => {
  /** what the thing on the page is called */
  const shown = signal("");
  const sheet = createEmbedSheet(ext.signal);
  ext.page.render("overlay", <EmbedSheet t={ext.t} shown={shown} sheet={sheet} />);
  return {
    triggers: {
      "embed.button": (button) => {
        shown.value = button.getAttribute("data-embed") ?? "";
        sheet.open();
      },
    },
  };
});
