// What narrows the lists of a patch down: a part of what changed, what the texts are about and what happened to
// them, or to the files.
import type { FunctionComponent } from "preact";
import { t as siteText } from "../../../api";
import { type ListFilter, ListFilters } from "../../../components/ListFilters";
import { nameOf } from "../../../lib/changes/names";
import type { Translate } from "../../../lib/dict";
import { EVERY_TEXT, type Tab } from "../state/address";
import type { Changes } from "../state/changes";
import type { Fate } from "../state/file-tree";
import type { PatchChanges } from "../state/files";
import { TEXT_GROUPS, type TextGroup } from "../state/text-keys";
import { TEXT_FATES } from "../state/texts";

/** FilterBar's props */
export interface FilterBarProps {
  t: Translate;
  changes: Changes;
}

/** the filters of the list that shows, as high before it is there */
export const FilterBar: FunctionComponent<FilterBarProps> = ({ t, changes }) => (
  <ListFilters
    state={changes}
    find={HINTS[changes.tab.value](t, changes)}
    filters={FILTERS[changes.tab.value](t, changes)}
  />
);

if (import.meta.env.MODE === "development") {
  FilterBar.displayName = "FilterBar";
}

/** groups that the page of a patch has a word for already */
const TITLES: Partial<Record<TextGroup, string>> = {
  champions: "changed_champions",
  items: "changed_items",
  runes: "changed_runes",
  unnamed: "unnamed",
};

export const groupTitle = (group: TextGroup, t: Translate) => t(TITLES[group] ?? `group_${group}`);

const HINTS: Record<Tab, (t: Translate, changes: Changes) => string> = {
  overview(t, { patch }) {
    const name = patch.value && exampleIn(patch.value);
    return name ? t("find", { name }) : t("findPlain");
  },
  texts: (t) => t("findText"),
  files: (t) => t("findFile"),
  champions: (t) => t("findChampion"),
};

const FILTERS: Record<Tab, (t: Translate, changes: Changes) => ListFilter[]> = {
  overview: (t, { parts, part, narrow }) => [
    {
      id: "part",
      label: t("wholePatch"),
      choices: parts.value.map(({ id, name, count }) => counted(id, name, count)),
      picked: part.value ? [part.value] : [],
      onPick: ([id]) => narrow({ part: id }),
    },
  ],
  texts: textFilters,
  files: (t, { files, patch }) => [
    {
      id: "fate",
      label: t("allFiles"),
      choices: FILE_FATES.map((fate) =>
        counted(fate, t(fate), patch.value?.files?.[fate] ?? 0),
      ).filter(({ about }) => about !== "0"),
      picked: files.value?.fate.value ? [files.value.fate.value] : [],
      onPick: ([id]) => files.value?.pickFate(FILE_FATES.find((fate) => fate === id)),
    },
  ],
  champions: () => [],
};

const FILE_FATES: Fate[] = ["added", "changed", "moved", "removed"];

const counted = (id: string, name: string, count: number) => ({
  id,
  name,
  about: count.toLocaleString(window.CD.lang),
});

/** on a chip both are in sight */
const numbered = (id: string, name: string, count = 0) => ({
  id,
  name: `${name} ${count.toLocaleString(window.CD.lang)}`,
});

/** one that would leave nothing is not there, unless it is picked */
function textFilters(t: Translate, { texts, under, narrowTexts }: Changes): ListFilter[] {
  const { group, fate, hasGenerated } = under.value.texts ?? EVERY_TEXT;
  const { groups, fates, generated } = texts.shown.value;
  return [
    {
      id: "group",
      label: t("texts"),
      look: "chips",
      choices: TEXT_GROUPS.filter((id) => groups.get(id) || id === group).map((id) =>
        numbered(id, groupTitle(id, t), groups.get(id)),
      ),
      picked: group ? [group] : [],
      onPick: ([id]) => narrowTexts({ group: TEXT_GROUPS.find((one) => one === id) ?? "" }),
    },
    {
      id: "fate",
      label: siteText("tools.changes"),
      look: "chips",
      choices: TEXT_FATES.filter((id) => fates.get(id) || id === fate).map((id) =>
        numbered(id, t(id), fates.get(id)),
      ),
      picked: fate ? [fate] : [],
      onPick: ([id]) => narrowTexts({ fate: TEXT_FATES.find((one) => one === id) ?? "" }),
    },
    {
      id: "generated",
      label: t("group_other"),
      look: "chips",
      choices: generated || hasGenerated ? [numbered("1", t("generated"), generated)] : [],
      picked: hasGenerated ? ["1"] : [],
      onPick: (ids) => narrowTexts({ hasGenerated: ids.length > 0 }),
    },
  ];
}

/** a longer name does not fit in the field */
const LONGEST_EXAMPLE = 12;

/** the first short name: champions and agents come before all others */
function exampleIn({ numbers, new: added }: PatchChanges) {
  const things = [
    ...numbers.flatMap(({ entries }) => entries),
    ...added.flatMap(({ list }) => list),
  ];
  return things
    .map(({ name }) => nameOf(name))
    .find((name) => name && name.length <= LONGEST_EXAMPLE);
}
