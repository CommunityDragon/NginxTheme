// What something was and what it is now, with an arrow between them. Its styles are in
// styles/change-rows.css, and the dl around the rows is the page's.
import type { ComponentChildren, FunctionComponent } from "preact";

/** BeforeAfter's props */
export interface BeforeAfterProps {
  label: ComponentChildren;
  from: ComponentChildren;
  to: ComponentChildren;
  /** the arrow, read out: "is now" */
  arrow: string;
}

/** one row */
export const BeforeAfter: FunctionComponent<BeforeAfterProps> = ({ label, from, to, arrow }) => (
  <div class="change">
    <dt>{label}</dt>
    <dd>
      <span class="change__old num">{from}</span>
      <svg class="i sm change__arrow" viewBox="0 0 24 24" role="img" aria-label={arrow}>
        <path d="M5 12h14M13 6l6 6-6 6" />
      </svg>
      <span class="change__new num">{to}</span>
    </dd>
  </div>
);

if (import.meta.env.MODE === "development") {
  BeforeAfter.displayName = "BeforeAfter";
}
