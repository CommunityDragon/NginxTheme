// The numbers and texts a patch changed: a card per champion, item, rune …
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { type Entry, placeOf } from "../../../lib/changes/files";
import type { Translate } from "../../../lib/dict";
import { folded } from "../../../lib/fold";
import type { Changes } from "../state/changes";
import type { PatchChanges } from "../state/files";
import { isEntryFitting } from "../state/fitting";
import { entryName, modeOfItem } from "../state/names";
import { isOtherGame, pageOf, titleOf } from "../state/other-games";
import { EntryCard } from "./EntryCard";
import { NothingFits } from "./NothingFits";
import { ThingEntry } from "./ThingEntry";

/** NumberChanges's props */
export interface NumberChangesProps {
  t: Translate;
  changes: Changes;
  /** the folder of the patch: "lol/16.24" */
  folder: string;
  patch: PatchChanges;
  /** what the visitor filters with */
  word: string;
}

/** entries drawn at once; the next come with a click, so that a patch that touched everything opens fast */
const PAGE = 30;

/** a part per kind that has entries with the word in their name */
export const NumberChanges: FunctionComponent<NumberChangesProps> = (props) => {
  const { t, changes, folder, patch, word } = props;
  const needle = folded(word.trim());
  const groups = patch.numbers
    .map(({ kind, entries }) => ({
      kind,
      entries: entries.filter((entry) => isEntryFitting(entry, word)),
    }))
    .filter(({ entries }) => entries.length > 0);

  if (groups.length === 0) {
    // most versions of the other games have new things only
    if (isOtherGame(changes.game)) {
      return null;
    }
    const isFiltered = needle !== "" && patch.numbers.length > 0;
    return isFiltered ? (
      <NothingFits t={t} changes={changes} patch={patch} />
    ) : (
      <p class="changes-none">{t("noNumbers")}</p>
    );
  }
  return groups.map(({ kind, entries }) => {
    const group = { t, changes, folder, kind, entries };
    return <EntryGroup key={`${kind}/${needle}`} {...group} />;
  });
};

if (import.meta.env.MODE === "development") {
  NumberChanges.displayName = "NumberChanges";
}

/** the page with everything patches did to a thing of League or TFT; their champions have one of their own */
const historyOf = (kind: string, entry: Entry) =>
  kind === "champions" && entry.key
    ? { champion: entry.key.toLowerCase() }
    : { thing: placeOf(kind, entry) };

/** the mode an item is a copy for, and the ones an augment is in */
function modesOf(kind: string, entry: Entry) {
  const mode = kind === "items" ? modeOfItem(entry.id ?? 0) : undefined;
  return mode ? [mode] : entry.modes;
}

/** EntryGroup's props */
interface EntryGroupProps {
  t: Translate;
  changes: Changes;
  folder: string;
  kind: string;
  entries: Entry[];
}

function EntryGroup({ t, changes, folder, kind, entries }: EntryGroupProps) {
  const [shown, setShown] = useState(PAGE);
  const { game } = changes;
  const left = entries.length - shown;
  return (
    <section class="changes-group" id={`changed-${kind}`}>
      <h3>
        {titleOf(t, "changed", game, kind)} <span class="num">{entries.length}</span>
      </h3>
      <div class="changes-cards">
        {entries
          .slice(0, shown)
          .map((entry) =>
            isOtherGame(game) && kind !== "rules" ? (
              <ThingEntry key={entry.key} t={t} folder={folder} kind={kind} entry={entry} />
            ) : (
              <EntryCard
                key={`${entry.key ?? ""}${entry.id ?? ""}`}
                t={t}
                folder={folder}
                name={kind === "rules" ? undefined : entryName(entry)}
                page={pageOf(folder, kind, entry.key, game)}
                picture={entry.picture}
                modes={modesOf(kind, entry)}
                history={changes.addressHere(historyOf(kind, entry))}
                parts={entry.parts}
              />
            ),
          )}
      </div>
      {left > 0 && (
        <button type="button" class="btn changes-card__more" onClick={() => setShown(shown + PAGE)}>
          {t("showMore", { n: Math.min(left, PAGE) })}
        </button>
      )}
    </section>
  );
}
