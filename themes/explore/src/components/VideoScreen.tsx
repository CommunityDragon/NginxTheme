// A video that is loaded when it is started, not before. Its styles are in styles/video-screen.css.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { t } from "../api";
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

/** as large before as after; one that this browser cannot play is offered as a file */
export const VideoScreen: FunctionComponent<VideoScreenProps> = (props) => {
  const { source, poster, label, isPlaying, onStart, isLoop = false } = props;
  const [failed, setFailed] = useState("");
  if (isPlaying && failed === source) {
    return (
      <div class="video-screen">
        <div class="video-screen__failed" role="alert">
          <p>{t("details.noVideo")}</p>
          <a class="text-link" href={source} download="">
            {t("details.download")}
          </a>
        </div>
      </div>
    );
  }

  return (
    <div class="video-screen">
      {isPlaying ? (
        <video
          src={source}
          autoPlay
          controls
          playsInline
          loop={isLoop}
          muted={isLoop}
          onError={() => setFailed(source)}
        />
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
