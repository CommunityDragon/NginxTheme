// Which of the skin's sounds: its voice or its effects, and a filter over them.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import type { Kind } from "../state/service";
import type { Sounds } from "../state/sounds";

/** SoundsToolbar's props */
export interface SoundsToolbarProps {
  t: Translate;
  sounds: Sounds;
}

const KINDS: Kind[] = ["voice", "effects"];

/** voice or effects with how many there are, and the filter */
export const SoundsToolbar: FunctionComponent<SoundsToolbarProps> = ({ t, sounds }) => {
  const { kind: picked } = sounds.picks.value;
  return (
    <div class="sounds-toolbar">
      <div class="tabs" role="tablist">
        {KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            role="tab"
            aria-selected={kind === picked}
            class={kind === picked ? "on" : ""}
            onClick={() => sounds.pick({ kind })}
          >
            {t(kind)}{" "}
            <span class="num">
              {sounds.sounds.value ? sounds.counts.value[kind] : "\u2007\u2007"}
            </span>
          </button>
        ))}
      </div>
      <label class="view-frame__find">
        <Icon name="search" class="sm" />
        <input
          type="search"
          value={sounds.filter.value}
          placeholder={t("find")}
          aria-label={t("find")}
          onInput={(e) => {
            sounds.filter.value = e.currentTarget.value;
          }}
        />
        <kbd>/</kbd>
      </label>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  SoundsToolbar.displayName = "SoundsToolbar";
}
