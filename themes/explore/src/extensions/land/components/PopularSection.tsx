// A game's popular folders: in the sidebar, or under a short row of versions (few)
import type { FunctionComponent } from "preact";
import { t } from "../../../core/i18n";
import type { Game } from "../state/game";
import { PopularFiles } from "./PopularFiles";

/** PopularSection's props */
export interface PopularSectionProps {
  /** the game's root data; missing before a first fetch (or on the main game's root) */
  data?: Game;
  /** the game */
  game: string;
  CD: CDGlobal;
  /** the section's classes */
  class: string;
}

/** a game's popular folders, in the sidebar or under a short row of versions */
export const PopularSection: FunctionComponent<PopularSectionProps> = ({
  data,
  game,
  CD,
  class: className,
}) => (
  <section class={className}>
    <h2>{t("land.popular")}</h2>
    <PopularFiles data={data} game={game} CD={CD} />
  </section>
);

if (import.meta.env.MODE === "development") {
  PopularSection.displayName = "PopularSection";
}
