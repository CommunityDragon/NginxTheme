// What is in a tile of an item, a rune, a trait or an augment: its picture, its name and a number beside it.
import type { FunctionComponent } from "preact";

/** what a tile shows */
export interface TileThing {
  name: string;
  icon: string;
  /** the picture's class: "is-sign" for a white sign, which needs something dark behind it */
  look?: string;
  /** what it costs, or a line under the name in a tile with the class "is-two-line" */
  about?: string | number;
  /** a colour around the picture */
  ring?: string;
}

/** ThingTile's props */
export interface ThingTileProps {
  thing: TileThing;
  /** of the name, when it is not in the page's language */
  lang?: string;
}

/** inside a link or a button with the class "numbers-tile" (styles/number-views.css) */
export const ThingTile: FunctionComponent<ThingTileProps> = ({ thing, lang }) => {
  const { name, icon, look, about, ring } = thing;
  return (
    <>
      <img
        src={icon}
        alt=""
        width={40}
        height={40}
        loading="lazy"
        decoding="async"
        class={look}
        style={ring && { boxShadow: `0 0 0 2px var(--bg), 0 0 0 4px ${ring}` }}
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
