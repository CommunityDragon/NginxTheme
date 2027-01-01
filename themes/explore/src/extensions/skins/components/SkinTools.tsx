// What else the site has about a skin: its model, its voice lines and its files.

import type { FunctionComponent } from "preact";
import { hasSkinModels } from "../../../lib/skins";
import { soundsUrl } from "../../../lib/sounds-url";
import type { Form } from "../state/files";
import { formOf, type SkinSplashProps } from "./SkinSplash";

/** the page with a champion in 3D, in the skin or the chroma with this number (extensions/model) */
export const modelUrl = (version: string, champion: string, id: string) =>
  `/${version}/game/data/characters/${champion}/?view=model#skin=${Number(id) % 1000}`;

/** of the form that is picked. The list does not know where the files are: their link has its place already */
export const SkinTools: FunctionComponent<SkinSplashProps> = ({ t, state, skin }) => {
  const { version } = state;
  const { champion } = skin;
  const { id = skin.id, folder }: Partial<Form> = formOf(state, skin);
  return (
    <>
      {hasSkinModels(version) && (
        <a class="chip" href={modelUrl(version, champion, id)}>
          {t("in3d")}
        </a>
      )}
      <a class="chip" href={soundsUrl(version, champion, Number(id))}>
        {t("voice")}
      </a>
      {folder !== null && (
        <a class="chip" href={folder && `/${version}/${folder}`}>
          {t("files")}
        </a>
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  SkinTools.displayName = "SkinTools";
}
