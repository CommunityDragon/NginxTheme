// The champions of League or Teamfight Tactics, each with everything that patches did to it.
import type { FunctionComponent } from "preact";
import { ArtTile, type TileShape, tileHeight } from "../../../components/ArtTile";
import { type Shelf, Shelves } from "../../../components/Shelves";
import type { Translate } from "../../../lib/dict";
import type { Champion } from "../state/champions";
import type { Changes } from "../state/changes";

/** ChampionList's props */
export interface ChampionListProps {
  t: Translate;
  changes: Changes;
}

/** three beside each other on a phone */
const TILE: TileShape = { width: 108, ratio: 1, look: "art-tile is-square", isNameOnly: true };
/** more than a page has room for */
const BLANKS = 60;

interface Listed {
  kind: string;
  thing: Omit<Champion, "id"> & { id: string };
}

/** today's champions first, then those of each older set */
export const ChampionList: FunctionComponent<ChampionListProps> = ({ t, changes }) => {
  const { lang } = changes.champions.value;
  return (
    <Shelves<Listed>
      state={{ ...changes, linkTo: ({ key }) => changes.linkToHistory({ champion: key }) }}
      shelves={shelvesOf(changes.championsFound.value)}
      blanks={() => [{ id: "", kind: "", things: Array.from({ length: BLANKS }, () => undefined) }]}
      layoutOf={() => ({
        look: TILE.look,
        columnWidth: TILE.width,
        rowHeight: (width) => tileHeight(TILE, width),
        inside: (listed) => (
          <ArtTile
            thing={
              listed && {
                name: listed.thing.name,
                lang,
                source: listed.thing.tile,
                look: listed.thing.tileLook,
              }
            }
          />
        ),
      })}
      nameOf={({ id }) => (id ? t("set", { n: id }) : t("champions"))}
      none={t("noMatch")}
      clear={t("showAll", { n: changes.champions.value.list.length })}
    />
  );
};

if (import.meta.env.MODE === "development") {
  ChampionList.displayName = "ChampionList";
}

/** a shelf for each set of Teamfight Tactics; "" is today's, and all of League */
function shelvesOf(champions: Champion[]): Shelf<Listed>[] {
  const sets = new Map<string, Listed[]>();
  for (const champion of champions) {
    const set = String(champion.oldSet ?? "");
    const listed = { kind: "", thing: { ...champion, id: champion.key } };
    sets.set(set, [...(sets.get(set) ?? []), listed]);
  }
  return [...sets].map(([id, things]) => ({ id, kind: "", things }));
}
