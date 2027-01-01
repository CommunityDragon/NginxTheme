// Beside what is live on a game's home page: what the patch changed, and the versions before it
import type { FunctionComponent } from "preact";
import { t } from "../../../api";
import { LibraryCard } from "../../../components/LibraryGroups";
import { shelvesOf } from "../../../lib/library";
import { bars } from "../state/placeholders";
import { before, type Releases } from "../state/releases";
import { PlaceholderBar } from "./PlaceholderBar";

/** PatchesCard's props */
export interface PatchesCardProps {
  game: string;
  /** missing until they are read */
  releases?: Releases;
  /** opens the sheet with all versions */
  onAll: () => void;
}

/** how many earlier versions it names */
const SHOWN = 2;

/** as high with and without the versions' names */
export const PatchesCard: FunctionComponent<PatchesCardProps> = ({ game, releases, onAll }) => {
  const changes = shelvesOf(`${game}/latest`).find(({ group }) => group === "patches");
  return (
    <LibraryCard group="patches">
      {changes?.links.map(({ key, href }) => (
        <a key={href} href={href}>
          {t(key)}
        </a>
      ))}
      <button type="button" onClick={onAll}>
        {t("library.versions")}
      </button>
      {releases
        ? before(releases, SHOWN).map((folder) => (
            <a class="num fades-in" key={folder} href={`/${game}/${folder}/`}>
              {folder}
            </a>
          ))
        : bars(SHOWN, (i) => (
            <span key={i}>
              <PlaceholderBar />
            </span>
          ))}
    </LibraryCard>
  );
};

if (import.meta.env.MODE === "development") {
  PatchesCard.displayName = "PatchesCard";
}
