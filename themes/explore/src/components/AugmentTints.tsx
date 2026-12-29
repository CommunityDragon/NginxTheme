// The colours of the signs of Teamfight Tactics' augments, as filters: the files have a sign in red and
// its glow in blue, for the game to colour by tier. A picture with the class of augmentLook() takes the
// filter of its tier (styles/augment-tints.css), on a page that has <AugmentTints /> too.
import type { FunctionComponent } from "preact";

/** the sign's red, green and blue from 0 to 1, and what is behind it */
const TINTS = {
  silver: { sign: [0.86, 0.91, 0.96], back: "#262b32" },
  gold: { sign: [1, 0.82, 0.38], back: "#35290f" },
  prismatic: { sign: [0.93, 0.7, 1], back: "#2d2342" },
};

const GLOW = 0.4;

/** the class of an augment's picture */
export const augmentLook = (tier?: string | null) =>
  `augment-sign is-${tier && tier in TINTS ? tier : "silver"}`;

/** draws nothing */
export const AugmentTints: FunctionComponent = () => (
  <svg class="augment-tints" width={0} height={0} aria-hidden="true">
    {Object.entries(TINTS).map(([tier, { sign, back }]) => (
      <filter
        key={tier}
        id={`tint-${tier}`}
        x="0"
        y="0"
        width="1"
        height="1"
        color-interpolation-filters="sRGB"
      >
        <feFlood flood-color={back} result="back" />
        <feColorMatrix
          in="SourceGraphic"
          values={`${sign.map((part) => `0 0 0 0 ${part}`).join(" ")} 1 0 ${GLOW} 0 0`}
          result="sign"
        />
        <feMerge>
          <feMergeNode in="back" />
          <feMergeNode in="sign" />
        </feMerge>
      </filter>
    ))}
  </svg>
);

if (import.meta.env.MODE === "development") {
  AugmentTints.displayName = "AugmentTints";
}
