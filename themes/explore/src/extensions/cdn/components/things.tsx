// How a thing looks in the lists and at the head of its page: its picture and its name.
import { ArtTile, type TileShape, tileHeight } from "../../../components/ArtTile";
import { NAME_ROW_HEIGHT, NAME_ROW_WIDTH, NameRow } from "../../../components/NameRow";
import type { ShelfLayout } from "../../../components/ShelfRows";
import { langAttributeOf } from "../../../lib/localized";
import { fold } from "../../../lib/name-fit";
import { pictureOf } from "../../../lib/version-pictures";
import type { KindFacts } from "../state/games/facts";
import { urlOf } from "../state/link-text";
import type { Listed, ShortLinksState } from "../state/short-links";
import type { Thing } from "../state/things";

/** three beside each other on a phone */
const SMALL: TileShape = { width: 108, ratio: 1, look: "art-tile is-square" };
const WIDE: TileShape = { width: 158, ratio: 2 / 3, look: "art-tile" };

/** the picture that a link of this kind leads to, for a kind whose pictures are in no file of the site */
function ownPicture(state: ShortLinksState, kind: string, { id }: Thing) {
  const { links, host, channel, facts } = state;
  if (facts.kinds[kind]?.files) {
    return undefined;
  }
  const link = links.value.find(
    (one) => one.kind === kind && one.type === "picture" && one.rest === "",
  );
  return (
    link &&
    urlOf({ host, prefix: facts.prefix, version: channel }, link, {
      [link.parts[0].name]: id,
    })
  );
}

/** the address of a small picture of a thing, undefined when it has none */
export const iconOf = (state: ShortLinksState, { kind, thing }: Listed, side: 80 | 320 = 320) =>
  pictureOf(state.version, thing.icon, side) ?? ownPicture(state, kind, thing);

/** Riot's language of the names, when it is not the page's */
export const langOf = (state: ShortLinksState) => langAttributeOf(state.locale.value);

const factsOf = ({ facts }: ShortLinksState, kind: string): KindFacts | undefined =>
  facts.kinds[kind];

/** the classes of a picture in a list */
export const lookOf = (state: ShortLinksState, kind: string) =>
  factsOf(state, kind)?.look === "is-sign" ? "is-sign" : "is-whole";

/** what a list has no picture of: titles and queues; their links are data alone */
function hasPictures(state: ShortLinksState, kind: string) {
  const things = state.lists.value.get(kind);
  const [first] = things ?? [];
  return (
    first === undefined ||
    things?.some(({ icon }) => icon !== "") ||
    ownPicture(state, kind, first) !== undefined
  );
}

/** the id of a thing, when it says more than the name: "830" */
const idBeside = ({ id, name }: Thing) => (fold(id).text === fold(name).text ? "" : id);

/** how the things of a kind stand in their rows */
export function layoutOf(state: ShortLinksState, kind: string): ShelfLayout<Listed> {
  const lang = langOf(state);

  if (!hasPictures(state, kind)) {
    return {
      look: "name-row",
      columnWidth: NAME_ROW_WIDTH,
      rowHeight: () => NAME_ROW_HEIGHT,
      inside: (listed) => (
        <NameRow
          thing={
            listed && {
              name: listed.thing.name,
              lang,
              about: listed.thing.about || idBeside(listed.thing),
            }
          }
        />
      ),
    };
  }

  const facts = factsOf(state, kind);
  const shape = facts?.look || !facts ? SMALL : WIDE;
  const look = lookOf(state, kind);

  return {
    look: shape.look,
    columnWidth: shape.width,
    rowHeight: (width) => tileHeight(shape, width),
    inside: (listed) => (
      <ArtTile
        thing={
          listed && {
            name: listed.thing.name,
            lang,
            source: iconOf(state, listed),
            look,
            about: <span>{listed.thing.about}</span>,
          }
        }
      />
    ),
  };
}
