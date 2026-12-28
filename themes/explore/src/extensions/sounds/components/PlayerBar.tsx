// The player at the bottom of the column. It is there from the start, so nothing moves when a recording
// is picked.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import type { Player } from "../state/player";

/** PlayerBar's props */
export interface PlayerBarProps {
  t: Translate;
  player: Player;
}

/** previous, play and next, what plays, where it is, playing on, and the download */
export const PlayerBar: FunctionComponent<PlayerBarProps> = ({ t, player }) => {
  const track = player.track.value;
  const isPlaying = player.isPlaying.value;
  const isContinuous = player.isContinuous.value;
  return (
    <div class="sounds-player">
      <div class="sounds-player__buttons">
        <Control
          label={t("previous")}
          path="M7 5v14M18 5v14l-9-7z"
          onClick={() => player.step(-1)}
        />
        <Control
          label={t(isPlaying ? "pause" : "play")}
          path={isPlaying ? "M8 5v14M16 5v14" : "M7 4.5v15l12-7.5z"}
          onClick={() => player.toggle()}
          isMain
        />
        <Control label={t("next")} path="M17 5v14M6 5v14l9-7z" onClick={() => player.step(1)} />
      </div>
      <div class="sounds-player__track" role="status">
        {nowPlaying(t, player)}
      </div>
      <Position t={t} player={player} />
      <button
        type="button"
        class="sounds-player__option"
        aria-pressed={isContinuous}
        aria-label={t("continuous")}
        title={t("continuous")}
        onClick={() => {
          player.isContinuous.value = !isContinuous;
        }}
      >
        <svg class="i" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 6h13M3 12h9M3 18h9M16 12v8l5-4z" />
        </svg>
      </button>
      <a
        class="sounds-player__option"
        href={track?.url}
        aria-disabled={!track}
        aria-label={t("download")}
        title={t("download")}
        download=""
      >
        <Icon name="download" />
      </a>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  PlayerBar.displayName = "PlayerBar";
}

/** what plays, or what to do */
function nowPlaying(t: Translate, { track, hasFailed }: Player) {
  if (hasFailed.value || !track.value) {
    return <span>{t(hasFailed.value ? "playFailed" : "pickOne")}</span>;
  }
  const { title, moment, take, takes } = track.value;
  return (
    <>
      <b>{title}</b>
      <span class="num">{`${t(`m_${moment}`)} · ${t("take", { n: take, total: takes })}`}</span>
    </>
  );
}

/** Control's props */
interface ControlProps {
  label: string;
  /** its icon on the 24px grid */
  path: string;
  onClick: () => void;
  isMain?: boolean;
}

function Control({ label, path, onClick, isMain }: ControlProps) {
  return (
    <button
      type="button"
      class={`sounds-player__control${isMain ? " sounds-player__control--main" : ""}`}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <svg class="i" viewBox="0 0 24 24" aria-hidden="true">
        <path d={path} />
      </svg>
    </button>
  );
}

/** the slider and the time: the only part that is drawn again on every frame */
function Position({ t, player }: PlayerBarProps) {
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
      <span class="sounds-player__time num" aria-hidden="true">
        {`${seconds(time)} / ${seconds(duration)}`}
      </span>
    </>
  );
}
