// What a tile shows of a picture and of a screen, and how it stands in its row.
import { ArtTile, TILE, type TileShape, tileHeight } from "../../../components/ArtTile";
import type { ShelfLayout } from "../../../components/ShelfRows";
import { interfaceFile } from "../../../lib/interface-url";
import { type Side, smallPicture } from "../../../lib/small-picture";
import type { Kind } from "../state/address";
import type { Listed, ListedScreen, Picture } from "../state/files";
import type { InterfaceState } from "../state/interface";
import { frameSize } from "../state/pictures";
import { GamePicture } from "./GamePicture";

const SMALL: TileShape = { width: 108, ratio: 1, look: "art-tile is-square" };

const SHAPES: Record<Kind, TileShape> = { pictures: SMALL, screens: TILE };

/** the names are the makers' own words, on every page */
export const NAMES_IN = window.CD.lang.startsWith("en") ? undefined : "en";

/** a tiny picture is shown at twice its size */
const MOST = 2;
const SIDES: Side[] = [80, 160, 320, 512];

/** "64 × 64" */
export const sizeOf = (width: number, height: number) => {
  const inWords = (length: number) => Math.round(length).toLocaleString(window.CD.lang);
  return `${inWords(width)} × ${inWords(height)}`;
};

/** the smallest of the server's pictures that looks as good as the file in a tile */
function sideFor(picture: Picture): Side {
  const { width, height } = frameSize(picture);
  const shown = Math.min(1, (SMALL.width * window.devicePixelRatio) / Math.max(width, height));
  const shorter = Math.min(picture.width, picture.height);
  return SIDES.find((side) => side >= shorter * shown) ?? 512;
}

function PictureTile({ state, picture }: { state: InterfaceState; picture: Picture }) {
  const { width, height } = frameSize(picture);
  const file = interfaceFile(state.folder, `${picture.id}.png`);
  return (
    <>
      <span class="art-tile__picture is-checked">
        <GamePicture
          picture={picture}
          source={smallPicture(file, sideFor(picture))}
          ratio={1 / SMALL.ratio}
          most={MOST}
        />
        {picture.frames && (
          <span class="art-tile__badge is-count num">×{picture.frames.count}</span>
        )}
      </span>
      <span class="art-tile__text">
        <b lang={NAMES_IN}>{picture.name}</b>
        <span class="art-tile__about num">{sizeOf(width, height)}</span>
      </span>
    </>
  );
}

function ScreenTile({ state, screen }: { state: InterfaceState; screen: ListedScreen }) {
  const { t, folder } = state;
  const { name, picture, elements } = screen;
  return (
    <ArtTile
      thing={{
        name,
        lang: NAMES_IN,
        source: picture && smallPicture(interfaceFile(folder, `${picture}.png`), 160),
        word: picture ? undefined : t("noPicture"),
        look: picture ? "is-checked" : undefined,
        about: <span>{t("partsIn", { n: elements.toLocaleString(window.CD.lang) })}</span>,
      }}
    />
  );
}

/** how the things of a list stand in their rows */
export function layoutOf(state: InterfaceState, kind: Kind): ShelfLayout<Listed> {
  const shape = SHAPES[kind];
  return {
    look: shape.look,
    columnWidth: shape.width,
    rowHeight: (width) => tileHeight(shape, width),
    inside(listed) {
      if (!listed) {
        return <ArtTile />;
      }
      return listed.kind === "pictures" ? (
        <PictureTile state={state} picture={listed.thing} />
      ) : (
        <ScreenTile state={state} screen={listed.thing} />
      );
    },
  };
}
