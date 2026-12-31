// Someone who types "extensions" or "HUD" looks for the page of that, not for a file of that name: a line above the
// results leads there.
import type { FunctionComponent } from "preact";
import { extensionsUrl } from "../../../lib/extensions-url";
import { hasInterface } from "../../../lib/interface-url";
import type { PaletteState } from "../state/use-palette";

/** PageLinks' props */
export interface PageLinksProps {
  /** the palette's state and handlers (../../state/use-palette.ts) */
  palette: PaletteState;
  /** the patch folder that is searched: "lol/latest" */
  patch: string;
}

/** letters typed before a line shows; a word can be shorter */
const ENOUGH = 3;

/** a link to a page while the text is the start of its name, or of another word for it */
export const PageLinks: FunctionComponent<PageLinksProps> = ({ palette, patch }) => {
  const typed = palette.query.trim().toLowerCase();
  const pages = [
    {
      url: extensionsUrl(),
      title: palette.tr("tools.extensions"),
      text: palette.tr("settings.moreExtensionsDesc"),
      words: "extensions",
    },
    {
      url: hasInterface(patch) ? `/${patch}/?view=interface` : "",
      title: palette.tr("tools.interface"),
      text: palette.tr("tools.interfaceDesc"),
      words: palette.tr("palette.interfaceWords"),
    },
  ];
  const isMeant = (word: string) =>
    typed.length >= Math.min(ENOUGH, word.length) && word.startsWith(typed);

  return (
    <>
      {pages
        .filter(({ url, title, words }) =>
          [title, ...words.split(", ")].some((word) => url && isMeant(word.toLowerCase())),
        )
        .map(({ url, title, text }) => (
          <a key={url} class="search-page-link" href={url}>
            <b>{title}</b>
            <span>{text}</span>
          </a>
        ))}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  PageLinks.displayName = "PageLinks";
}
