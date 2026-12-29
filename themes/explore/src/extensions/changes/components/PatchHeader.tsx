// Which patch this is, what it is compared with, the patches next to it, and the filter.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import { TitleSelect } from "../../../components/TitleSelect";
import type { Translate } from "../../../lib/dict";
import { pageUrl } from "../../../lib/page-url";
import { addressOf } from "../state/address";
import { type Changes, TEST_SERVER } from "../state/changes";
import type { PatchChanges } from "../state/files";
import { buildDay, buildName, patchName } from "../state/names";

/** PatchHeader's props */
export interface PatchHeaderProps {
  t: Translate;
  changes: Changes;
}

/** as high before the patch is there */
export const PatchHeader: FunctionComponent<PatchHeaderProps> = ({ t, changes }) => {
  const version = changes.version.value;
  const patch = changes.patch.value;
  const { build } = changes.picks.value;
  const find = t(findKey(changes));
  const patches = changes.patches.value.map((one) => ({
    value: `/${changes.game}/${one.patch}/${changes.addressInPatch.value}`,
    name: patchName(changes.nameOfVersion(one.patch), t),
    short: changes.nameOfVersion(one.patch),
    id: one.patch,
  }));
  const builds = changes.builds.value.map((one) => ({
    value: `/${changes.game}/${TEST_SERVER}/${addressOf({ build: one.build })}`,
    name: buildName(one.build, t),
    short: one.build,
    id: one.build,
  }));
  // a build's neighbours are builds, a patch's are patches
  const list = build ? builds : patches;
  const at = list.findIndex((one) => one.id === (build || version));
  const older = at < 0 ? undefined : list[at + 1];
  const newer = list[at - 1];
  const title = build
    ? buildName(build, t)
    : version && patchName(changes.nameOfVersion(version), t);

  return (
    <div class="view-header changes-header">
      <div class="view-header__names">
        <TitleSelect
          label={t("patches")}
          title={title}
          picked={list[at]?.value ?? ""}
          onPick={(value) => location.assign(pageUrl(value))}
        >
          {[...patches.slice(0, 1), ...builds, ...patches.slice(1)].map(({ value, name }) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </TitleSelect>
        <p>{patch && comparedWith(patch, changes, t)}</p>
      </div>
      <div class="view-header__tools">
        <Step label={t("older")} icon="left" name={older?.short} href={older?.value} />
        <Step label={t("newer")} icon="right" name={newer?.short} href={newer?.value} />
        <label class="view-frame__find">
          <Icon name="search" class="sm" />
          <input
            type="search"
            value={changes.filter.value}
            placeholder={find}
            aria-label={find}
            onInput={(e) => changes.type(e.currentTarget.value)}
          />
          <kbd>/</kbd>
        </label>
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  PatchHeader.displayName = "PatchHeader";
}

/** what the filter says it is for, with a name of the game */
function findKey({ texts, game }: Changes) {
  if (texts.isShown.value) {
    return "findText";
  }
  return game === "val" ? "findAgent" : "find";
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
    <a class="btn changes-header__step" href={href} aria-disabled={!href} title={label}>
      <svg class="i sm" viewBox="0 0 24 24" aria-hidden="true">
        <path d={icon === "left" ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"} />
      </svg>
      <span class="changes-header__label">{name ? `${label}: ${name}` : label}</span>
    </a>
  );
}
