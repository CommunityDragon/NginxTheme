// Which of the skin's sounds: its voice or its effects (a shared bank has one of them), and a filter.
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
  const picked = sounds.kind.value;
  const { bank } = sounds.picked.value;
  const kinds = bank ? [picked] : KINDS;
  const find = t(bank ? "findHere" : "find");

  return (
    <div class="sounds-toolbar">
      <div class="tabs" role="tablist">
        {kinds.map((kind) => (
          <button
            key={kind}
            type="button"
            role="tab"
            aria-selected={kind === picked}
            class={kind === picked ? "on" : ""}
            onClick={() => sounds.change({ kind })}
          >
            {t(bank.startsWith("mus") ? "g_music" : kind)}{" "}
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
          autocapitalize="off"
          autoCorrect="off"
          value={sounds.filter.value}
          placeholder={find}
          aria-label={find}
          onInput={(e) => {
            sounds.filter.value = e.currentTarget.value;
          }}
        />
      </label>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  SoundsToolbar.displayName = "SoundsToolbar";
}
