// Docs (?view=docs): the "How raw is organised" article, translated, with a side index whose
// table of contents follows the section in view. Pages that are not written yet stay plain text.
//
// mount() sets up, in order:
// 1. the view's words;
// 2. the side index in #side (view.side) and the article in #center (view.center), with its copy
//    buttons;
// 3. the table of contents following the section in view.
import { patchRoot } from "../../core/route";
import { connectCopyButtons } from "../../lib/clipboard";
import { type Dict, loadStrings, type Translate } from "../../lib/dict";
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

/** renders the docs article and its side index */
export default async function mount(ctx: Ctx) {
  const { CD, render } = ctx;
  const t: Translate = await loadStrings(en, lazyDictionaries);
  const binViewer = `${patchRoot(CD)}game/data/characters/ahri/?bin=ahri.bin`;

  const side = render(
    "view.side",
    <SideIndex t={t} binViewer={binViewer} games={pickerGames(CD.disabledExtensions)} />,
  );
  // rendered once: the table of contents marks its links in place
  const article = render("view.center", <Article t={t} binViewer={binViewer} />, {
    tag: "article",
    class: "doc",
  });
  connectCopyButtons(ctx, article);
  followContents(side, ctx.signal);
}
