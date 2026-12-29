// The pictures of a skin as files to keep: each is drawn in its own form and is saved when it is pressed.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { fileUrl, pictureOf } from "../../../lib/version-pictures";
import type { Art } from "../state/files";
import type { SkinsState } from "../state/skins";

/** Downloads' props */
export interface DownloadsProps {
  t: Translate;
  state: SkinsState;
  art: Art;
  /** what the files are called with: "Star Guardian Ahri" */
  name: string;
}

interface Download {
  /** the key of its name */
  id: string;
  path: string | null | undefined;
  /** how wide it is for its height */
  ratio: number;
  /** none for a video, which has the picture that it starts with */
  poster?: string | null;
}

/** those that a skin can have, as wide as they are in the files */
const downloadsOf = ({ splash, centered, tile, loading, loadingOld, borders, animated }: Art) =>
  (
    [
      { id: "art_splash", path: splash, ratio: 1215 / 717 },
      { id: "art_centered", path: centered, ratio: 16 / 9 },
      { id: "art_loading", path: loading, ratio: 308 / 560 },
      { id: "art_loadingOld", path: loadingOld, ratio: 308 / 560 },
      ...borders.map((path) => ({ id: "art_border", path, ratio: 308 / 560 })),
      { id: "art_tile", path: tile, ratio: 1 },
      { id: "art_video", path: animated?.splash, ratio: 1215 / 717, poster: splash },
      { id: "art_videoCentered", path: animated?.centered, ratio: 16 / 9, poster: centered },
    ] satisfies Download[]
  ).filter(({ path }) => path) as (Download & { path: string })[];

/** "Star Guardian Ahri - Loading screen.jpg" */
const fileName = (name: string, title: string, path: string) =>
  `${name} - ${title}${path.slice(path.lastIndexOf("."))}`;

/** they lie in rows of the same height */
export const Downloads: FunctionComponent<DownloadsProps> = ({ t, state, art, name }) => (
  <section class="numbers-group">
    <h3>{t("download")}</h3>
    <div class="skin-files">
      {downloadsOf(art).map(({ id, path, ratio, poster }) => (
        <a
          key={path}
          class="skin-file"
          style={{ "--ratio": ratio }}
          href={fileUrl(state.version, path)}
          download={fileName(name, t(id), path)}
        >
          <img src={pictureOf(state.version, poster ?? path, 320)} alt="" loading="lazy" />
          <span>{t(id)}</span>
        </a>
      ))}
    </div>
  </section>
);

if (import.meta.env.MODE === "development") {
  Downloads.displayName = "Downloads";
}
