// Ranked emblem view: the mock's emblem stage (PNG with the animated wings video behind it) and a
// tier ladder of mini crests. Tiers come from the emblem-<tier>.png rows of this folder's listing,
// so it works on any patch that has them; the chosen tier lives in the hash (#gold).
//
// mount() sets up, in order:
// 1. each tier's emblem URL, from the folder's listing;
// 2. the view's section, once the view's words are in;
// 3. renders the emblem view into it.
import { render } from "preact";
import { ViewFrame } from "../../components/ViewFrame";
import type { Ctx } from "../../core/ext/api";
import { t, tn } from "../../core/i18n";
import { waitForViewWords } from "../../core/view-words";
import { rootSection } from "../../lib/view-root";
import { EmblemView } from "./components/EmblemView";
import "../../styles/game-views.css";
import "./emblem.css";

/** renders the emblem view */
export default async function mount({ route }: Ctx) {
  const emblemUrls = new Map<string, string>();
  for (const link of document.querySelectorAll<HTMLAnchorElement>("#list a[href]")) {
    const match = /(?:^|\/)emblem-(\w+)\.png$/.exec(link.pathname);
    if (match) {
      emblemUrls.set(match[1].toLowerCase(), link.href);
    }
  }
  const section = rootSection("emblem");
  await waitForViewWords();
  render(
    <ViewFrame
      name="emblem"
      title={t("emblem.title")}
      subtitle={emblemUrls.size ? tn("emblem.sub", emblemUrls.size) : undefined}
    >
      <EmblemView patch={route.patch} emblemUrls={emblemUrls} />
    </ViewFrame>,
    section,
  );
}
