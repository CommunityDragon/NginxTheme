// Plays a sound where it stands; pressed again it stops.
import type { FunctionComponent } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "../../../components/Icon";

/** SoundButton's props */
export interface SoundButtonProps {
  url: string;
  /** what it plays, read out */
  label: string;
}

/** the sound is loaded when it is played */
export const SoundButton: FunctionComponent<SoundButtonProps> = ({ url, label }) => {
  const audio = useRef<HTMLAudioElement>(null);
  const [isPlaying, setPlaying] = useState(false);
  useEffect(() => setPlaying(false), [url]);

  function toggle() {
    if (isPlaying) {
      audio.current?.pause();
    } else {
      audio.current?.play().catch(() => setPlaying(false));
    }
  }

  return (
    <button
      type="button"
      class="sound-button"
      aria-label={label}
      aria-pressed={isPlaying}
      onClick={toggle}
    >
      {isPlaying ? (
        <svg class="i" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8 5v14M16 5v14" stroke-width="4" />
        </svg>
      ) : (
        <Icon name="play" />
      )}
      {/* biome-ignore lint/a11y/useMediaCaption: the game's sounds come without a text */}
      <audio
        ref={audio}
        src={url}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
    </button>
  );
};

if (import.meta.env.MODE === "development") {
  SoundButton.displayName = "SoundButton";
}
