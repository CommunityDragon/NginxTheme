// Champions as small pictures in the colour of their cost.
import type { FunctionComponent } from "preact";
import { COST_COLORS } from "../../../lib/tft-costs";
import type { Champion } from "../state/files";
import { pictureOf } from "../state/lists";
import type { SetState } from "../state/tftset";
import { PageLink } from "./PageLink";

/** Faces' props */
export interface FacesProps {
  state: SetState;
  champions: Champion[];
}

/** every face is a link of its own */
export const Faces: FunctionComponent<FacesProps> = ({ state, champions }) => (
  <div class="champion-faces">
    {champions.map(({ key, name, icon, cost }) => (
      <PageLink key={key} state={state} to={{ kind: "champions", key }} title={name}>
        <img
          src={pictureOf(state.version, icon)}
          alt={name}
          width={34}
          height={34}
          loading="lazy"
          style={{ borderColor: COST_COLORS[cost] }}
        />
      </PageLink>
    ))}
  </div>
);

if (import.meta.env.MODE === "development") {
  Faces.displayName = "Faces";
}
