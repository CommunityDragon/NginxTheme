// Stands in for the files until the first answer is in, as high as they usually are.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";

/** Placeholder's props */
export interface PlaceholderProps {
  /** the extension's strings */
  t: Translate;
}

const CARDS = ["a", "b", "c", "d"];

/** empty cards under "Searching" */
export const Placeholder: FunctionComponent<PlaceholderProps> = ({ t }) => (
  <div class="inside-found" aria-busy="true">
    <p class="inside-found__count" role="status">
      {t("searching")}
    </p>
    {CARDS.map((card) => (
      <div key={card} class="inside-file inside-file--empty" />
    ))}
  </div>
);

if (import.meta.env.MODE === "development") {
  Placeholder.displayName = "Placeholder";
}
