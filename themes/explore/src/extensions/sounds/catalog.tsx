// The page of the games with lists of their sounds: their names, and the lines of the picked one in a
// sheet over them, in the sheet (view).
import type { PageExt } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/number-views.css";
import "../../styles/filter-select.css";
import "../../styles/list-views.css";
import { VersionSelect } from "../../components/VersionSelect";
import { CatalogView } from "./components/CatalogView";
import { createCatalog } from "./state/catalog";
import "./catalog.css";

/** `version` is "val/latest" */
export function renderCatalog(ext: PageExt, version: string) {
  const { page, signal, t } = ext;
  const catalog = createCatalog(version, ext);
  page.render("view.bar", <VersionSelect label={t("version")} state={catalog} />);
  const center = page.render("view", <CatalogView t={t} catalog={catalog} />, {
    class: "numbers list-view list-pages sounds",
  });
  focusOnSlash(center, signal);
}
