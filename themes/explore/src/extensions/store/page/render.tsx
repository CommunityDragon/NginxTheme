// The Extensions page (?view=extensions): the side column, the page itself and its question, and
// what fills them. A chunk of its own: a page that only runs added extensions never loads it.
import type { PageExt } from "../../../api";
import { focusOnSlash } from "../../../lib/focus-on-slash";
import { followHistory } from "../state/address";
import { loadCatalogue } from "../state/catalogue";
import { Question } from "./Question";
import { StorePage } from "./StorePage";
import { StoreSide } from "./StoreSide";
import "../../../styles/tool-views.css";
import "./page.css";

export function renderStorePage(ext: PageExt) {
  const { page, signal } = ext;
  page.render("view.side", <StoreSide ext={ext} />);
  const center = page.render("view.center", <StorePage ext={ext} />, { class: "store" });
  page.render("overlay", <Question ext={ext} />);
  focusOnSlash(center, signal);
  followHistory(signal);
  loadCatalogue();
}
