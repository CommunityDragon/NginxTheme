// The splash art of a skin as large as the page is wide, or the video of one that moves. A skin with several
// forms has them below to choose from, and the picture changes in its place.
import type { FunctionComponent } from "preact";
import { ArtPage } from "../../../components/ArtPage";
import { VideoScreen } from "../../../components/VideoScreen";
import { partOf } from "../../../lib/list-address";
import { clearPicture, fileUrl, pictureOf } from "../../../lib/version-pictures";
import type { Form, Skin } from "../state/files";
import { langOf } from "../state/library";
import type { SkinsState } from "../state/skins";
import type { SkinPageProps } from "./SkinPage";

/** the picked form, or the skin itself */
export const formOf = ({ part }: SkinsState, skin: Skin): Form | Skin =>
  skin.tiers.find(({ id }) => partOf("form", id) === part.value) ?? skin;

/** the picture leads to its file */
export const SkinSplash: FunctionComponent<SkinPageProps> = ({ t, state, skin }) => {
  const { version, playing } = state;
  const { name, splash, centered, animated } = formOf(state, skin);
  const picture = splash ?? centered;
  const video = animated?.splash;

  return (
    <>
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
      <Forms t={t} state={state} skin={skin} />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  SkinSplash.displayName = "SkinSplash";
}

function Forms({ t, state, skin }: SkinPageProps) {
  const { tiers } = skin;
  if (tiers.length < 2) {
    return null;
  }

  const shown = formOf(state, skin);
  return (
    <div class="skin-forms" role="group" aria-label={t("forms")}>
      {tiers.map((form) => (
        <button
          key={form.id}
          type="button"
          class="skin-form"
          aria-pressed={form.id === shown.id}
          lang={langOf(state, form.shortName)}
          onClick={() => state.pickPart(form.id === skin.id ? "" : partOf("form", form.id))}
        >
          <img src={pictureOf(state.version, form.tile, 80)} alt="" width={44} height={44} />
          <span>{form.shortName || form.name}</span>
        </button>
      ))}
    </div>
  );
}
