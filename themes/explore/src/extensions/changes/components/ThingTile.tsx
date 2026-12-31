// Something new or gone of VALORANT, 2XKO or Runeterra: a skin as a large card, the rest as small tiles
// with whose it is. A click opens its page, or its picture when it has none.
import type { FunctionComponent } from "preact";
import type { Thing } from "../../../lib/changes/files";
import { nameLang, nameOf } from "../../../lib/changes/names";
import { signClass } from "../../../lib/changes/signs";
import type { Translate } from "../../../lib/dict";
import { smallPicture } from "../../../lib/small-picture";
import { wordFor } from "../../../lib/words";
import { pageOf, pictureOf } from "../state/other-games";

/** ThingTile's props */
export interface ThingTileProps {
  t: Translate;
  /** the folder of its version: "val/13.11.00.6022148" */
  folder: string;
  kind: string;
  thing: Thing;
  /** under its name, in place of whose it is */
  hint?: string;
  /** a list of titles has no pictures, and needs no room for them */
  hasPicture?: boolean;
}

/** picture, name, whose it is, and how many there are */
export const ThingTile: FunctionComponent<ThingTileProps> = (props) => {
  const { t, folder, kind, thing, hint, hasPicture = true } = props;
  const picture = pictureOf(folder, thing);
  const count = thing.count ?? 1;
  const about = hint ?? nameOf(thing.about);

  return (
    <a
      class="changes-tile"
      href={pageOf(folder, kind, thing.key) ?? (picture || undefined)}
      title={nameOf(thing.name)}
    >
      {picture && (
        <img
          class={signClass(thing.picture)}
          src={smallPicture(picture, 80)}
          alt=""
          loading="lazy"
          decoding="async"
        />
      )}
      {!picture && hasPicture && <span class="changes-tile__blank" />}
      <span class="changes-tile__names">
        <span class="changes-tile__name" lang={nameLang(thing.name)}>
          {nameOf(thing.name) || t("unnamed")}
        </span>
        {about && (
          <span class="changes-tile__about" lang={hint ? undefined : nameLang(thing.about)}>
            {about}
          </span>
        )}
      </span>
      {count > 1 && <span class="num">{`×${count}`}</span>}
    </a>
  );
};

if (import.meta.env.MODE === "development") {
  ThingTile.displayName = "ThingTile";
}

/** a skin, whose picture is cut out: a weapon, or the fighter who wears it */
export const CutoutCard: FunctionComponent<Omit<ThingTileProps, "hint" | "hasPicture">> = (
  props,
) => {
  const { t, folder, kind, thing } = props;
  const picture = pictureOf(folder, thing);
  return (
    <a
      class="changes-skin changes-skin--cutout"
      href={pageOf(folder, kind, thing.key) ?? (picture || undefined)}
    >
      {picture && <img src={smallPicture(picture, 320)} alt="" loading="lazy" decoding="async" />}
      <span class="changes-skin__name" lang={nameLang(thing.name)}>
        {nameOf(thing.name) || t("unnamed")}
      </span>
      {thing.rarity && (
        <span class="changes-skin__rarity">{wordFor(t, "rarity", thing.rarity)}</span>
      )}
    </a>
  );
};

if (import.meta.env.MODE === "development") {
  CutoutCard.displayName = "CutoutCard";
}
