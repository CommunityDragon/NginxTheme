// Ranked emblem view: the mock's emblem stage (PNG with the animated wings video behind it) and a
// tier ladder of mini crests. Tiers come from the emblem-<tier>.png rows of this folder's listing,
// so it works on any patch that has them; the chosen tier lives in the hash (#gold).
// The setup reads each tier's emblem URL from the folder's listing, then renders the emblem view
// into the view's section (the build waits for the view's words first).
import { defineExtension, t, tn } from "../../api";
import { ViewFrame } from "../../components/ViewFrame";
import { EmblemView } from "./components/EmblemView";
import type manifest from "./manifest";
import "../../styles/game-views.css";
import "./emblem.css";

export default defineExtension<typeof manifest>(({ route, page }) => {
  const emblemUrls = new Map<string, string>();
  for (const link of document.querySelectorAll<HTMLAnchorElement>("#list a[href]")) {
    const match = /(?:^|\/)emblem-(\w+)\.png$/.exec(link.pathname);
    if (match) {
      emblemUrls.set(match[1].toLowerCase(), link.href);
    }
  }
  page.render(
    "view.root",
    <ViewFrame
      name="emblem"
      title={t("emblem.title")}
      subtitle={emblemUrls.size ? tn("emblem.sub", emblemUrls.size) : undefined}
    >
      <EmblemView patch={route.patch} emblemUrls={emblemUrls} />
    </ViewFrame>,
    { class: "view-root--emblem" },
  );
});
