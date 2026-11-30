// Ranked emblem view: the mock's emblem stage (PNG with the animated wings video behind it) and a
// tier ladder of mini crests. Tiers come from the emblem-<tier>.png rows of this folder's listing,
// so it works on any patch that has them; the chosen tier lives in the hash (#gold).
import { render } from "preact";
import { ViewFrame } from "../../components/view-frame";
import type { Ctx } from "../../core/ext/api";
import { t, tn } from "../../core/i18n";
import { waitForViewWords } from "../../core/view-words";
import { rootSection } from "../../lib/view-root";
import { EmblemView } from "./components/emblem-view";
import "../../styles/game-views.css";
import "./emblem.css";

export default async function mount({ route }: Ctx) {
  const have = new Map<string, string>();
  for (const a of document.querySelectorAll<HTMLAnchorElement>("#list a[href]")) {
    const m = /(?:^|\/)emblem-(\w+)\.png$/.exec(a.pathname);
    if (m) have.set(m[1].toLowerCase(), a.href);
  }
  const el = rootSection("emblem");
  await waitForViewWords();
  render(
    <ViewFrame
      name="emblem"
      title={t("emblem.title")}
      subtitle={have.size ? tn("emblem.sub", have.size) : undefined}
    >
      <EmblemView patch={route.patch} have={have} />
    </ViewFrame>,
    el,
  );
}
