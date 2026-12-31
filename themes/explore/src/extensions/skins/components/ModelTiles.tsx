// The 3D model of a skin as files to keep: one that stands, and one with all of its animations. An older patch has
// models without bones, and says so.
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { FileTile, fileNameOf } from "../../../components/FileTile";
import type { Translate } from "../../../lib/dict";
import { fileUrl } from "../../../lib/version-pictures";
import { hasBones } from "../state/bones";

/** ModelTiles' props */
export interface ModelTilesProps {
  t: Translate;
  version: string;
  /** the model's file, and the folder of the skin's files if the lists know it */
  path: string;
  folder: string | null;
  /** what the files are called with */
  name: string;
  /** how wide a tile is for its height */
  ratio: number;
}

/** two of them, or one with a note as large as the other: what comes takes the place of the empty ones */
export const ModelTiles: FunctionComponent<ModelTilesProps> = (props) => {
  const { t, version, path, folder, name, ratio } = props;
  const { isKnown, isMovable } = useBones(version, folder);
  if (!isKnown) {
    return [0, 1].map((place) => <EmptyTile key={place} ratio={ratio} />);
  }

  const tileOf = (title: string, query = "") => (
    <FileTile
      key={title}
      href={fileUrl(version, path) + query}
      fileName={fileNameOf(name, title, path)}
      title={title}
      ratio={ratio}
    />
  );
  if (isMovable === undefined) {
    return tileOf(t("in3d"));
  }
  return isMovable ? (
    [tileOf(t("in3dStanding")), tileOf(t("in3dAnimated"), "?animations=all")]
  ) : (
    <>
      {tileOf(t("in3dBare"))}
      <p class="model-note hint" style={{ "--ratio": ratio }}>
        {t("noBones")}
      </p>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ModelTiles.displayName = "ModelTiles";
}

/** as large as a tile */
const EmptyTile = ({ ratio }: Pick<ModelTilesProps, "ratio">) => (
  <span class="file-tile" style={{ "--ratio": ratio }} aria-busy>
    <span class="file-tile__sign" />
    <span />
  </span>
);

interface Bones {
  isKnown: boolean;
  /** undefined when nothing says it */
  isMovable?: boolean;
}

function useBones(version: string, folder: ModelTilesProps["folder"]): Bones {
  const [bones, setBones] = useState<Bones>({ isKnown: !folder });
  useEffect(() => {
    if (!folder) {
      setBones({ isKnown: true });
      return undefined;
    }
    const gone = new AbortController();
    hasBones(version, folder, gone.signal)
      // the model is there without an answer too
      .catch(() => undefined)
      .then((isMovable) => {
        if (!gone.signal.aborted) {
          setBones({ isKnown: true, isMovable });
        }
      });
    return () => gone.abort();
  }, [version, folder]);
  return bones;
}
