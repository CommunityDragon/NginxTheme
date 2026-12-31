// Find a picture (?view=find): somebody shows a picture or describes one, and the page shows which of our files it is
// or looks like. A service on this site under /find looks through the pictures (state/service.ts).
//
// The setup makes the page's state (state/finder.ts, signals) and renders its two parts: the games in #side
// (view.side), and the field, the picture and the answer in #center (view.center). A picture can be pasted or dropped
// anywhere on the page (state/incoming.ts). "/" goes to the field.
import { defineExtension } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/game-views.css";
import "../../styles/side-views.css";
import "../../styles/number-views.css";
import "../../styles/list-views.css";
import "./find.css";
import { FindSide } from "./components/FindSide";
import { FindView } from "./components/FindView";
import type manifest from "./manifest";
import { createFinder } from "./state/finder";
import { watchIncoming } from "./state/incoming";

export default defineExtension<typeof manifest>((ext) => {
  const { CD, page, signal, t } = ext;
  const finder = createFinder({
    folder: CD.gameRoot,
    examples: [t("example_1"), t("example_2"), t("example_3")],
    ended: signal,
  });
  const isDragged = watchIncoming({ onPicture: finder.give, ended: signal });
  addEventListener("popstate", finder.follow, { signal });

  page.render("view.side", <FindSide t={t} finder={finder} />);
  const center = page.render(
    "view.center",
    <FindView t={t} finder={finder} isDragged={isDragged} />,
    { class: "numbers list-view list-pages find" },
  );
  focusOnSlash(center, signal);
});
