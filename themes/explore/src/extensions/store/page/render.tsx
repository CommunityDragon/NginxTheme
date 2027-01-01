// The Extensions page (?view=extensions): the side column, the page itself and its question, and
// what fills them. A chunk of its own: a page that only runs added extensions never loads it.
import type { PageExt } from "../../../api";
import { focusOnSlash } from "../../../lib/focus-on-slash";
import { createSheetSwitch, forgetSheet } from "../../../lib/sheet-switch";
import { question } from "../state/actions";
import { followHistory } from "../state/address";
import { loadCatalogue } from "../state/catalogue";
import { Question } from "./Question";
import { StorePage } from "./StorePage";
import { StoreSide } from "./StoreSide";
import "../../../styles/tearsheet.css";
import "../../../styles/tool-views.css";
import "./page.css";

export function renderStorePage(ext: PageExt) {
  const { page, signal } = ext;
  page.render("view.side", <StoreSide ext={ext} />);
  const center = page.render("view.center", <StorePage ext={ext} />, { class: "store" });
  page.render("overlay", <Question ext={ext} sheet={questionSheet(signal)} />);
  focusOnSlash(center, signal);
  followHistory(signal);
  loadCatalogue();
}

/** open for as long as something is asked */
function questionSheet(ended: AbortSignal) {
  forgetSheet("question");
  const sheet = createSheetSwitch("question", ended);
  question.value = null;
  let wasOpen = false;
  const stops = [
    question.subscribe((asked) => asked && sheet.open()),
    sheet.isOpen.subscribe((isOpen) => {
      if (wasOpen && !isOpen) {
        question.value = null;
      }
      wasOpen = isOpen;
    }),
  ];
  ended.addEventListener("abort", () => stops.forEach((stop) => void stop()), { once: true });
  return sheet;
}
