// What a patch added: its skins as large cards, everything else as small tiles, a card per kind.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import type { Thing } from "../../../lib/changes/files";
import { modeName, nameLang, nameOf } from "../../../lib/changes/names";
import { signClass } from "../../../lib/changes/signs";
import type { Translate } from "../../../lib/dict";
import { nameList } from "../../../lib/name-list";
import { skinPageOf } from "../../../lib/skins";
import { smallPicture } from "../../../lib/small-picture";
import { costColor } from "../../../lib/tft-costs";
import { wordFor } from "../../../lib/words";
import type { PatchChanges } from "../state/files";
import { isThingFitting } from "../state/fitting";
import { isOtherGame, isTopKind, pageOf, titleOf } from "../state/other-games";
import { CutoutCard, ThingTile } from "./ThingTile";

/** NewThings's props */
export interface NewThingsProps {
  t: Translate;
  game: string;
  /** the folder of the patch: "lol/16.24", also for Teamfight Tactics up to 16.16 */
  folder: string;
  patch: PatchChanges;
  /** what the visitor filters with */
  word: string;
  /** the kinds at the top of the page, or all others */
  isFirst?: boolean;
}

/** how many tiles there are before "Show all" */
const FEW = 12;
/** a skin's id is its champion's times this, plus its number */
const SKINS_PER_CHAMPION = 1000;

/** a card per kind that has new things with the word in their name */
export const NewThings: FunctionComponent<NewThingsProps> = (props) => {
  const { t, game, folder, patch, word, isFirst = false } = props;
  return patch.new.map(({ kind, list }) => {
    if (isTopKind(game, kind) !== isFirst) {
      return null;
    }
    const fitting = list.filter((thing) => isThingFitting(thing, word));
    const props = { t, game, folder, kind, list: fitting };
    return fitting.length > 0 && <NewKind key={kind} {...props} />;
  });
};

if (import.meta.env.MODE === "development") {
  NewThings.displayName = "NewThings";
}

/** NewKind's props */
interface NewKindProps {
  t: Translate;
  game: string;
  folder: string;
  kind: string;
  list: Thing[];
}

function NewKind({ t, game, folder, kind, list }: NewKindProps) {
  const [isAll, setIsAll] = useState(false);
  const isLarge = kind === "skins";
  const hasPicture = list.some(({ picture }) => picture);
  const shown = isAll || isLarge ? list : list.slice(0, FEW);
  return (
    <section class="changes-card" id={`new-${kind}`}>
      <h3>
        {titleOf(t, "new", game, kind)} <span class="num">{list.length}</span>
      </h3>
      <div class={isLarge ? "changes-skins" : "changes-tiles"}>
        {shown.map((thing) => {
          const key = thing.key || thing.id;
          if (isOtherGame(game)) {
            const props = { t, folder, kind, thing };
            return isLarge ? (
              <CutoutCard key={key} {...props} />
            ) : (
              <ThingTile key={key} {...props} hasPicture={hasPicture} />
            );
          }

          return isLarge ? (
            <SkinCard key={key} t={t} folder={folder} skin={thing} />
          ) : (
            <Tile key={key} t={t} game={game} folder={folder} kind={kind} thing={thing} />
          );
        })}
      </div>
      {shown.length < list.length && (
        <button type="button" class="btn changes-card__more" onClick={() => setIsAll(true)}>
          {t("showAll", { n: list.length })}
        </button>
      )}
    </section>
  );
}

/** the 3D page of a skin */
const modelUrl = (folder: string, champion: string, skin: number) =>
  `/${folder}/game/data/characters/${champion.toLowerCase()}/?view=model#skin=${skin % SKINS_PER_CHAMPION}`;

/** the page of a skin or a chroma, or else it in 3D */
const skinUrl = (folder: string, { id, champion }: Thing) =>
  skinPageOf(folder, id) ?? (champion && modelUrl(folder, champion, id));

/** a skin's splash art; a click opens its page */
function SkinCard({ t, folder, skin }: { t: Translate; folder: string; skin: Thing }) {
  return (
    <a class="changes-skin" href={skinUrl(folder, skin)}>
      <img
        src={smallPicture(`/${folder}/${skin.picture}`, 320)}
        alt=""
        loading="lazy"
        decoding="async"
      />
      <span class="changes-skin__name" lang={nameLang(skin.name)}>
        {nameOf(skin.name)}
      </span>
      {skin.rarity && <span class="changes-skin__rarity">{wordFor(t, "rarity", skin.rarity)}</span>}
    </a>
  );
}

/** the small ones: each opens its page, and what has none its picture */
function Tile({ t, game, folder, kind, thing }: Omit<NewKindProps, "list"> & { thing: Thing }) {
  const picture = thing.picture && `/${folder}/${thing.picture}`;
  const href =
    kind === "chromas"
      ? skinUrl(folder, thing)
      : (pageOf(folder, kind, thing.key || (game === "lol" ? String(thing.id) : ""), game) ??
        picture);
  const count = thing.count ?? 1;
  const frame = costColor(thing.cost ?? 0);
  const modes = nameList((thing.modes ?? []).map((mode) => modeName(mode, t)));

  return (
    <a class="changes-tile" href={href} title={nameOf(thing.name)}>
      {picture ? (
        <img
          src={smallPicture(picture, 80)}
          alt=""
          loading="lazy"
          decoding="async"
          class={frame ? "changes-tile__picture--cost" : signClass(thing.picture)}
          style={frame && { "--cc": frame }}
        />
      ) : (
        <span class="changes-tile__blank" />
      )}
      <span class="changes-tile__names">
        <span class="changes-tile__name" lang={nameLang(thing.name)}>
          {nameOf(thing.name) || t("unnamed")}
        </span>
        {modes && <span class="changes-tile__about">{modes}</span>}
      </span>
      {count > 1 && <span class="num">{`×${count}`}</span>}
    </a>
  );
}
