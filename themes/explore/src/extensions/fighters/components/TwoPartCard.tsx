// A player card of which the files have the background and the figure apart: they lie on each other here.
import type { FunctionComponent } from "preact";
import { pictureOf } from "../../../lib/version-pictures";
import type { PlayerCard } from "../state/files";

/** TwoPartCard's props */
export interface TwoPartCardProps {
  version: string;
  card: PlayerCard;
}

/** as large as each other */
export const TwoPartCard: FunctionComponent<TwoPartCardProps> = ({ version, card }) => (
  <span class="two-part-card">
    {[card.background, card.foreground].map(
      (path) => path && <img key={path} src={pictureOf(version, path, 320)} alt="" />,
    )}
  </span>
);

if (import.meta.env.MODE === "development") {
  TwoPartCard.displayName = "TwoPartCard";
}
