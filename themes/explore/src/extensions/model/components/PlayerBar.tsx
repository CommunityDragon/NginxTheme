// The player under the stage: play or pause, the position, the effects and the speed.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { Viewer } from "../state/viewer";

/** PlayerBar's props */
export interface PlayerBarProps {
  t: Translate;
  viewer: Viewer;
}

const SPEEDS = [0.25, 0.5, 1, 1.5, 2];

/** the player's row; its controls wait, switched off, until there is an animation */
export const PlayerBar: FunctionComponent<PlayerBarProps> = ({ t, viewer }) => {
  const isPlaying = viewer.playing.value;
  const { effects } = viewer;
  const isIdle = viewer.duration.value === 0;
  const label = t(isPlaying ? "pause" : "play");

  return (
    <div class="model-player">
      <button
        type="button"
        class="chip model-player__toggle"
        disabled={isIdle}
        aria-label={label}
        title={label}
        onClick={viewer.togglePlay}
      >
        <svg class="i" viewBox="0 0 24 24" aria-hidden="true">
          <path d={isPlaying ? "M8 5v14M16 5v14" : "M7 4.5v15l12-7.5z"} />
        </svg>
      </button>
      <Position t={t} viewer={viewer} />
      <button
        type="button"
        class={`chip model-player__toggle${effects.isOn.value ? " on" : ""}`}
        aria-pressed={effects.isOn.value}
        aria-label={t("effects")}
        title={t("effects")}
        onClick={effects.toggle}
      >
        <svg class="i" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M11 3.5l1.9 5.6 5.6 1.9-5.6 1.9L11 18.5l-1.9-5.6L3.5 11l5.6-1.9zM18.5 15l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z" />
        </svg>
      </button>
      <select
        class="chip model-player__speed num"
        disabled={isIdle}
        aria-label={t("speed")}
        title={t("speed")}
        value={viewer.speed.value}
        onChange={(e) => {
          viewer.speed.value = Number(e.currentTarget.value);
        }}
      >
        {SPEEDS.map((speed) => (
          <option key={speed} value={speed}>
            {`${speed.toLocaleString(window.CD.lang)}×`}
          </option>
        ))}
      </select>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  PlayerBar.displayName = "PlayerBar";
}

/** the slider and the seconds: the only part that is drawn again on every frame */
function Position({ t, viewer }: PlayerBarProps) {
  const time = viewer.time.value;
  const duration = viewer.duration.value;
  const seconds = (value: number) =>
    value.toLocaleString(window.CD.lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return (
    <>
      <input
        type="range"
        class="position-slider"
        min={0}
        max={duration || 1}
        step="any"
        value={time}
        disabled={duration === 0}
        aria-label={t("position")}
        aria-valuetext={`${seconds(time)} / ${seconds(duration)}`}
        style={{ "--done": `${duration ? (time / duration) * 100 : 0}%` }}
        onInput={(e) => viewer.seek(Number(e.currentTarget.value))}
      />
      <span class="model-player__time num" aria-hidden="true">
        {`${seconds(time)} / ${seconds(duration)}`}
      </span>
    </>
  );
}
