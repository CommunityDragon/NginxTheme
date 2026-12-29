// A video that is loaded when it is started, not before.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";

/** VideoScreen's props */
export interface VideoScreenProps {
  source: string;
  /** the picture in its place until then */
  poster?: string;
  /** what the button says */
  label: string;
  isPlaying: boolean;
  onStart: () => void;
  /** the short ones of the moves are silent, and start again and again */
  isMove?: boolean;
}

/** as large before as after */
export const VideoScreen: FunctionComponent<VideoScreenProps> = (props) => {
  const { source, poster, label, isPlaying, onStart, isMove = false } = props;
  return (
    <div class="video-screen">
      {isPlaying ? (
        <video src={source} autoPlay controls playsInline loop={isMove} muted={isMove} />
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
