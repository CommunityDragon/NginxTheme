// A champion's constellation as the game shows it: the stars on a picture of the champion, and which one
// opens which. A press goes to the star in the list below.
import type { FunctionComponent } from "preact";
import { useMemo } from "preact/hooks";
import { smallPicture } from "../../../lib/small-picture";
import { fileUrl, pictureOf } from "../../../lib/version-pictures";
import type { CardsState } from "../state/cards";
import type { Champion, Star } from "../state/files";
import { langOf } from "../state/names";
import { isRoundIcon } from "../state/pictures";
import { type Placed, starMap, VIEW } from "../state/star-map";
import { starIcon } from "./stars";

/** StarMap's props */
export interface StarMapProps {
  state: CardsState;
  champion: Champion;
  onPick: (node: number) => void;
}

const share = (part: number) => `${(part * 100).toFixed(2)}%`;

/** the lines are drawn under the stars; those of the picked star stand out */
export const StarMap: FunctionComponent<StarMapProps> = ({ state, champion, onPick }) => {
  const { constellation, background } = champion;
  const map = useMemo(() => starMap(constellation), [constellation]);
  const picked = state.star.value;
  const { left, top, width, height } = map.art;
  const isNear = (line: Placed[]) => line.some(({ star }) => star.node === picked);

  return (
    <div class="star-map" style={{ aspectRatio: `${VIEW.width} / ${VIEW.height}` }}>
      <div class="star-map__sky">
        {background && (
          <img
            class="star-map__champion"
            src={smallPicture(fileUrl(state.version, background), 1024)}
            style={{
              left: share(left),
              top: share(top),
              width: share(width),
              height: share(height),
            }}
            alt=""
            decoding="async"
          />
        )}
      </div>

      <svg aria-hidden="true">
        {map.lines.map((line) => {
          const [from, to] = line;
          return (
            <line
              key={`${from.star.node}-${to.star.node}`}
              class={isNear(line) ? "is-near" : undefined}
              x1={share(from.x)}
              y1={share(from.y)}
              x2={share(to.x)}
              y2={share(to.y)}
            />
          );
        })}
      </svg>

      {map.stars.map(({ star, x, y }) => (
        <button
          key={star.node}
          type="button"
          class={star.star ? "star-node is-power" : "star-node"}
          style={{ left: share(x), top: share(y) }}
          aria-label={star.name}
          aria-pressed={star.node === picked}
          onClick={() => onPick(star.node)}
        >
          <StarPicture state={state} star={star} />
          {/* further left the further right the star is: it never leaves the map */}
          <span
            class="star-node__name"
            lang={langOf(state, star.name)}
            style={{ translate: share(-x) }}
          >
            {star.name}
          </span>
        </button>
      ))}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  StarMap.displayName = "StarMap";
}

/** the picture of what a star gives, and its number when it is a star power */
export function StarPicture({ state, star }: { state: CardsState; star: Star }) {
  const icon = starIcon(state, star);
  const source = pictureOf(state.version, icon, 80);
  return (
    <span class={isRoundIcon(icon) ? "star-picture is-round" : "star-picture"}>
      {source ? <img src={source} alt="" loading="lazy" /> : <i aria-hidden="true">★</i>}
      {star.star && <span class="star-picture__number num">{star.star}</span>}
    </span>
  );
}
