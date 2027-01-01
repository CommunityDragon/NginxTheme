// Which patch shows: the one before, the one after, and all others with the most telling numbers of each.
import type { FunctionComponent } from "preact";
import { FilterSelect } from "../../../components/FilterSelect";
import type { Translate } from "../../../lib/dict";
import { pageUrl } from "../../../lib/page-url";
import { pageAt } from "../state/address";
import { type Changes, TEST_SERVER } from "../state/changes";
import type { BuildInfo, PatchChanges, PatchInfo } from "../state/files";
import { buildDay, buildName } from "../state/names";
import { isOtherGame, titleOf } from "../state/other-games";

/** PatchChoice's props */
export interface PatchChoiceProps {
  t: Translate;
  changes: Changes;
}

/** beside the names of the lists, as wide before the patches are known */
export const PatchChoice: FunctionComponent<PatchChoiceProps> = ({ t, changes }) => {
  const { game, nameOfVersion } = changes;
  const patches = changes.patches.value.map((info) => ({
    id: changes.pageOfPatch(info.patch),
    name: info.patch === TEST_SERVER ? t("testServer") : nameOfVersion(info.patch),
    about: isOtherGame(game) ? mostTelling(game, info, t) : inShort(info, t),
  }));
  const builds = changes.builds.value.map((info) => ({
    id: pageAt(game, TEST_SERVER, { build: info.build }),
    name: buildName(info.build, t),
    about: inShort(info, t),
  }));

  // a build's neighbours are builds, a patch's are patches
  const { build } = changes.under.value;
  const list = build ? builds : patches;
  const at = build
    ? changes.builds.value.findIndex((one) => one.build === build)
    : changes.patches.value.findIndex(({ patch }) => patch === changes.version.value);
  const older = at < 0 ? undefined : list[at + 1];
  const newer = list[at - 1];

  return (
    <div class="changes-patch">
      <Step label={t("older")} icon="left" name={older?.name} href={older?.id} />
      <Step label={t("newer")} icon="right" name={newer?.name} href={newer?.id} />
      <div class="view-version">
        <FilterSelect
          label={t("patches")}
          choices={[...patches.slice(0, 1), ...builds, ...patches.slice(1)]}
          picked={list[at]?.id ?? ""}
          onPick={(address) => location.assign(pageUrl(address))}
          isAlwaysPicked
        />
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  PatchChoice.displayName = "PatchChoice";
}

/** what the numbers on the left of the arrows are from; as high before the patch is there */
export const ComparedWith: FunctionComponent<PatchChoiceProps> = ({ t, changes }) => (
  <p class="changes-compared">
    {changes.patch.value && comparedWith(changes.patch.value, changes, t)}
  </p>
);

if (import.meta.env.MODE === "development") {
  ComparedWith.displayName = "ComparedWith";
}

/** what the numbers on the left of the arrows are from */
function comparedWith(changed: PatchChanges, { nameOfVersion }: Changes, t: Translate) {
  const { patch, previous, build, version = "" } = changed;
  if (build) {
    return t("comparedBuild", { version, date: buildDay(previous) });
  }
  return t(patch === TEST_SERVER ? "comparedTest" : "compared", {
    patch: nameOfVersion(previous),
  });
}

/** the most telling numbers of a patch: "18 champions · 4 skins" */
function inShort({ changed = {}, new: added = {} }: PatchInfo | BuildInfo, t: Translate) {
  const parts = [];
  if (changed.champions) {
    parts.push(t("nChampions", { n: changed.champions }));
  }
  // a new set of TFT has no old champions
  if (!changed.champions && added.champions) {
    parts.push(`${t("new_champions")}: ${added.champions}`);
  }
  if (added.skins) {
    parts.push(t("nSkins", { n: added.skins }));
  }
  return parts.join(" · ");
}

/** what says most about a version of the other games: the first of these that it has, and its skins */
const TELLING: Record<string, string[]> = {
  val: ["agents", "weapons", "maps", "modes"],
  "2xko": ["fighters"],
  lor: ["cards", "champions", "relics", "powers"],
};

/** "New agents: 1 · 4 skins", or what it changed when nothing is new */
function mostTelling(game: string, { changed = {}, new: added = {} }: PatchInfo, t: Translate) {
  const newKind = [...TELLING[game], ...Object.keys(added)].find((kind) => added[kind]);
  const changedKind = Object.keys(changed)[0];
  const parts = [];
  if (newKind && newKind !== "skins" && (TELLING[game].includes(newKind) || !added.skins)) {
    parts.push(`${titleOf(t, "new", game, newKind)}: ${added[newKind]}`);
  }
  if (added.skins) {
    parts.push(t("nSkins", { n: added.skins }));
  }
  if (!newKind && changedKind) {
    parts.push(`${titleOf(t, "changed", game, changedKind)}: ${changed[changedKind]}`);
  }
  return parts.join(" · ");
}

/** Step's props */
interface StepProps {
  label: string;
  icon: "left" | "right";
  /** of the patch or build it leads to */
  name?: string;
  href?: string;
}

/** a link to the patch or build before or after; it stays, greyed out, when there is none */
function Step({ label, icon, name, href }: StepProps) {
  return (
    <a class="btn changes-step" href={href} aria-disabled={!href} title={label}>
      <svg class="i sm" viewBox="0 0 24 24" aria-hidden="true">
        <path d={icon === "left" ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"} />
      </svg>
      <span class="changes-unseen">{name ? `${label}: ${name}` : label}</span>
    </a>
  );
}
