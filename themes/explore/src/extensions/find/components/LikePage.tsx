// One of our pictures, and those that look like it.
import type { FunctionComponent } from "preact";
import { pictureNamed } from "../state/pictures";
import type { FindProps } from "./FindView";
import { LookAlikes } from "./LookAlikes";
import { OurPictureCard } from "./OurPictureCard";

/** LikePage's props */
export interface LikePageProps extends FindProps {
  /** "lol/latest/game/x.png" */
  like: string;
}

/** the picture's card is there at once */
export const LikePage: FunctionComponent<LikePageProps> = ({ t, finder, like }) => (
  <>
    <OurPictureCard t={t} picture={pictureNamed(like)} look="is-wide" />
    <LookAlikes t={t} finder={finder} title={t("alike")} />
  </>
);

if (import.meta.env.MODE === "development") {
  LikePage.displayName = "LikePage";
}
