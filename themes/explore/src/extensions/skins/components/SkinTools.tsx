// What else the site has about a skin: its model, its voice lines and its files.
import type { FunctionComponent } from "preact";
import { soundsUrl } from "../../../lib/sounds-url";
import { hasModels } from "../state/patches";
import type { SkinPageProps } from "./SkinPage";
import { formOf } from "./SkinSplash";

/** the page with a champion in 3D, in the skin or the chroma with this number (extensions/model) */
export const modelUrl = (version: string, champion: string, id: string) =>
  `/${version}/game/data/characters/${champion}/?view=model#skin=${Number(id) % 1000}`;

/** of the form that is picked */
export const SkinTools: FunctionComponent<SkinPageProps> = ({ t, state, skin }) => {
  const { version } = state;
  const { champion } = skin;
  const { id, folder } = formOf(state, skin);
  return (
    <>
      {hasModels(version) && (
        <a class="chip" href={modelUrl(version, champion, id)}>
          {t("in3d")}
        </a>
      )}
      <a class="chip" href={soundsUrl(version, champion, Number(id))}>
        {t("voice")}
      </a>
      {folder && (
        <a class="chip" href={`/${version}/${folder}`}>
          {t("files")}
        </a>
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  SkinTools.displayName = "SkinTools";
}
