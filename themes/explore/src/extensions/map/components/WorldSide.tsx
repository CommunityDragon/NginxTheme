// In the sheet of the viewer: the maps of the game, and the places on the map that shows, one list at a time.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import type { WorldViewer } from "../state/world/viewer";
import { MapList } from "./MapList";
import { SideList } from "./SideList";

/** WorldSide's props */
export interface WorldSideProps {
  t: Translate;
  viewer: WorldViewer;
}

/** a game without words for its places has one list and no tabs */
export const WorldSide: FunctionComponent<WorldSideProps> = ({ t, viewer }) => {
  const [picked, setPicked] = useState("maps");
  const label = t(viewer.game.texts.filter);
  if (!viewer.game.hasCallouts) {
    return <MapList t={t} viewer={viewer} label={label} isWide={true} />;
  }

  const count = viewer.callouts.value.length;
  const shown = count > 0 ? picked : "maps";
  return (
    <div class="map-side">
      <div class="tabs map-side__tabs" role="group" aria-label={t("lists")}>
        {["maps", "callouts"].map((tab) => (
          <button
            key={tab}
            type="button"
            class={tab === shown ? "on" : ""}
            aria-pressed={tab === shown}
            disabled={tab === "callouts" && count === 0}
            onClick={() => setPicked(tab)}
          >
            {t(tab)}
          </button>
        ))}
      </div>
      {shown === "maps" ? (
        <MapList key="maps" t={t} viewer={viewer} label={label} isWide={true} />
      ) : (
        <CalloutList key={viewer.id.value} t={t} viewer={viewer} />
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  WorldSide.displayName = "WorldSide";
}

/** the words that players have for the places. Both the visitor's and the English one find a place */
function CalloutList({ t, viewer }: WorldSideProps) {
  return (
    <SideList t={t} label={t("filterCallouts")} isLoaded={true}>
      {(fits) =>
        viewer.callouts.value
          .filter(({ name, english = "" }) => fits(name) || fits(english))
          .map((callout) => (
            <button
              key={callout.name}
              type="button"
              class="map-list__row is-text"
              disabled={viewer.status.value !== "ready"}
              onClick={() => viewer.lists.leaveFor(() => viewer.walkTo(callout))}
            >
              <span class="map-list__name" lang={callout.lang}>
                {callout.name}
              </span>
            </button>
          ))
      }
    </SideList>
  );
}
