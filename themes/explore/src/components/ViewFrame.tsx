// A game-data view's frame: View | Files tabs, a subtitle, optional tools on the right. Files folds
// the view away, remembered per view.
import type { ComponentChildren, FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { t } from "../core/i18n";

/** ViewFrame's props */
export interface ViewFrameProps {
  /** the view's id: its cd.vw.<name> key remembers the Files tab */
  name: string;
  /** the first tab's label */
  title: string;
  /** shown after the tabs while the view is open */
  subtitle?: ComponentChildren;
  /** on the right of the tabs while the view is open */
  tools?: ComponentChildren;
  /** the view, under the tabs while it is open */
  children: ComponentChildren;
}

/** the tabs and the view; the Files tab hides the view and shows the listing */
export const ViewFrame: FunctionComponent<ViewFrameProps> = ({
  name,
  title,
  subtitle,
  tools,
  children,
}) => {
  const storageKey = `cd.vw.${name}`;
  const [folded, setFolded] = useState(window.CD.getStored(storageKey) === "files");
  const pickTab = (showFiles: boolean) => {
    setFolded(showFiles);
    window.CD.setStored(storageKey, showFiles ? "files" : null);
    // main.css: html.is-view-folded shows the listing under the folded view (boot sets it from the
    // same key)
    document.documentElement.classList.toggle("is-view-folded", showFiles);
    if (showFiles) {
      document.getElementById("filt")?.focus({ preventScroll: true });
    }
  };
  return (
    <>
      <div class="view-frame__header">
        <div class="tabs view-frame__tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={!folded}
            class={folded ? "" : "on"}
            onClick={() => pickTab(false)}
          >
            {title}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={folded}
            class={folded ? "on" : ""}
            onClick={() => pickTab(true)}
          >
            {t("champion.files")}
          </button>
        </div>
        {!folded && subtitle && <span class="view-frame__subtitle">{subtitle}</span>}
        {!folded && tools && <div class="view-frame__tools">{tools}</div>}
      </div>
      {!folded && children}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ViewFrame.displayName = "ViewFrame";
}
