// The top of a page with a picture: the picture in full beside a card with the facts and the text.
import type { ComponentChildren, FunctionComponent } from "preact";
import type { CardsState } from "../state/cards";
import { fileUrl, pictureOf } from "../state/pictures";

/** ArtPage's props */
export interface ArtPageProps {
  state: CardsState;
  picture: string | null;
  isRound?: boolean;
  /** a line of facts beside it instead of a text */
  isShort?: boolean;
  /** what the picture's link says */
  label: string;
  children: ComponentChildren;
}

/** the picture leads to its file; one that is missing keeps its room */
export const ArtPage: FunctionComponent<ArtPageProps> = (props) => {
  const { state, picture, isRound, isShort, label, children } = props;
  const look = isRound ? "art-page__picture is-round" : "art-page__picture";
  return (
    <div class={isShort ? "art-page is-short" : "art-page"}>
      {picture ? (
        <a class={look} href={fileUrl(state.version, picture)} title={label}>
          <img
            src={pictureOf(state.version, picture, 512)}
            alt=""
            style={{ backgroundImage: `url("${pictureOf(state.version, picture, 320)}")` }}
          />
        </a>
      ) : (
        <div class={look} />
      )}
      <section class="numbers-card">{children}</section>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  ArtPage.displayName = "ArtPage";
}
