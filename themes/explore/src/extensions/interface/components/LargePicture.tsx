// The picture of a page, large and out of the file itself. One that does not come says so, and can be asked for again.
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { SILENCE_MS } from "../../../lib/fetch-watched";
import type { Picture } from "../state/files";
import type { InterfaceState } from "../state/interface";
import { frameSize } from "../state/pictures";
import { Film } from "./Film";
import { GamePicture } from "./GamePicture";

/** LargePicture's props */
export interface LargePictureProps {
  state: InterfaceState;
  picture: Picture;
  source: string;
}

/** the stage is as wide as this for its height (interface.css) */
const RATIO = 4 / 3;
/** how much a small picture is enlarged, so that its points can be told apart */
const MOST = 8;
/** one that is smaller than this is enlarged on every page, and the others are not */
const SMALL = 320;

/** in the stage of the page; one that comes late still shows */
export const LargePicture: FunctionComponent<LargePictureProps> = ({ state, picture, source }) => {
  const { t } = state;
  const { width, height } = frameSize(picture);
  const [status, setStatus] = useState<"waiting" | "done" | "failed">("waiting");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (status !== "waiting") {
      return undefined;
    }
    const timer = setTimeout(() => setStatus("failed"), SILENCE_MS);
    return () => clearTimeout(timer);
  }, [status]);

  // the browser would wait for the first request again, were the address the same
  const address = attempt > 0 ? `${source}?again=${attempt}` : source;
  function again() {
    setAttempt(attempt + 1);
    setStatus("waiting");
  }

  return (
    <div
      class="large-picture"
      onLoadCapture={() => setStatus("done")}
      onErrorCapture={() => setStatus("failed")}
    >
      <GamePicture
        picture={picture}
        source={address}
        ratio={RATIO}
        most={MOST}
        isSharp={Math.max(width, height) <= SMALL}
      >
        {picture.frames && (
          <Film source={address} frames={picture.frames} play={t("play")} stop={t("stop")} />
        )}
      </GamePicture>
      {status === "failed" && (
        <div class="large-picture__lost" role="status">
          <p>{t("failed")}</p>
          <button type="button" class="btn" onClick={again}>
            {t("again")}
          </button>
        </div>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  LargePicture.displayName = "LargePicture";
}
