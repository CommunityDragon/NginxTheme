// What a patch added: its skins as large cards, everything else as small tiles, a card per kind.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import { smallPicture } from "../../../lib/small-picture";
import type { PatchChanges, Thing } from "../state/files";
import { nameLang, nameOf } from "../state/names";

/** NewThings's props */
export interface NewThingsProps {
  t: Translate;
  patch: PatchChanges;
  /** what the visitor filters with */
  word: string;
  /** the kinds at the top of the page, or all others */
  isFirst?: boolean;
}

/** what people look for first; it is over the numbers, the rest under them */
export const isTopKind = (kind: string) => kind === "champions" || kind === "skins";

/** how many tiles there are before "Show all" */
const FEW = 12;
/** a skin's id is its champion's times this, plus its number */
const SKINS_PER_CHAMPION = 1000;

/** a card per kind that has new things with the word in their name */
export const NewThings: FunctionComponent<NewThingsProps> = ({ t, patch, word, isFirst = false }) =>
  patch.new.map(({ kind, list }) => {
    if (isTopKind(kind) !== isFirst) {
      return null;
    }
    const needle = word.trim().toLowerCase();
    const fitting = list.filter((thing) =>
      `${thing.name.en ?? ""} ${thing.name.zh ?? ""} ${thing.champion ?? ""}`
        .toLowerCase()
        .includes(needle),
    );
    return (
      fitting.length > 0 && (
        <NewKind key={kind} t={t} patch={patch.patch} kind={kind} list={fitting} />
      )
    );
  });

if (import.meta.env.MODE === "development") {
  NewThings.displayName = "NewThings";
}

/** NewKind's props */
interface NewKindProps {
  t: Translate;
  patch: string;
  kind: string;
  list: Thing[];
}

function NewKind({ t, patch, kind, list }: NewKindProps) {
  const [isAll, setIsAll] = useState(false);
  const isLarge = kind === "skins";
  const shown = isAll || isLarge ? list : list.slice(0, FEW);
  return (
    <section class="changes-card" id={`new-${kind}`}>
      <h3>
        {t(`new_${kind}`)} <span class="num">{list.length}</span>
      </h3>
      <div class={isLarge ? "changes-skins" : "changes-tiles"}>
        {shown.map((thing) =>
          isLarge ? (
            <SkinCard key={thing.id} t={t} patch={patch} skin={thing} />
          ) : (
            <Tile key={thing.id} t={t} patch={patch} kind={kind} thing={thing} />
          ),
        )}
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
const modelUrl = (patch: string, champion: string, skin: number) =>
  `/lol/${patch}/game/data/characters/${champion.toLowerCase()}/?view=model#skin=${skin % SKINS_PER_CHAMPION}`;

/** a skin's splash art; a click shows it in 3D */
function SkinCard({ t, patch, skin }: { t: Translate; patch: string; skin: Thing }) {
  return (
    <a
      class="changes-skin"
      href={skin.champion && modelUrl(patch, skin.champion, skin.id)}
      title={t("in3d")}
    >
      <img
        src={smallPicture(`/lol/${patch}/${skin.picture}`, 320)}
        alt=""
        loading="lazy"
        decoding="async"
      />
      <span class="changes-skin__name" lang={nameLang(skin.name)}>
        {nameOf(skin.name)}
      </span>
      {skin.rarity && <span class="changes-skin__rarity">{t(`rarity_${skin.rarity}`)}</span>}
    </a>
  );
}

/** the small ones; chromas and Classic champions open in 3D, the rest opens its picture */
function Tile({ t, patch, kind, thing }: Omit<NewKindProps, "list"> & { thing: Thing }) {
  const picture = thing.picture && `/lol/${patch}/${thing.picture}`;
  const href =
    kind === "chromas" && thing.champion ? modelUrl(patch, thing.champion, thing.id) : picture;
  const count = thing.count ?? 1;
  return (
    <a class="changes-tile" href={href} title={nameOf(thing.name)}>
      {picture ? (
        <img src={smallPicture(picture, 80)} alt="" loading="lazy" decoding="async" />
      ) : (
        <span class="changes-tile__blank" />
      )}
      <span class="changes-tile__name" lang={nameLang(thing.name)}>
        {nameOf(thing.name) || t("unnamed")}
      </span>
      {count > 1 && <span class="num">{`×${count}`}</span>}
    </a>
  );
}
