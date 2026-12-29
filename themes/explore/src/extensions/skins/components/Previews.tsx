// The videos of what is special about the abilities of the largest skins.
import type { FunctionComponent } from "preact";
import { VideoScreen } from "../../../components/VideoScreen";
import { fileUrl, pictureOf } from "../../../lib/version-pictures";
import type { Preview } from "../state/files";
import { langOf } from "../state/library";
import type { SkinPageProps } from "./SkinPage";

/** nothing for the many skins without any */
export const Previews: FunctionComponent<SkinPageProps> = (props) => {
  const { t, skin } = props;
  const { previews } = skin;
  if (previews.length === 0) {
    return null;
  }
  return (
    <section class="numbers-group">
      <h3>{t("abilities")}</h3>
      <div class="skin-previews">
        {previews.map((preview) => (
          <PreviewCard key={preview.video ?? preview.name} {...props} preview={preview} />
        ))}
      </div>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  Previews.displayName = "Previews";
}

function PreviewCard({ t, state, skin, preview }: SkinPageProps & { preview: Preview }) {
  const { name, description, icon, video } = preview;
  const { version, playing } = state;
  return (
    <article class="skin-preview">
      {video && (
        <VideoScreen
          source={fileUrl(version, video)}
          poster={pictureOf(version, skin.centered, 320)}
          label={t("play", { name })}
          isPlaying={playing.value === video}
          onStart={() => {
            playing.value = video;
          }}
          isLoop
        />
      )}
      <div class="skin-preview__text">
        {icon && <img src={pictureOf(version, icon, 80)} alt="" width={40} height={40} />}
        <div>
          <h4 lang={langOf(state, name)}>{name}</h4>
          <p class="about-text" lang={langOf(state, description)}>
            {description}
          </p>
        </div>
      </div>
    </article>
  );
}
