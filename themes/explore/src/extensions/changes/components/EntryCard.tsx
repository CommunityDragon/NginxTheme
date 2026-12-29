// One champion or item with everything that changed on it, ability by ability.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { smallPicture } from "../../../lib/small-picture";
import type { Part } from "../state/files";
import { modeName, nameLang, nameOf } from "../state/names";
import { isOtherGame, signClass } from "../state/other-games";
import { ChangeRow } from "./ChangeRow";

/** EntryCard's props */
export interface EntryCardProps {
  t: Translate;
  /** the folder its pictures are in: "lol/16.24" */
  folder: string;
  /** none for a group's only card, which would say the same as the group */
  name?: string;
  picture?: string;
  /** the mode it is a copy for */
  mode?: string;
  /** the address of its history */
  history?: string;
  parts: Part[];
}

/** a picture and a name over the parts */
export const EntryCard: FunctionComponent<EntryCardProps> = (props) => {
  const { t, folder, name, picture, mode, history, parts } = props;
  return (
    <article class="changes-card changes-entry">
      {name && (
        <header class="changes-entry__header">
          {picture && (
            <img
              class={signClass(picture)}
              src={smallPicture(`/${folder}/${picture}`, 80)}
              alt=""
              loading="lazy"
            />
          )}
          <h4>{name}</h4>
          {mode && <span class="change__mode">{modeName(mode, t)}</span>}
          {history && (
            <a class="text-link" href={history}>
              {t("allPatches")}
            </a>
          )}
        </header>
      )}
      <PartList t={t} folder={folder} parts={parts} />
    </article>
  );
};

if (import.meta.env.MODE === "development") {
  EntryCard.displayName = "EntryCard";
}

/** the abilities with what changed on each */
export function PartList({ t, folder, parts }: Pick<EntryCardProps, "t" | "folder" | "parts">) {
  return parts.map((part, index) => (
    <div key={`${part.slot}${index}`} class="changes-part">
      <PartName t={t} folder={folder} part={part} />
      <dl class="changes-part__rows">
        {part.changes.map((change) => (
          <ChangeRow
            key={`${change.what}${change.mode}${change.by}`}
            t={t}
            change={change}
            hasVersions={isOtherGame(folder.split("/")[0])}
          />
        ))}
      </dl>
    </div>
  ));
}

const SLOTS = /^[PQWERCX]$/;

/** "Star 4" of "star 4", which Runeterra's champions have, and the augments of 2XKO */
function placeOf(slot: string, t: Translate) {
  const [kind, number] = slot.split(" ");
  switch (kind) {
    case "star":
      return t("starN", { n: number });
    case "level":
      return t("levelN", { n: number });
    case "augment":
      return t("augment");
    default:
      return "";
  }
}

/** "Q Orb of Deception", "Base stats"; nothing over an item's only part */
function PartName({ t, folder, part }: { t: Translate; folder: string; part: Part }) {
  const { slot = "", name, picture, fate } = part;
  const place = placeOf(slot, t);
  const title = nameOf(name) || (slot === "base" || slot === "attack" ? t(`slot_${slot}`) : "");
  if (!title && !slot) {
    return null;
  }

  return (
    <div class="changes-part__name">
      {picture && (
        <img
          class={signClass(picture)}
          src={smallPicture(`/${folder}/${picture}`, 80)}
          alt=""
          loading="lazy"
        />
      )}
      {SLOTS.test(slot) && <kbd>{slot}</kbd>}
      <span lang={nameLang(name)}>{title}</span>
      {place && <span class="changes-part__tag">{place}</span>}
      {fate && <span class="changes-part__tag">{t(`part_${fate}`)}</span>}
    </div>
  );
}
