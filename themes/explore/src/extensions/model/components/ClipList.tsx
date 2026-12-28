// The animations of the skin, with a filter over them.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import type { Clip } from "../state/clips";
import type { Viewer } from "../state/viewer";

/** ClipList's props */
export interface ClipListProps {
  t: Translate;
  viewer: Viewer;
}

/** the filter and the list; the list scrolls inside a box of a fixed height */
export const ClipList: FunctionComponent<ClipListProps> = ({ t, viewer }) => {
  const [filter, setFilter] = useState("");
  const clips = viewer.model.value?.clips.clips ?? [];
  const shown = clips.filter((clip) => matches(clip, filter));

  return (
    <section class="model-clips">
      <h3 class="model-view__label">
        {t("animations")} {clips.length > 0 && <span class="num">{clips.length}</span>}
      </h3>
      <label class="view-frame__find">
        <Icon name="search" class="sm" />
        <input
          type="search"
          value={filter}
          disabled={clips.length === 0}
          placeholder={t("filter")}
          aria-label={t("filter")}
          onInput={(e) => setFilter(e.currentTarget.value)}
        />
      </label>
      <div class="model-clips__list">
        {shown.map((clip) => (
          <ClipRow key={clip.name} clip={clip} viewer={viewer} />
        ))}
        {viewer.model.value && shown.length === 0 && (
          <p class="hint">{t(clips.length > 0 ? "noMatch" : "noAnimations")}</p>
        )}
      </div>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  ClipList.displayName = "ClipList";
}

/** every word of the filter is in the clip's name */
function matches({ name, label }: Clip, filter: string) {
  const words = `${label} ${name}`.toLowerCase();
  return filter
    .toLowerCase()
    .split(/\s+/)
    .every((word) => words.includes(word));
}

/** one animation */
function ClipRow({ clip, viewer }: { clip: Clip; viewer: Viewer }) {
  const isPlaying = viewer.clip.value === clip;
  const isWaiting = viewer.waiting.value === clip;
  return (
    <button
      type="button"
      class={`model-clips__row${isPlaying ? " is-current" : ""}${isWaiting ? " is-waiting" : ""}`}
      aria-pressed={isPlaying}
      title={clip.name}
      onClick={() => viewer.play(clip)}
    >
      {clip.label}
    </button>
  );
}
