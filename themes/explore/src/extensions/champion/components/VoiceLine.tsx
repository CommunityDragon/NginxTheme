// A voice line's row: a play / pause button, its name and its file. Every row plays through the
// one shared Audio, so starting one stops the others.
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { t } from "../../../core/i18n";

/** one Audio for every play button, so starting one line stops the others */
const player = new Audio();
player.preload = "none";

/** VoiceLine's props */
export interface VoiceLineProps {
  /** the sound file's URL */
  url: string;
  /** what it is (the pick line, the ban line, the music sting) */
  label: string;
  /** its folder and name, under the label */
  file: string;
}

/** a voice line's play / pause button, name and file */
export const VoiceLine: FunctionComponent<VoiceLineProps> = ({ url, label, file }) => {
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const sync = () => setPlaying(player.src.endsWith(url) && !player.paused);
    const events = ["play", "pause", "ended", "emptied"];
    for (const eventName of events) {
      player.addEventListener(eventName, sync);
    }
    return () => {
      for (const eventName of events) {
        player.removeEventListener(eventName, sync);
      }
    };
  }, [url]);
  const toggle = () => {
    if (playing) {
      return player.pause();
    }
    if (!player.src.endsWith(url)) {
      player.src = url;
    }
    player.play().catch(() => {});
  };
  return (
    <div class="voice-line">
      <button
        type="button"
        class="voice-line__play"
        aria-label={`${t("champion.play")}: ${label}`}
        aria-pressed={playing}
        onClick={toggle}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d={playing ? "M4 3h3v10H4zM9 3h3v10H9z" : "M5 3l8 5-8 5z"} />
        </svg>
      </button>
      <div class="voice-line__text">
        <b>{label}</b>
        <span class="num">{file}</span>
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  VoiceLine.displayName = "VoiceLine";
}
