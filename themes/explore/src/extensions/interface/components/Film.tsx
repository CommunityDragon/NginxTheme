// A film strip that plays: its pictures lie in rows on one large picture, of which one shows at a time. The browser
// moves it on its own, without a script running for every picture.
import type { FunctionComponent } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import type { Frames } from "../state/files";

/** Film's props */
export interface FilmProps {
  source: string;
  frames: Frames;
  /** what the button says */
  play: string;
  stop: string;
}

const isCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** where the pictures of a strip are, each as far as it has to be shifted: for an animation without steps in between */
export function filmSteps({ count, columns }: Frames): Keyframe[] {
  const across = Math.min(columns, count);
  const down = Math.ceil(count / columns);
  const steps = Array.from({ length: count }, (_, index) => {
    const x = ((index % columns) / across) * -100;
    const y = (Math.floor(index / columns) / down) * -100;
    return { transform: `translate(${x}%, ${y}%)`, offset: index / count, easing: "steps(1, end)" };
  });
  return [...steps, { ...steps[steps.length - 1], offset: 1 }];
}

/** it plays at once, unless the visitor wants less movement; a press stops it */
export const Film: FunctionComponent<FilmProps> = ({ source, frames, play, stop }) => {
  const strip = useRef<HTMLImageElement>(null);
  const film = useRef<Animation>();
  const [isPlaying, setPlaying] = useState(!isCalm());
  const { count, columns } = frames;

  useLayoutEffect(() => {
    film.current = strip.current?.animate(filmSteps(frames), {
      duration: (count / Math.max(1, frames.fps)) * 1000,
      iterations: Number.POSITIVE_INFINITY,
    });
    return () => film.current?.cancel();
  }, [frames]);
  useLayoutEffect(() => {
    if (isPlaying) {
      film.current?.play();
    } else {
      film.current?.pause();
    }
  }, [isPlaying]);

  return (
    <button
      type="button"
      class="film"
      aria-label={isPlaying ? stop : play}
      title={isPlaying ? stop : play}
      aria-pressed={isPlaying}
      onClick={() => setPlaying(!isPlaying)}
    >
      <img
        ref={strip}
        src={source}
        alt=""
        style={{
          width: `${Math.min(columns, count) * 100}%`,
          height: `${Math.ceil(count / columns) * 100}%`,
        }}
      />
      {!isPlaying && (
        <span class="film__sign">
          <Icon name="play" />
        </span>
      )}
    </button>
  );
};

if (import.meta.env.MODE === "development") {
  Film.displayName = "Film";
}
