// The levels of a skin of which the files say something: what is new, or how the weapon looks then.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { fileUrl, pictureOf } from "../../../lib/version-pictures";
import type { AgentsState } from "../state/agents";
import type { Level, Skin } from "../state/files";
import { langOf } from "../state/library";

/** SkinLevels' props */
export interface SkinLevelsProps {
  t: Translate;
  state: AgentsState;
  skin: Skin;
}

/** nothing for the many skins whose levels only have a number */
export const SkinLevels: FunctionComponent<SkinLevelsProps> = ({ t, state, skin }) => {
  const { levels, picture } = skin;
  const isTold = (level: Level) =>
    level.description !== "" || (level.picture !== null && level.picture !== picture);
  const told = levels.filter(isTold);
  if (told.length === 0) {
    return null;
  }

  return (
    <section class="numbers-group">
      <h3>{t("levels")}</h3>
      <div class="skin-levels">
        {told.map((level) => (
          <LevelCard key={level.id} t={t} state={state} level={level} />
        ))}
      </div>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  SkinLevels.displayName = "SkinLevels";
}

function LevelCard({ t, state, level }: Omit<SkinLevelsProps, "skin"> & { level: Level }) {
  const { picture, description } = level;
  return (
    <article class="numbers-card skin-level">
      {picture && (
        <a
          class="skin-level__picture"
          href={fileUrl(state.version, picture)}
          title={t("fullPicture")}
        >
          <img src={pictureOf(state.version, picture, 320)} alt="" loading="lazy" />
        </a>
      )}
      <div>
        <h4>{t("level", { n: level.level })}</h4>
        {description && (
          <p class="about-text" lang={langOf(state, description)}>
            {description}
          </p>
        )}
      </div>
    </article>
  );
}
