// What changed on a thing, ability by ability: on the pages of what patches changed, and on the page of the thing.
// The styles are in styles/change-rows.css.
import type { FunctionComponent } from "preact";
import type { Change, Part } from "../lib/changes/files";
import { buttonsTogether } from "../lib/changes/match-numbers";
import { nameLang, nameOf } from "../lib/changes/names";
import { withRawApart } from "../lib/changes/raw-values";
import { signClass } from "../lib/changes/signs";
import type { Translate } from "../lib/dict";
import { smallPicture } from "../lib/small-picture";
import { spelledOut } from "../lib/words";
import { ChangeRow } from "./ChangeRow";

/** ChangedParts' props */
export interface ChangedPartsProps {
  /** has the words of lib/changes/change-words */
  t: Translate;
  /** the folder its pictures are in: "lol/16.24" */
  folder: string;
  parts: Part[];
}

/** the abilities with what changed on each */
export const ChangedParts: FunctionComponent<ChangedPartsProps> = ({ t, folder, parts }) =>
  buttonsTogether(parts).map((part, index) => (
    <div key={`${part.slot}${index}`} class="changes-part">
      <PartName t={t} folder={folder} part={part} />
      <PartRows t={t} changes={part.changes} />
    </div>
  ));

if (import.meta.env.MODE === "development") {
  ChangedParts.displayName = "ChangedParts";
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
