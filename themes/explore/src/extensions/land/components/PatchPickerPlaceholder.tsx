// The main game's patches before a first digest: about this season's tiles and the earlier seasons
import { MAIN } from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { t } from "../../../api";
import { serviceUrl } from "../../../lib/service-url";
import { bars, season } from "../state/placeholders";
import { PlaceholderBar } from "./PlaceholderBar";
import { SpriteIcon } from "./SpriteIcon";
import { TimelinePlaceholder } from "./TimelinePlaceholder";

/** none */
export type PatchPickerPlaceholderProps = Record<string, never>;

/** bars where the main game's patches go */
export const PatchPickerPlaceholder: FunctionComponent<PatchPickerPlaceholderProps> = () => (
  <section class="homegrid__main pick is-placeholder" aria-busy="true" aria-labelledby="pk">
    <header>
      <h2 id="pk">
        <span>
          <PlaceholderBar />
        </span>
      </h2>
      <a class="pick__json" href={serviceUrl("json", `/${MAIN}/`)}>
        <SpriteIcon name="json" class="i sm" />
        JSON
      </a>
    </header>
    <div class="tiles">
      {bars(season(), (i) => (
        <span class="tile" key={i}>
          <b>
            <PlaceholderBar />
          </b>
          <span>
            <PlaceholderBar />
          </span>
        </span>
      ))}
    </div>
    <h3>{t("land.earlier")}</h3>
    {/* the seasons since 2017's (7.x), the first in League's root */}
    <TimelinePlaceholder rows={new Date().getFullYear() - 2017} />
  </section>
);

if (import.meta.env.MODE === "development") {
  PatchPickerPlaceholder.displayName = "PatchPickerPlaceholder";
}
