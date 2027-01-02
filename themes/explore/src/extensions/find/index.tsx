// Find a picture (#/find): somebody shows a picture or describes one, and the page shows which of our files it is or
// looks like. A service on this site under /find looks through the pictures (state/service.ts).
//
// The page makes its state (state/finder.ts, signals) and renders it: the games as tabs, the field, the picture and the
// answer. A picture can be pasted or dropped anywhere on it (state/incoming.ts). "/" goes to the field.
// Apart from its page it waits for a picture from the site's search (FIND_PICTURE), and opens its page with that.
import { defineExtension, definePage, FIND_PICTURE } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/game-views.css";
import "../../styles/side-views.css";
import "../../styles/number-views.css";
import "../../styles/list-views.css";
import "./find.css";
import { findUrl } from "../../lib/find-url";
import { toTop } from "../../lib/view-pages";
import { FindView } from "./components/FindView";
import type manifest from "./manifest";
import { createFinder, type Finder } from "./state/finder";
import { watchIncoming } from "./state/incoming";

/** the page that is open */
let finder: Finder | undefined;
/** a picture that the page opens with: it is in no address */
let waiting: File | undefined;

export default defineExtension<typeof manifest>(({ navigate, provide, route }) => {
  provide(FIND_PICTURE, (picture) => {
    if (finder) {
      finder.give(picture);
    } else {
      waiting = picture;
      navigate(findUrl(route.patch || route.home));
    }
  });
});

export const page = definePage<typeof manifest>(({ page, route, signal, t }) => {
  const own = createFinder({
    folder: route.folder.split("/")[1],
    examples: [t("example_1"), t("example_2"), t("example_3")],
    toStart: toTop,
    ended: signal,
  });
  finder = own;
  signal.addEventListener("abort", () => {
    finder = undefined;
  });

  own.show();
  if (waiting) {
    own.give(waiting, true);
    waiting = undefined;
  }
  const isDragged = watchIncoming({ onPicture: own.give, ended: signal });
  addEventListener("popstate", own.follow, { signal });
  const box = page.render("view", <FindView t={t} finder={own} isDragged={isDragged} />, {
    class: "numbers list-view list-pages find",
  });
  focusOnSlash(box, signal);
});
