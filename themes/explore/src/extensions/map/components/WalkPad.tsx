// What takes the keys, the mouse and the fingers when walking. On a touch screen it shows where the finger
// that walks goes: in the corner until one is down, and then under it.
import type { FunctionComponent, RefObject } from "preact";
import type { Translate } from "../../../lib/dict";
import type { WorldViewer } from "../state/world/viewer";
import { STICK } from "../state/world/walk";

/** WalkPad's props */
export interface WalkPadProps {
  t: Translate;
  viewer: WorldViewer;
  pad: RefObject<HTMLDivElement>;
}

/** over the whole stage; state/world/walk.ts listens on it */
export const WalkPad: FunctionComponent<WalkPadProps> = ({ t, viewer, pad }) => {
  const isWalking = viewer.isWalking.value;
  return (
    <div
      ref={pad}
      class="map-walk"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: it is walked with, as an application's stage is
      tabIndex={0}
      role="application"
      aria-label={t("pad", { name: viewer.name.value })}
      hidden={!isWalking}
    >
      <Stick viewer={viewer} />
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  WalkPad.displayName = "WalkPad";
}

function Stick({ viewer }: Pick<WalkPadProps, "viewer">) {
  const stick = viewer.stick.value;
  const place = stick && { left: stick.left, top: stick.top, bottom: "auto" };
  const thumb = stick && { transform: `translate(${stick.x * STICK}px, ${stick.y * STICK}px)` };
  return (
    <span class={`map-walk__stick${stick ? " is-held" : ""}`} style={place} aria-hidden="true">
      <span style={thumb} />
    </span>
  );
}
