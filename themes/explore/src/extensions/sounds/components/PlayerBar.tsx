// The player at the bottom of the column. It is there from the start, so nothing moves when a recording
// is picked.
import type { ComponentChildren, FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { clock } from "../state/clock";
import type { Player, Track } from "../state/player";

/** PlayerBar's props */
export interface PlayerBarProps {
  t: Translate;
  player: Player;
  /** saves what no link leads to: a part of a file, or a conversation */
  onSave?: (track: Track) => void;
  /** more that can be done with what plays */
  children?: ComponentChildren;
}

/** previous, play and next, what plays, where it is, playing on, and the download */
export const PlayerBar: FunctionComponent<PlayerBarProps> = (props) => {
  const { t, player, onSave, children } = props;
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
      <div class="sounds-player__options">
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
        {children}
        <SaveOption t={t} track={player.track.value} onSave={onSave} />
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  PlayerBar.displayName = "PlayerBar";
}

/** a link to the file, or a button for what has none of its own */
function SaveOption({
  t,
  track,
  onSave,
}: Omit<PlayerBarProps, "player"> & { track: Track | null }) {
  const [{ url, file }, ...others] = track?.parts ?? [{ url: undefined, file: undefined }];
  const look = {
    class: "sounds-player__option",
    title: t("download"),
    "aria-label": t("download"),
  };
  if (track && (typeof url !== "string" || others.length > 0)) {
    return (
      <button type="button" {...look} onClick={() => onSave?.(track)}>
        <Icon name="download" />
      </button>
    );
  }
  return (
    <a
      {...look}
      href={url as string | undefined}
      aria-disabled={!track}
      download={file?.name ?? ""}
    >
      <Icon name="download" />
    </a>
  );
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
      <span class="num">{`${moment} · ${t("take", { n: take, total: takes })}`}</span>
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
  const at = `${clock(time, duration)} / ${clock(duration)}`;
  return (
    <>
      <input
        type="range"
        class="position-slider"
        min={0}
        max={duration || 1}
        step="any"
        value={duration && time}
        disabled={duration === 0}
        aria-label={t("position")}
        aria-valuetext={at}
        style={{ "--done": `${duration ? (time / duration) * 100 : 0}%` }}
        onInput={(e) => player.seek(Number(e.currentTarget.value))}
      />
      <span class="sounds-player__time num" aria-hidden="true">
        {at}
      </span>
    </>
  );
}
