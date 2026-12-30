// What a stage says in a version without any 3D maps.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { StageMessage } from "./StageMessage";

/** NoMaps's props */
export interface NoMapsProps {
  t: Translate;
  /** "lol" */
  game: string;
}

/** says so, and leads to the version that has them */
export const NoMaps: FunctionComponent<NoMapsProps> = ({ t, game }) => (
  <StageMessage text={t("noMaps")}>
    <a class="chip" href={`/${game}/latest/?view=map`}>
      {t("newest")}
    </a>
  </StageMessage>
);

if (import.meta.env.MODE === "development") {
  NoMaps.displayName = "NoMaps";
}
