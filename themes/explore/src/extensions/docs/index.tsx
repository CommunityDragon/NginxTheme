// Docs (?view=docs): the "How raw is organised" article, translated, with a side index whose
// table of contents follows the section in view. Pages that are not written yet stay plain text.
//
// mount() sets up, in order (once a page):
// 1. the view's words;
// 2. the side index in #side and the article in #center, with its copy buttons;
// 3. the table of contents following the section in view.
import { render } from "preact";
import { patchRoot } from "../../core/route";
import { connectCopyButtons } from "../../lib/clipboard";
import { type Dict, loadStrings, type Translate } from "../../lib/dict";
import { viewContainer } from "../../lib/render";
import "../../styles/tool-views.css";
import type { Ctx } from "../../core/ext/api";
import { Article } from "./components/Article";
import { SideIndex } from "./components/SideIndex";
import en from "./i18n/en.json";
import { followContents } from "./state/contents";
import { pickerGames } from "./state/games";
import "./docs.css";

const lazyDictionaries = import.meta.glob<Dict>(["./i18n/*.json", "!./i18n/en.json"], {
  import: "default",
});

/** set by the first mount: the docs render once a page */
let mounted = false;

/** renders the docs article and its side index */
export default async function mount(ctx: Ctx) {
  if (mounted) {
    return;
  }

  mounted = true;
  const { CD } = ctx;
  const t: Translate = await loadStrings(en, lazyDictionaries);
  const binViewer = `${patchRoot(CD)}game/data/characters/ahri/?bin=ahri.bin`;

  const side = viewContainer("div");
  render(
    <SideIndex t={t} binViewer={binViewer} games={pickerGames(CD.disabledExtensions)} />,
    side,
  );
  // rendered once: the table of contents marks its links in place
  const article = viewContainer("article", "doc");
  render(<Article t={t} binViewer={binViewer} />, article);
  document.getElementById("side")?.append(side);
  document.getElementById("center")?.append(article);
  connectCopyButtons(ctx, article);
  followContents(side);
}
