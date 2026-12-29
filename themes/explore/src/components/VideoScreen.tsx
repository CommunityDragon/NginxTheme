// A video that is loaded when it is started, not before. Its styles are in styles/video-screen.css.
import type { FunctionComponent } from "preact";
import { Icon } from "./Icon";

/** VideoScreen's props */
export interface VideoScreenProps {
  source: string;
  /** the picture in its place until then */
  poster?: string;
  /** what the button says */
  label: string;
  isPlaying: boolean;
  onStart: () => void;
  /** a short one without sound, which starts again and again */
  isLoop?: boolean;
}

/** as large before as after */
export const VideoScreen: FunctionComponent<VideoScreenProps> = (props) => {
  const { source, poster, label, isPlaying, onStart, isLoop = false } = props;
  return (
    <div class="video-screen">
      {isPlaying ? (
        <video src={source} autoPlay controls playsInline loop={isLoop} muted={isLoop} />
      ) : (
        <button type="button" aria-label={label} title={label} onClick={onStart}>
          {poster && <img src={poster} alt="" />}
          <span class="video-screen__play">
            <Icon name="play" />
          </span>
        </button>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  VideoScreen.displayName = "VideoScreen";
}
