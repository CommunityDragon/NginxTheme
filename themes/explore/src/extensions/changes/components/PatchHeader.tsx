// Which patch this is, what it is compared with, the patches next to it, and the filter.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { pageUrl } from "../../../lib/page-url";
import { addressOf } from "../state/address";
import type { Changes } from "../state/changes";
import { patchName } from "../state/names";
import { TitleSelect } from "./TitleSelect";

/** PatchHeader's props */
export interface PatchHeaderProps {
  t: Translate;
  changes: Changes;
}

/** as high before the patch is there */
export const PatchHeader: FunctionComponent<PatchHeaderProps> = ({ t, changes }) => {
  const version = changes.version.value;
  const patch = changes.patch.value;
  const isTest = version === "pbe";
  const list = changes.patches.value;
  const at = list.findIndex((one) => one.patch === version);
  const find = t("find");

  return (
    <div class="changes-header">
      <div class="changes-header__names">
        <TitleSelect
          label={t("patches")}
          title={version && patchName(version, t)}
          picked={version}
          options={list.map(({ patch: value }) => ({ value, name: patchName(value, t) }))}
          onPick={(value) => location.assign(pageUrl(`/lol/${value}/${addressOf({})}`))}
        />
        <p>{patch && t(isTest ? "comparedTest" : "compared", { patch: patch.previous })}</p>
      </div>
      <div class="changes-header__tools">
        <Step label={t("older")} icon="left" patch={at < 0 ? undefined : list[at + 1]?.patch} />
        <Step label={t("newer")} icon="right" patch={list[at - 1]?.patch} />
        <label class="view-frame__find">
          <Icon name="search" class="sm" />
          <input
            type="search"
            value={changes.filter.value}
            placeholder={find}
            aria-label={find}
            onInput={(e) => {
              changes.filter.value = e.currentTarget.value;
            }}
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

/** a link to the patch before or after; it stays, greyed out, when there is none */
function Step({ label, icon, patch }: { label: string; icon: "left" | "right"; patch?: string }) {
  return (
    <a
      class="btn changes-header__step"
      href={patch && `/lol/${patch}/${addressOf({})}`}
      aria-disabled={!patch}
      title={label}
    >
      <svg class="i sm" viewBox="0 0 24 24" aria-hidden="true">
        <path d={icon === "left" ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"} />
      </svg>
      <span class="changes-header__label">{patch ? `${label}: ${patch}` : label}</span>
    </a>
  );
}
