// The docs' side index: the page's contents, the other pages, tools and games.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { SECTIONS } from "../state/contents";
import type { GameLink } from "../state/games";
import { HASHES } from "../state/links";
import { SideItem } from "./SideItem";

/** SideIndex's props */
export interface SideIndexProps {
  /** the extension's strings */
  t: Translate;
  /** the BIN viewer on a champion's .bin, in the current patch */
  binViewer: string;
  /** the picker's games the user has not turned off */
  games: GameLink[];
}

/** sections whose contents entry reuses the string of their side item, not their own h_<id> */
const SIDE_ITEM_STRINGS: Record<string, string> = { bins: "bins", hashed: "hashes" };

/** a section's entry in the table of contents: its heading's string */
function heading(id: string) {
  return SIDE_ITEM_STRINGS[id] ?? `h_${id}`;
}

/** the side index: this page and its table of contents, the other pages, tools and games */
export const SideIndex: FunctionComponent<SideIndexProps> = ({ t, binViewer, games }) => (
  <>
    <div class="side-list__heading">{t("start")}</div>
    {/* biome-ignore lint/a11y/useValidAnchor: the page's own entry, a link like its siblings; a click scrolls to the top */}
    <a class="side-list__item on" href="#" aria-current="page">
      <span class="side-list__text">{t("layout")}</span>
    </a>
    <nav class="doc-contents" aria-label={t("toc")}>
      {SECTIONS.map((id, i) => (
        <a href={`#${id}`} class={i ? undefined : "on"}>
          {t(heading(id))}
        </a>
      ))}
    </nav>
    <SideItem label={t("linking")} />
    <div class="side-list__heading">{t("formats")}</div>
    <SideItem label={t("hashes")} href={HASHES} external />
    <SideItem label={t("bins")} href="#bins" />
    <SideItem label={t("textures")} />
    <div class="side-list__heading">{t("tools")}</div>
    <SideItem label={t("cdn")} href="?view=cdn" />
    <SideItem label={t("binviewer")} href={binViewer} />
    {games.length ? (
      <>
        <div class="side-list__heading">{t("games")}</div>
        {games.map((game) => (
          <a class="side-list__item" href={game.href}>
            <img loading="lazy" class="gi sm" src={game.image} alt="" />
            <span class="side-list__text">{game.name}</span>
            {game.soon ? <small>{t("soon")}</small> : null}
          </a>
        ))}
      </>
    ) : null}
  </>
);

if (import.meta.env.MODE === "development") {
  SideIndex.displayName = "SideIndex";
}
