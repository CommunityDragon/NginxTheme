// One picture: large, with its size, the ways to take it along, the sheet it is from and the screens that show it.
import type { FunctionComponent } from "preact";
import { t as siteText } from "../../../api";
import { CopyButton } from "../../../components/CopyButton";
import { ListHeader } from "../../../components/ListHeader";
import { StatGrid } from "../../../components/StatGrid";
import { ThingId } from "../../../components/ThingId";
import { TileShelf } from "../../../components/TileShelf";
import { similarUrl } from "../../../lib/find-url";
import { interfaceFile } from "../../../lib/interface-url";
import type { Listed, Picture } from "../state/files";
import type { InterfaceState } from "../state/interface";
import { aboutThing } from "../state/lists";
import { frameSize } from "../state/pictures";
import { LargePicture } from "./LargePicture";
import { SlicedFrame } from "./SlicedFrame";
import { layoutOf, NAMES_IN, sizeOf } from "./tiles";

/** PicturePage's props */
export interface PicturePageProps {
  state: InterfaceState;
  /** undefined while the list is on its way */
  listed?: Listed & { kind: "pictures" };
}

/** where a sheet has hundreds of pictures */
const MOST_ROWS = 2;

/** as high before the list is there */
export const PicturePage: FunctionComponent<PicturePageProps> = ({ state, listed }) => {
  const { t, folder } = state;
  const picture = listed?.thing;
  return (
    <>
      <ListHeader
        state={state}
        label={t("pictures")}
        isPlain
        headOf={({ thing: { name } }) => ({ name, lang: NAMES_IN })}
        isLong
        file={{ href: interfaceFile(folder, "pictures.json"), title: t("file") }}
      >
        {picture && aboutThing(t, picture, state.before.value)}
      </ListHeader>
      <div class="picture-page">
        <div class="picture-page__stage is-checked">
          {picture && (
            <LargePicture
              key={picture.id}
              state={state}
              picture={picture}
              source={fileUrl({ state, picture })}
            />
          )}
        </div>
        <section class="numbers-card picture-page__facts">
          {picture && <Facts state={state} picture={picture} />}
        </section>
      </div>
      {picture ? <Rest state={state} picture={picture} /> : <div class="page-rest" aria-busy />}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  PicturePage.displayName = "PicturePage";
}

/** a picture that is there, with the page's state */
interface PictureProps {
  state: InterfaceState;
  picture: Picture;
}

const fileUrl = ({ state, picture }: PictureProps) =>
  interfaceFile(state.folder, `${picture.id}.png`);

function Facts({ state, picture }: PictureProps) {
  const { t } = state;
  const { id, frames, box, sheet } = picture;
  const { width, height } = frameSize(picture);
  const url = fileUrl({ state, picture });
  const similar = similarUrl(url);
  const stats = [{ id: "size", name: t("size"), value: sizeOf(width, height) }];
  if (frames) {
    stats.push(
      { id: "count", name: t("frames"), value: String(frames.count) },
      { id: "fps", name: t("fps"), value: String(frames.fps) },
    );
  }

  const folder = sheet.slice(0, sheet.lastIndexOf("/") + 1);
  const sheetName = sheet.slice(folder.length);
  return (
    <>
      <StatGrid stats={stats} />
      <div class="picture-page__ways">
        <a class="btn primary" href={url} download={`${id.slice(id.lastIndexOf("/") + 1)}.png`}>
          {t("save")}
        </a>
        <CopyButton text={new URL(url, location.href).href} label={t("copyAddress")} />
        {similar && (
          <a class="btn" href={similar}>
            {siteText("pictures.similar")}
          </a>
        )}
      </div>
      <dl class="picture-page__sheet">
        <dt>{t("sheet")}</dt>
        <dd>
          <a
            class="owner-link"
            href={`/${state.folder}/${folder}#f=${encodeURIComponent(sheetName)}`}
          >
            {sheetName}
          </a>
          {box && (
            <span class="num">
              {t("onSheet", { x: box[0], y: box[1], size: sizeOf(box[2], box[3]) })}
            </span>
          )}
        </dd>
      </dl>
    </>
  );
}

/** the last folder of an id is the name of the sheet: a list of all that is on it */
const sheetWord = (id: string) => id.split("/").at(-2) ?? "";

function Rest({ state, picture }: PictureProps) {
  const { t, byId, lists } = state;
  const screens = picture.screens.flatMap((id): Listed[] => {
    const thing = byId.screens.value.get(id);
    return thing ? [{ kind: "screens", thing }] : [];
  });
  const beside = lists.pictures.value
    .filter(({ sheet, id }) => sheet === picture.sheet && id !== picture.id)
    .map((thing): Listed => ({ kind: "pictures", thing }));

  return (
    <>
      {picture.slices && (
        <section class="numbers-group">
          <h3>{t("slices")}</h3>
          <SlicedFrame
            source={fileUrl({ state, picture })}
            slices={picture.slices}
            size={[picture.width, picture.height]}
          />
          <p class="hint">{t("slicesHint")}</p>
        </section>
      )}
      {state.loaded.value.has("screens") ? (
        <>
          <TileShelf
            state={state}
            title={t("shownOn")}
            things={screens}
            layout={layoutOf(state, "screens")}
          />
          <TileShelf
            state={state}
            title={t("sameSheet")}
            to={{
              kind: "pictures",
              key: "",
              filters: picture.game === "tft" && state.game === "lol" ? { game: ["tft"] } : {},
              text: sheetWord(picture.id),
            }}
            things={beside}
            layout={layoutOf(state, "pictures")}
            mostRows={MOST_ROWS}
          />
          <ThingId id={picture.id} copy={t("copyId")} />
        </>
      ) : (
        <div class="page-rest" aria-busy />
      )}
    </>
  );
}
