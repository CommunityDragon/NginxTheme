// The player under the stage of a 3D view: play or pause, the position and the speed. Its styles are in
// styles/model-views.css, and `t` has the view's own words for it.
import type { ComponentChildren, FunctionComponent } from "preact";
import type { Translate } from "../lib/dict";
import type { ModelPlayer } from "../lib/viewer/player";

/** PlayerBar's props */
export interface PlayerBarProps {
  t: Translate;
  player: ModelPlayer;
  /** the view's own switches, before the speed */
  children?: ComponentChildren;
}

const SPEEDS = [0.25, 0.5, 1, 1.5, 2];

/** the player's row; its controls wait, switched off, until there is an animation. None in a browser without 3D */
export const PlayerBar: FunctionComponent<PlayerBarProps> = ({ t, player, children }) => {
  const isIdle = player.duration.value === 0;
  if (!player.canDraw.value) {
    return null;
  }

  return (
    <div class="model-player">
      <PlayToggle t={t} player={player} />
      <Position t={t} player={player} />
      {children}
      <select
        class="chip model-player__speed num"
        disabled={isIdle}
        aria-label={t("speed")}
        title={t("speed")}
        value={player.speed.value}
        onChange={(e) => {
          player.speed.value = Number(e.currentTarget.value);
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

/** play or pause */
export function PlayToggle({ t, player }: Omit<PlayerBarProps, "children">) {
  const isPlaying = player.playing.value;
  const label = t(isPlaying ? "pause" : "play");
  if (!player.canDraw.value) {
    return null;
  }

  return (
    <button
      type="button"
      class="chip model-player__toggle"
      disabled={player.duration.value === 0}
      aria-label={label}
      title={label}
      onClick={player.togglePlay}
    >
      <svg class="i" viewBox="0 0 24 24" aria-hidden="true">
        <path d={isPlaying ? "M8 5v14M16 5v14" : "M7 4.5v15l12-7.5z"} />
      </svg>
    </button>
  );
}

/** the slider and the seconds: the only part that is drawn again on every frame */
function Position({ t, player }: Omit<PlayerBarProps, "children">) {
  const time = player.time.value;
  const duration = player.duration.value;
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
        onInput={(e) => player.seek(Number(e.currentTarget.value))}
      />
      <span class="model-player__time num" aria-hidden="true">
        {`${seconds(time)} / ${seconds(duration)}`}
      </span>
    </>
  );
}
