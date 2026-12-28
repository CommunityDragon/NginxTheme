// Two versions of a picture, a sound or a video next to each other.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import type { Compare } from "../state/compare";
import type { Media } from "../state/kinds";

/** MediaPair's props */
export interface MediaPairProps {
  t: Translate;
  compare: Compare;
  media: Media;
}

/** a picture's width and height, once it is there */
type Shape = [width: number, height: number];

/** a version that a patch does not have is left out; two pictures also show where they differ */
export const MediaPair: FunctionComponent<MediaPairProps> = ({ t, compare, media }) => {
  const { before, after, comparison, urlIn } = compare;
  const [shapes, setShapes] = useState<Record<string, Shape>>({});
  const sizes = comparison.value?.sizes ?? {};
  const sides = [
    { version: before.value, size: sizes.before },
    { version: after.value, size: sizes.after },
  ]
    .filter(({ size }) => size !== undefined)
    .map(({ version }) => ({ version, url: urlIn(version) }));
  const isPair = media === "picture" && !comparison.value?.isSame && sides.length === 2;
  const [width, height] = shapes[urlIn(after.value)] ?? [];

  return (
    <div class="compare-media">
      {sides.map(({ version, url }) => (
        <figure key={url} class="compare-card">
          <div class={`compare-media__stage is-${media}`}>
            <MediaPlayer
              url={url}
              media={media}
              onShape={(shape) => setShapes((known) => ({ ...known, [url]: shape }))}
            />
          </div>
          <figcaption>
            <a class="text-link" href={url}>
              {version === "pbe" ? "PBE" : version}
            </a>
            <span class="num">{shapes[url]?.join(" × ")}</span>
          </figcaption>
        </figure>
      ))}
      {isPair && (
        <figure class="compare-card">
          <div class="compare-media__stage is-picture">
            {width && (
              <span class="compare-media__over">
                {sides.map(({ url }) => (
                  <img key={url} src={url} alt="" width={width} height={height} />
                ))}
              </span>
            )}
          </div>
          <figcaption>{t("where")}</figcaption>
        </figure>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  MediaPair.displayName = "MediaPair";
}

/** MediaPlayer's props */
interface MediaPlayerProps {
  url: string;
  media: Media;
  onShape: (shape: Shape) => void;
}

function MediaPlayer({ url, media, onShape }: MediaPlayerProps) {
  if (media === "sound") {
    // biome-ignore lint/a11y/useMediaCaption: the game's sounds come without a text
    return <audio src={url} controls preload="metadata" />;
  }
  if (media === "video") {
    // biome-ignore lint/a11y/useMediaCaption: the game's videos come without a text
    return <video src={url} controls preload="metadata" />;
  }
  return (
    <img
      src={url}
      alt=""
      onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) =>
        onShape([naturalWidth, naturalHeight])
      }
    />
  );
}
