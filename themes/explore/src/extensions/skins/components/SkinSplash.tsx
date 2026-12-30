// The splash art of a skin as large as the page is wide, or the video of one that moves. It changes in its place
// when another form is picked (SkinForms).
import type { FunctionComponent } from "preact";
import { ArtPage } from "../../../components/ArtPage";
import { VideoScreen } from "../../../components/VideoScreen";
import { partOf } from "../../../lib/list-address";
import { clearPicture, fileUrl, pictureOf } from "../../../lib/version-pictures";
import type { Form, ListedSkin, Skin } from "../state/files";
import type { SkinsState } from "../state/skins";
import type { SkinPageProps, SkinPartProps } from "./SkinPage";

/** SkinSplash's props */
export interface SkinSplashProps extends Omit<SkinPartProps, "skin"> {
  /** as the list has it until everything is there */
  skin: ListedSkin | Skin;
}

/** the picked form, or the skin itself */
export const formOf = <T extends SkinPageProps["skin"]>({ part }: SkinsState, skin: T) =>
  (skin.tiers.find(({ id }) => partOf("form", id) === part.value) ?? skin) as
    | T["tiers"][number]
    | T;

/** the picture leads to its file. That of a form which the list only knows by its number has to wait */
export const SkinSplash: FunctionComponent<SkinSplashProps> = ({ t, state, skin }) => {
  const { version, playing } = state;
  const { name = "", splash, centered, animated }: Partial<Form> = formOf(state, skin);
  const picture = splash ?? centered ?? null;
  const video = animated?.splash;

  return (
    <ArtPage
      shape="is-splash"
      picture={clearPicture(version, picture, 1024)}
      media={
        video && (
          <VideoScreen
            source={fileUrl(version, video)}
            poster={pictureOf(version, picture, 1024)}
            label={t("play", { name })}
            isPlaying={playing.value === video}
            onStart={() => {
              playing.value = video;
            }}
            isLoop
          />
        )
      }
      label={t("fullPicture")}
    />
  );
};

if (import.meta.env.MODE === "development") {
  SkinSplash.displayName = "SkinSplash";
}
