// The bar in the card: the Copy URL button and the link to this folder as JSON. Called by
// initListing (listing.ts).
import { $ } from "../../shared/dom.ts";
import { t } from "../../shared/edition.ts";
import { pagePath } from "../../shared/page.ts";

const COPIED_LABEL_MS = 1500;

/**
 * Sets up the bar's Copy URL button and points its JSON link (#listing-json-link) at this folder.
 */
export function initToolbar() {
  const copyButton = $("#listing-copy-url");
  copyButton.onclick = () =>
    navigator.clipboard.writeText(location.href).then(() => {
      // The button's last child is its text. Show "Copied" for a moment.
      copyButton.lastChild!.textContent = t("Copied");
      setTimeout(() => {
        copyButton.lastChild!.textContent = t("Copy URL");
      }, COPIED_LABEL_MS);
    });
  $<HTMLAnchorElement>("#listing-json-link").href = `/json${pagePath}`;
}
