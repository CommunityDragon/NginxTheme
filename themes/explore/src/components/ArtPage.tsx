// The top of a page with a picture: the picture in full beside a card with the facts and the text. Its
// styles are in styles/list-views.css.
import type { ComponentChildren, FunctionComponent } from "preact";

/** ArtPage's props */
export interface ArtPageProps {
  /** the file, the picture as large as it shows, and the small one of the list; none when it is missing */
  picture?: { href: string; source: string; small?: string };
  /** classes of the picture: "is-round" for a circle */
  look?: string;
  /** a line of facts beside it instead of a text */
  isShort?: boolean;
  /** what the picture's link says */
  label: string;
  children: ComponentChildren;
}

/** the picture leads to its file; one that is missing keeps its room */
export const ArtPage: FunctionComponent<ArtPageProps> = (props) => {
  const { picture, look, isShort, label, children } = props;
  const classes = look ? `art-page__picture ${look}` : "art-page__picture";
  return (
    <div class={isShort ? "art-page is-short" : "art-page"}>
      {picture ? (
        <a class={classes} href={picture.href} title={label}>
          <img
            src={picture.source}
            alt=""
            style={picture.small && { backgroundImage: `url("${picture.small}")` }}
          />
        </a>
      ) : (
        <div class={classes} />
      )}
      <section class="numbers-card">{children}</section>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  ArtPage.displayName = "ArtPage";
}
