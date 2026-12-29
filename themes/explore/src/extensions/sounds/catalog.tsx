// The page of the games with lists of their sounds: whose sounds in #side (view.side), and the picked one's
// lines and the player in #center (view.center).
import type { PageExt } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/number-views.css";
import "../../styles/filter-select.css";
import "../../styles/list-views.css";
import { CatalogSide } from "./components/CatalogSide";
import { CatalogView } from "./components/CatalogView";
import { createCatalog } from "./state/catalog";
import "./catalog.css";

/** `version` is "val/latest" */
export function renderCatalog(ext: PageExt, version: string) {
  const { page, signal, t } = ext;
  const catalog = createCatalog(version, ext);
  page.render("view.side", <CatalogSide t={t} catalog={catalog} />);
  const center = page.render("view.center", <CatalogView t={t} catalog={catalog} />, {
    class: "sounds numbers",
  });
  focusOnSlash(center, signal);
}
