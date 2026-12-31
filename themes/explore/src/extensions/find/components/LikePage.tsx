// One of our pictures, and those that look like it.
import type { FunctionComponent } from "preact";
import { isPlace, pictureNamed, placesOf } from "../state/pictures";
import type { FindProps } from "./FindView";
import { LookAlikes } from "./LookAlikes";
import { OurPictureCard } from "./OurPictureCard";

/** LikePage's props */
export interface LikePageProps extends FindProps {
  /** "lol/latest/game/x.png" */
  like: string;
}

/** the picture's card is there at once, its size and its other places come with the answer */
export const LikePage: FunctionComponent<LikePageProps> = ({ t, finder, like }) => {
  const known = finder.asked.value;
  const places = known ? placesOf(known) : [];
  const picture = places.find((place) => isPlace(place, like));
  const others = places.filter((place) => place !== picture);
  return (
    <>
      <OurPictureCard
        t={t}
        picture={{ ...picture, ...pictureNamed(like) }}
        others={others}
        look="is-wide"
      />
      <LookAlikes t={t} finder={finder} title={t("alike")} />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  LikePage.displayName = "LikePage";
}
