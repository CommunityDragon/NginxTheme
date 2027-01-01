// Docs (?view=docs): the "How raw is organised" article, translated, with a side index whose
// table of contents follows the section in view. Pages that are not written yet stay plain text.
//
// The setup (its strings, ext.t, are in before it runs):
// 1. the side index in #side (view.side) and the article in #center (view.center), with its copy
//    buttons;
// 2. the table of contents following the section in view.
import { defineExtension } from "../../api";
import { connectCopyButtons } from "../../lib/clipboard";
import { pageUrl } from "../../lib/page-url";
import "../../styles/tool-views.css";
import { Article } from "./components/Article";
import { SideIndex } from "./components/SideIndex";
import type manifest from "./manifest";
import { followContents } from "./state/contents";
import { pickerGames } from "./state/games";
import "./docs.css";

export default defineExtension<typeof manifest>((ext) => {
  const { CD, page, route, t } = ext;
  // the example is a file of League, also in the docs of another game
  const league = route.patch.startsWith("lol/") ? route.patch : "lol/latest";
  const binViewer = pageUrl(`/${league}/game/data/characters/ahri/?bin=ahri.bin`);

  const side = page.render(
    "view.side",
    <SideIndex t={t} binViewer={binViewer} games={pickerGames(CD.disabledExtensions)} />,
  );
  // rendered once: the table of contents marks its links in place
  const article = page.render("view.center", <Article t={t} binViewer={binViewer} />, {
    tag: "article",
    class: "doc",
  });
  connectCopyButtons(ext, article);
  followContents(side, ext.signal);
});
