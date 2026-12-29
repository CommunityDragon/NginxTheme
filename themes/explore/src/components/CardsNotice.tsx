// What is in the place of cards while there are none to show.
import type { ComponentChildren, FunctionComponent } from "preact";

/** CardsNotice's props */
export interface CardsNoticeProps {
  /** they are on their way: what is read out about it */
  loading?: string;
  /** or why there are none, and what helps */
  children?: ComponentChildren;
}

const CARDS = ["a", "b", "c", "d"];

/** empty cards until the real ones are there */
export const CardsNotice: FunctionComponent<CardsNoticeProps> = ({ loading, children }) => {
  if (loading === undefined) {
    return (
      <div class="empty numbers-notice" role="status">
        {children}
      </div>
    );
  }
  return (
    <div class="numbers-cards" role="status" aria-busy="true" aria-label={loading}>
      {CARDS.map((card) => (
        <div key={card} class="numbers-card numbers-card--empty" />
      ))}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  CardsNotice.displayName = "CardsNotice";
}
