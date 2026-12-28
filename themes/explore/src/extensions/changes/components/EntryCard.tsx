// One champion or item with everything that changed on it, ability by ability.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { smallPicture } from "../../../lib/small-picture";
import { addressOf } from "../state/address";
import type { Part } from "../state/files";
import { modeName, nameLang, nameOf } from "../state/names";
import { ChangeRow } from "./ChangeRow";

/** EntryCard's props */
export interface EntryCardProps {
  t: Translate;
  /** the folder its pictures are in: "16.24" */
  patch: string;
  name: string;
  picture?: string;
  /** the mode it is a copy for */
  mode?: string;
  /** its name in the files, for the link to its history */
  champion?: string;
  parts: Part[];
}

/** a picture and a name over the parts */
export const EntryCard: FunctionComponent<EntryCardProps> = (props) => {
  const { t, patch, name, picture, mode, champion, parts } = props;
  return (
    <article class="changes-card changes-entry">
      <header class="changes-entry__header">
        {picture && (
          <img src={smallPicture(`/lol/${patch}/${picture}`, 80)} alt="" loading="lazy" />
        )}
        <h4>{name}</h4>
        {mode && <span class="change__mode">{modeName(mode, t)}</span>}
        {champion && (
          <a class="text-link" href={addressOf({ champion: champion.toLowerCase() })}>
            {t("allPatches")}
          </a>
        )}
      </header>
      <PartList t={t} patch={patch} parts={parts} />
    </article>
  );
};

if (import.meta.env.MODE === "development") {
  EntryCard.displayName = "EntryCard";
}

/** the abilities with what changed on each */
export function PartList({ t, patch, parts }: Pick<EntryCardProps, "t" | "patch" | "parts">) {
  return parts.map((part, index) => (
    <div key={`${part.slot}${index}`} class="changes-part">
      <PartName t={t} patch={patch} part={part} />
      <dl class="changes-part__rows">
        {part.changes.map((change) => (
          <ChangeRow key={`${change.what}${change.mode}${change.by}`} t={t} change={change} />
        ))}
      </dl>
    </div>
  ));
}

const SLOTS = /^[PQWER]$/;

/** "Q Orb of Deception", "Base stats"; nothing over an item's only part */
function PartName({ t, patch, part }: { t: Translate; patch: string; part: Part }) {
  const { slot = "", name, picture } = part;
  const title = nameOf(name) || (slot === "base" || slot === "attack" ? t(`slot_${slot}`) : "");
  if (!title && !slot) {
    return null;
  }
  return (
    <div class="changes-part__name">
      {picture && <img src={smallPicture(`/lol/${patch}/${picture}`, 80)} alt="" loading="lazy" />}
      {SLOTS.test(slot) && <kbd>{slot}</kbd>}
      <span lang={nameLang(name)}>{title}</span>
    </div>
  );
}
