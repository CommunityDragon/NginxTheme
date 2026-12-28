// The side column: the kinds of extension, the ones the visitor added, and developer mode. On a
// narrow screen StorePage has the same links in a row (page/Parts.tsx).
import type { FunctionComponent } from "preact";
import type { PageExt } from "../../../api";
import { KitIcon } from "../kit/KitIcon";
import { goByClick, storePageUrl } from "../state/address";
import { parts } from "./parts";

export interface StoreSideProps {
  ext: PageExt;
}

export const StoreSide: FunctionComponent<StoreSideProps> = ({ ext }) => (
  <nav aria-label={ext.t("title")}>
    {parts(ext.t).map(({ address, text, icon, count, isOpen, startsGroup }) => (
      <a
        key={text}
        class={`side-list__item${isOpen ? " on" : ""}${startsGroup ? " store-side__group" : ""}`}
        aria-current={isOpen ? "page" : undefined}
        href={storePageUrl(address)}
        onClick={goByClick(address)}
      >
        <KitIcon name={icon} />
        <span class="side-list__text">{text}</span>
        <span class="v num">{count || ""}</span>
      </a>
    ))}
  </nav>
);

if (import.meta.env.MODE === "development") {
  StoreSide.displayName = "StoreSide";
}
