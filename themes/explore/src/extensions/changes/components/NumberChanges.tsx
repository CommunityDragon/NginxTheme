// The numbers and texts a patch changed: a card per champion, item, rune …
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import type { Entry, PatchChanges } from "../state/files";
import { isEntryFitting } from "../state/fitting";
import { modeOfItem, nameOf } from "../state/names";
import { isOtherGame, titleKey } from "../state/other-games";
import { spelledOut } from "../state/values";
import { EntryCard } from "./EntryCard";
import { ThingEntry } from "./ThingEntry";

/** NumberChanges's props */
export interface NumberChangesProps {
  t: Translate;
  /** the folder of the patch: "lol/16.24" */
  folder: string;
  patch: PatchChanges;
  /** what the visitor filters with */
  word: string;
}

/** entries drawn at once; the next come with a click, so that a patch that touched everything opens fast */
const PAGE = 30;

/** a part per kind that has entries with the word in their name */
export const NumberChanges: FunctionComponent<NumberChangesProps> = ({
  t,
  folder,
  patch,
  word,
}) => {
  const [game] = folder.split("/");
  const needle = word.trim().toLowerCase();
  const groups = patch.numbers
    .map(({ kind, entries }) => ({
      kind,
      entries: entries.filter((entry) => isEntryFitting(entry, word)),
    }))
    .filter(({ entries }) => entries.length > 0);
  if (groups.length === 0) {
    // most versions of the other games have new things only
    if (isOtherGame(game)) {
      return null;
    }
    const isFiltered = needle !== "" && patch.numbers.length > 0;
    return <p class="changes-none">{t(isFiltered ? "noMatch" : "noNumbers")}</p>;
  }
  return groups.map(({ kind, entries }) => (
    <EntryGroup key={`${kind}/${needle}`} t={t} folder={folder} kind={kind} entries={entries} />
  ));
};

if (import.meta.env.MODE === "development") {
  NumberChanges.displayName = "NumberChanges";
}

/** EntryGroup's props */
interface EntryGroupProps {
  t: Translate;
  folder: string;
  kind: string;
  entries: Entry[];
}

function EntryGroup({ t, folder, kind, entries }: EntryGroupProps) {
  const [shown, setShown] = useState(PAGE);
  const [game] = folder.split("/");
  const left = entries.length - shown;
  return (
    <section class="changes-group" id={`changed-${kind}`}>
      <h3>
        {t(titleKey("changed", game, kind))} <span class="num">{entries.length}</span>
      </h3>
      <div class="changes-cards">
        {entries
          .slice(0, shown)
          .map((entry) =>
            isOtherGame(game) ? (
              <ThingEntry key={entry.key} t={t} folder={folder} kind={kind} entry={entry} />
            ) : (
              <EntryCard
                key={`${entry.key ?? ""}${entry.id ?? ""}`}
                t={t}
                folder={folder}
                name={
                  kind === "rules" ? undefined : nameOf(entry.name) || spelledOut(entry.key ?? "")
                }
                picture={entry.picture}
                mode={kind === "items" ? modeOfItem(entry.id ?? 0) : undefined}
                champion={kind === "champions" ? entry.key : undefined}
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
