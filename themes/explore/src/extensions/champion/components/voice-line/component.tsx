// A voice line's row: a play / pause button, its name and its file. Every row plays through the
// one shared Audio, so starting one stops the others.
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { t } from "../../../../core/i18n";
import { player } from "../../state/audio";

export interface Props {
  /** the sound file's URL */
  url: string;
  /** what it is (the pick line, the ban line, the music sting) */
  label: string;
  /** its folder and name, under the label */
  file: string;
}

export const VoiceLine: FunctionComponent<Props> = ({ url, label, file }) => {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const f = () => setOn(player.src.endsWith(url) && !player.paused);
    const ev = ["play", "pause", "ended", "emptied"];
    for (const e of ev) player.addEventListener(e, f);
    return () => {
      for (const e of ev) player.removeEventListener(e, f);
    };
  }, [url]);
  const go = () => {
    if (on) return player.pause();
    if (!player.src.endsWith(url)) player.src = url;
    player.play().catch(() => {});
  };
  return (
    <div class="voice-line">
      <button
        type="button"
        class="voice-line__play"
        aria-label={`${t("champion.play")}: ${label}`}
        aria-pressed={on}
        onClick={go}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d={on ? "M4 3h3v10H4zM9 3h3v10H9z" : "M5 3l8 5-8 5z"} />
        </svg>
      </button>
      <div class="voice-line__text">
        <b>{label}</b>
        <span class="num">{file}</span>
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") VoiceLine.displayName = "VoiceLine";
