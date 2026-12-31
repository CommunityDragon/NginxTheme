// The forms of a skin to choose from: the picture above changes in its place.
import type { FunctionComponent } from "preact";
import { partOf } from "../../../lib/list-address";
import { pictureOf } from "../../../lib/version-pictures";
import { langOf } from "../state/library";
import type { SkinPartProps } from "./SkinPage";
import { formOf } from "./SkinSplash";

/** nothing for a skin with only one */
export const SkinForms: FunctionComponent<SkinPartProps> = ({ t, state, skin }) => {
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
};

if (import.meta.env.MODE === "development") {
  SkinForms.displayName = "SkinForms";
}
