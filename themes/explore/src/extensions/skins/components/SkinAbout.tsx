// The story of a skin, and beside it what is special about the few that have more than others.
import type { FunctionComponent } from "preact";
import type { Skin } from "../state/files";
import { langOf } from "../state/library";
import type { SkinsState } from "../state/skins";

/** SkinAbout's props */
export interface SkinAboutProps {
  state: SkinsState;
  skin: Skin;
  /** the forms of a skin have their own */
  text: string;
}

/** nothing for a skin of which the files say nothing */
export const SkinAbout: FunctionComponent<SkinAboutProps> = ({ state, skin, text }) => {
  const { features } = skin;
  if (!text && features.length === 0) {
    return null;
  }
  return (
    <section class="numbers-card skin-about">
      {text && (
        <p class="about-text" lang={langOf(state, text)}>
          {text}
        </p>
      )}
      {features.length > 0 && (
        <ul class="about-text skin-about__features">
          {features.map((feature) => (
            <li key={feature} lang={langOf(state, feature)}>
              {feature}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  SkinAbout.displayName = "SkinAbout";
}
