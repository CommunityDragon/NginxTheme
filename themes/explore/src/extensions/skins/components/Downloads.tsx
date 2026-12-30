// The pictures of a skin and its 3D model as files to keep: each picture is drawn in its own form, and it is saved
// when it is pressed.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { fileUrl, pictureOf } from "../../../lib/version-pictures";
import type { Art } from "../state/files";
import { modelFile } from "../state/patches";
import type { SkinsState } from "../state/skins";

/** Downloads' props */
export interface DownloadsProps {
  t: Translate;
  state: SkinsState;
  art: Art;
  /** of the skin or of its form */
  id: string;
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

/** the narrowest of them */
const LOADING_SCREEN = 308 / 560;

/** those that a skin can have, as wide as they are in the files */
const downloadsOf = ({ splash, centered, tile, loading, loadingOld, borders, animated }: Art) =>
  (
    [
      { id: "art_splash", path: splash, ratio: 1215 / 717 },
      { id: "art_centered", path: centered, ratio: 16 / 9 },
      { id: "art_loading", path: loading, ratio: LOADING_SCREEN },
      { id: "art_loadingOld", path: loadingOld, ratio: LOADING_SCREEN },
      ...borders.map((path) => ({ id: "art_border", path, ratio: LOADING_SCREEN })),
      { id: "art_tile", path: tile, ratio: 1 },
      { id: "art_video", path: animated?.splash, ratio: 1215 / 717, poster: splash },
      { id: "art_videoCentered", path: animated?.centered, ratio: 16 / 9, poster: centered },
    ] satisfies Download[]
  ).filter(({ path }) => path) as (Download & { path: string })[];

/** "Star Guardian Ahri - Loading screen.jpg" */
const fileName = (name: string, title: string, path: string) =>
  `${name} - ${title}${path.slice(path.lastIndexOf("."))}`;

/** they lie in rows of the same height */
export const Downloads: FunctionComponent<DownloadsProps> = ({ t, state, art, id: skin, name }) => (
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
      <ModelFile t={t} state={state} id={skin} name={name} />
    </div>
  </section>
);

/** the model with the animation it stands with, for a page or a program of one's own */
function ModelFile({ t, state, id, name }: Omit<DownloadsProps, "art">) {
  const path = modelFile(state.version, id);
  return path ? (
    <a
      class="skin-file"
      style={{ "--ratio": LOADING_SCREEN }}
      href={fileUrl(state.version, path)}
      download={fileName(name, t("in3d"), path)}
    >
      <span class="skin-file__sign">
        <Icon name="cube" />
      </span>
      <span>{t("in3d")} (.glb)</span>
    </a>
  ) : null;
}

if (import.meta.env.MODE === "development") {
  Downloads.displayName = "Downloads";
}
