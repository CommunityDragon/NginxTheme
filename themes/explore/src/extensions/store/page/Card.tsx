// A card of the list: an extension's icon, name and one line about it, and the button to add it.
import type { FunctionComponent } from "preact";
import type { PageExt } from "../../../api";
import { ExtensionIcon } from "../components/ExtensionIcon";
import { goByClick, storePageUrl } from "../state/address";
import { type Entry, textIn } from "../state/entry";
import { AddButton } from "./AddButton";

export interface CardProps {
  ext: PageExt;
  entry: Entry;
}

export const Card: FunctionComponent<CardProps> = ({ ext, entry }) => (
  <article class="store-card">
    <ExtensionIcon entry={entry} size={44} />
    <div>
      <h3>
        <a href={storePageUrl({ id: entry.id })} onClick={goByClick({ id: entry.id })}>
          {textIn(entry.name)}
        </a>
      </h3>
      <p>{textIn(entry.description)}</p>
    </div>
    <AddButton ext={ext} entry={entry} />
  </article>
);

/** the same card, empty, while the list is on its way */
export const CardPlaceholder: FunctionComponent = () => (
  <div class="store-card is-placeholder" aria-hidden="true">
    <i />
    <div>
      <h3>
        <i />
      </h3>
      <p>
        <i />
        <i />
      </p>
    </div>
    <span class="btn" />
  </div>
);

if (import.meta.env.MODE === "development") {
  Card.displayName = "Card";
  CardPlaceholder.displayName = "CardPlaceholder";
}
