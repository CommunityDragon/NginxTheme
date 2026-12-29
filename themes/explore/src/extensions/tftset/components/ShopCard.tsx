// A part of the shop's page: a card with its name, and a number beside it that goes for all of it.
import type { ComponentChildren, FunctionComponent } from "preact";

/** ShopCard's props */
export interface ShopCardProps {
  title: string;
  /** which part it is, for the order on a phone: "odds" */
  part: string;
  aside?: ComponentChildren;
  children: ComponentChildren;
}

/** the name, what is beside it, and the numbers */
export const ShopCard: FunctionComponent<ShopCardProps> = ({ title, part, aside, children }) => (
  <section class={`numbers-card shop-card is-${part}`}>
    <div class="shop-card__header">
      <h3>{title}</h3>
      {aside && <span class="num">{aside}</span>}
    </div>
    {children}
  </section>
);

if (import.meta.env.MODE === "development") {
  ShopCard.displayName = "ShopCard";
}
