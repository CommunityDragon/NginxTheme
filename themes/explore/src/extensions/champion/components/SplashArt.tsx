// The splash of the picked skin, at the top of the champion's card. The one before stays until the next is there.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";

export interface SplashArtProps {
  src: string;
}

export const SplashArt: FunctionComponent<SplashArtProps> = ({ src }) => {
  const [shown, setShown] = useState<string[]>([]);
  const pictures = [...new Set([...shown, src])];
  return (
    <div class="champion-card__art">
      {pictures.map((url) => (
        <img
          key={url}
          class={shown.includes(url) ? "" : "is-coming"}
          src={url}
          alt=""
          decoding="async"
          onLoad={() =>
            setShown((before) => [...before.filter((one) => one !== url).slice(-1), url])
          }
        />
      ))}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  SplashArt.displayName = "SplashArt";
}
