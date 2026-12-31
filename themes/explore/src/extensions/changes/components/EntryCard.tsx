// One champion or item with everything that changed on it, ability by ability.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { smallPicture } from "../../../lib/small-picture";
import { spelledOut } from "../../../lib/words";
import type { Change, Part } from "../state/files";
import { buttonsTogether } from "../state/match-numbers";
import { modeName, nameLang, nameOf } from "../state/names";
import { signClass } from "../state/other-games";
import { withRawApart } from "../state/raw-values";
import { ChangeRow } from "./ChangeRow";

/** EntryCard's props */
export interface EntryCardProps {
  t: Translate;
  /** the folder its pictures are in: "lol/16.24" */
  folder: string;
  /** none for a group's only card, which would say the same as the group */
  name?: string;
  /** the page with its numbers, if it has one */
  page?: string;
  picture?: string;
  /** the mode it is a copy for, or the ones it is in */
  modes?: string[];
  /** the address of its history */
  history?: string;
  parts: Part[];
}

/** a picture and a name over the parts */
export const EntryCard: FunctionComponent<EntryCardProps> = (props) => {
  const { t, folder, name, page, picture, modes = [], history, parts } = props;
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
          <h4>{page ? <a href={page}>{name}</a> : name}</h4>
          {modes.map((mode) => (
            <span key={mode} class="change__mode">
              {modeName(mode, t)}
            </span>
          ))}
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
  return buttonsTogether(parts).map((part, index) => (
    <div key={`${part.slot}${index}`} class="changes-part">
      <PartName t={t} folder={folder} part={part} />
      <PartRows t={t} changes={part.changes} />
    </div>
  ));
}

/** what players read first, then the values that have only a name from the files */
function PartRows({ t, changes }: { t: Translate; changes: Change[] }) {
  const { told, raw } = withRawApart(changes);
  const rows = (some: Change[]) => (
    <dl>
      {some.map((change) => (
        <ChangeRow
          key={`${change.what}${change.mode}${change.by}${change.distance}`}
          t={t}
          change={change}
        />
      ))}
    </dl>
  );

  return (
    <div class="changes-part__rows">
      {rows(told)}
      {raw.length > 0 && (
        <>
          <p class="changes-part__source">{t("rawValues")}</p>
          {rows(raw)}
        </>
      )}
    </div>
  );
}

const BUTTON = /^[A-Z]$/;
/** a part with one of these has a name that says enough */
const SILENT = /^(?:|[A-Z]|base|attack|ability|passive|primary|secondary)$/;

/** places that have no name of their own: the stats of a champion, and the mouse buttons of a weapon */
const NAMELESS: Record<string, string> = {
  base: "slot_base",
  attack: "slot_attack",
  primary: "primary",
  secondary: "secondary",
};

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
      return SILENT.test(slot) ? "" : spelledOut(slot);
  }
}

/** "Q Orb of Deception", "Base stats"; nothing over an item's only part */
function PartName({ t, folder, part }: { t: Translate; folder: string; part: Part }) {
  const { slot = "", name, picture, fate } = part;
  const place = placeOf(slot, t);
  const title = nameOf(name) || (NAMELESS[slot] ? t(NAMELESS[slot]) : "");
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
      {BUTTON.test(slot) && <kbd>{slot}</kbd>}
      <span lang={nameLang(name)}>{title}</span>
      {place && <span class="changes-part__tag">{place}</span>}
      {fate && <span class="changes-part__tag">{t(`part_${fate}`)}</span>}
    </div>
  );
}
