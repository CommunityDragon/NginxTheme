// Find a picture (?view=find): somebody shows a picture or describes one, and the page shows which of our files it is
// or looks like. A service on this site under /find looks through the pictures (state/service.ts).
//
// The setup makes the page's state (state/finder.ts, signals) and renders its two parts: the games in #side
// (view.side), and the field, the picture and the answer in #center (view.center). A picture can be pasted or dropped
// anywhere on the page (state/incoming.ts). "/" goes to the field.
// On every other page it waits for a picture from the site's search (FIND_PICTURE), and is then over that page
// (state/over-page.ts).
import { defineExtension, FIND_PICTURE, t as siteText } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/game-views.css";
import "../../styles/side-views.css";
import "../../styles/number-views.css";
import "../../styles/list-views.css";
import "./find.css";
import { toTop } from "../../lib/view-pages";
import { FindSide } from "./components/FindSide";
import { FindView } from "./components/FindView";
import { OverPage } from "./components/OverPage";
import type manifest from "./manifest";
import { createFinder } from "./state/finder";
import { watchIncoming } from "./state/incoming";
import { createOverPage } from "./state/over-page";

export default defineExtension<typeof manifest>((ext) => {
  const { CD, page, provide, route, signal, t } = ext;
  const isOwnPage = route.view === "find";
  const finder = createFinder({
    folder: CD.gameRoot,
    examples: [t("example_1"), t("example_2"), t("example_3")],
    toStart: isOwnPage ? toTop : () => window.scrollTo({ top: 0, behavior: "instant" }),
    ended: signal,
  });

  if (!isOwnPage) {
    const box = page.mount("page", { class: "find-page" });
    const over = createOverPage({
      box,
      title: `${siteText("tools.find")} - CommunityDragon`,
      finder,
      ended: signal,
    });
    const isDragged = watchIncoming({
      isOpen: over.isOpen,
      onPicture: finder.give,
      ended: signal,
    });
    page.render(box, <OverPage t={t} finder={finder} isDragged={isDragged} />);
    provide(FIND_PICTURE, (picture) => (over.isOpen() ? finder.give(picture) : over.open(picture)));
    return;
  }

  // from now on this load has the entry
  history.replaceState({ ...history.state, pageOver: undefined }, "");
  finder.show();
  const isDragged = watchIncoming({
    isOpen: () => true,
    onPicture: finder.give,
    ended: signal,
  });
  addEventListener(
    "popstate",
    (event) => {
      const isHere = new URLSearchParams(location.search).get("view") === "find";
      if (isHere) {
        finder.follow(event);
      } else {
        // the page that this one was over: it went with the load
        location.reload();
      }
    },
    { signal },
  );
  page.render("view.side", <FindSide t={t} finder={finder} />);
  const center = page.render(
    "view.center",
    <FindView t={t} finder={finder} isDragged={isDragged} />,
    { class: "numbers list-view list-pages find" },
  );
  focusOnSlash(center, signal);
  provide(FIND_PICTURE, finder.give);
});
