// The top of a page with a picture: the picture in full beside a card with the facts and the text. Its
// styles are in styles/list-views.css.
import type { ComponentChildren, FunctionComponent } from "preact";
import { t } from "../api";
import { similarUrl } from "../lib/find-url";
import { Icon } from "./Icon";

/** ArtPage's props */
export interface ArtPageProps {
  /** the file, the picture as large as it shows, and the small one of the list; none when it is missing */
  picture?: { href: string; source: string; small?: string };
  /** in place of the picture: a video, or a picture that moves */
  media?: ComponentChildren;
  /** classes of the picture: "is-round" for a circle */
  look?: string;
  /** classes of the whole: "is-short" for a line of facts beside the picture instead of a text, "is-square",
   *  "is-video" and "is-banner" for a picture of that form */
  shape?: string;
  /** what the picture's link says */
  label: string;
  /** none when there is nothing to say about it */
  children?: ComponentChildren;
}

/** the picture leads to its file, and the link on it to others like it; one that is missing keeps its room */
export const ArtPage: FunctionComponent<ArtPageProps> = (props) => {
  const { picture, media, look, shape, children } = props;
  const similar = picture && !media ? similarUrl(picture.href) : "";
  const classes = look ? `art-page__picture ${look}` : "art-page__picture";
  return (
    <div class={shape ? `art-page ${shape}` : "art-page"}>
      {media ? <div class={classes}>{media}</div> : <Picture {...props} class={classes} />}
      {children && <section class="numbers-card">{children}</section>}
      {similar && (
        <a class="art-page__similar" href={similar} aria-label={t("pictures.similar")}>
          <Icon name="scan" class="sm" />
          <span>{t("pictures.similar")}</span>
        </a>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  ArtPage.displayName = "ArtPage";
}

function Picture({ picture, label, class: classes }: ArtPageProps & { class: string }) {
  if (!picture) {
    return <div class={classes} />;
  }
  return (
    <a class={classes} href={picture.href} title={label}>
      <img
        src={picture.source}
        alt=""
        style={picture.small && { backgroundImage: `url("${picture.small}")` }}
      />
    </a>
  );
}
