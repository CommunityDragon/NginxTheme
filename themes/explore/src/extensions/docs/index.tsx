// Docs (?view=docs): the "How raw is organised" article, translated, with a side index whose
// table of contents follows the section in view. Pages that are not written yet stay plain text.
import { render } from "preact";
import { patchRoot } from "../../core/route";
import { connectCopyButtons } from "../../lib/clipboard";
import { type Dict, loadStrings, type Translate } from "../../lib/dict";
import { viewContainer } from "../../lib/render";
import "../../styles/tool-views.css";
import type { Ctx } from "../../core/ext/api";
import { Article } from "./components/article";
import { SideIndex } from "./components/side-index";
import en from "./i18n/en.json";
import { followContents } from "./state/contents";
import { pickerGames } from "./state/games";
import "./docs.css";

const lazy = import.meta.glob<Dict>(["./i18n/*.json", "!./i18n/en.json"], {
  import: "default",
});

let mounted = false;
export default async function mount(ctx: Ctx) {
  if (mounted) return;
  mounted = true;
  const { CD } = ctx;
  const t: Translate = await loadStrings(en, lazy);
  const d = document;
  const binViewer = `${patchRoot(CD)}game/data/characters/ahri/?bin=ahri.bin`;

  const side = viewContainer("div");
  render(
    <SideIndex t={t} binViewer={binViewer} games={pickerGames(CD.disabledExtensions)} />,
    side,
  );
  // rendered once: the table of contents marks its links in place
  const art = viewContainer("article", "doc");
  render(<Article t={t} binViewer={binViewer} />, art);
  d.getElementById("side")?.append(side);
  d.getElementById("center")?.append(art);
  connectCopyButtons(ctx, art);
  followContents(side);
}
