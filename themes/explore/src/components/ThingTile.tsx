// What is in a tile of an item, a rune, a trait or an augment: its picture, its name and a number beside it.
import type { FunctionComponent } from "preact";

/** what a tile shows */
export interface TileThing {
  name: string;
  icon: string;
  /** a white sign, which needs something dark behind it on a light page too */
  isSign?: boolean;
  /** what it costs, or the champions a trait needs */
  about?: string | number;
}

/** ThingTile's props */
export interface ThingTileProps {
  thing: TileThing;
  /** of the name, when it is not in the page's language */
  lang?: string;
}

/** inside a link or a button with the class "numbers-tile" (styles/number-views.css) */
export const ThingTile: FunctionComponent<ThingTileProps> = ({ thing, lang }) => {
  const { name, icon, isSign, about } = thing;
  return (
    <>
      <img
        src={icon}
        alt=""
        width={40}
        height={40}
        loading="lazy"
        decoding="async"
        class={isSign ? "is-sign" : undefined}
      />
      <span class="numbers-tile__text">
        <span class="numbers-tile__name" lang={lang}>
          {name}
        </span>
        {about ? <span class="numbers-tile__about num">{about}</span> : null}
      </span>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ThingTile.displayName = "ThingTile";
}
