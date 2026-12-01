// One of the team's traits: its hexagon in the reached tier's colour, the team's count of it, and
// its breakpoints with the reached one bold. A trait below its first breakpoint is dimmed.
import type { FunctionComponent } from "preact";
import { t } from "../../../core/i18n";
import { gameUrl } from "../../../lib/game-data";
import { STYLE_COLORS } from "../state/colors";
import type { Trait } from "../state/team";

/** TraitRow's props */
export interface TraitRowProps {
  /** the page's patch ("" outside one) */
  patch: string;
  /** the trait, counted over the team */
  trait: Trait;
}

/** one of the team's traits with its breakpoints */
export const TraitRow: FunctionComponent<TraitRowProps> = ({ patch, trait }) => {
  const isActive = trait.level >= 0;
  // mobile.css clips the trait's name on phones (.trait-row .trait-row__text span)
  return (
    <div
      class={`trait-row${isActive ? "" : " is-inactive"}`}
      style={{
        "--tc": isActive ? STYLE_COLORS[trait.style] || "#888" : "transparent",
      }}
      title={tierTitle(trait)}
    >
      <span class="trait-row__hex">
        <img src={gameUrl(patch, trait.icon)} alt="" />
      </span>
      <b class="num">{trait.count}</b>
      <div class="trait-row__text">
        <span>{trait.name}</span>
        <small class="num">
          {trait.breakpoints.map((breakpoint, i) => (
            <em class={i === trait.level ? "is-reached" : ""}>{breakpoint}</em>
          ))}
        </small>
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  TraitRow.displayName = "TraitRow";
}

/** the reached tier's name ("" for a style without a colour); "not active" below the first
 *  breakpoint */
function tierTitle(trait: Trait) {
  if (trait.level < 0) {
    return t("tftplan.off");
  }
  return STYLE_COLORS[trait.style] ? t(`tftplan.style.${trait.style}`) : "";
}
