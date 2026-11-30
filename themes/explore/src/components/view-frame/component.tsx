// A game-data view's frame: View | Files tabs, a subtitle, optional tools on the right. Files folds
// the view away, remembered per view.
import type { ComponentChildren, FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { t } from "../../core/i18n";

export interface Props {
  /** the view's id: its cd.vw.<name> key remembers the Files tab */
  name: string;
  /** the first tab's label */
  title: string;
  /** shown after the tabs while the view is open */
  sub?: ComponentChildren;
  /** on the right of the tabs while the view is open */
  tools?: ComponentChildren;
  /** the view, under the tabs while it is open */
  children: ComponentChildren;
}

export const ViewFrame: FunctionComponent<Props> = ({ name, title, sub, tools, children }) => {
  const k = `cd.vw.${name}`;
  const [off, setOff] = useState(window.CD.getStored(k) === "files");
  const pick = (f: boolean) => {
    setOff(f);
    window.CD.setStored(k, f ? "files" : null);
    // main.css: html.vf shows the listing under the folded view (boot sets it from the same key)
    document.documentElement.classList.toggle("vf", f);
    if (f) document.getElementById("filt")?.focus({ preventScroll: true });
  };
  return (
    <>
      <div class="vh">
        <div class="tabs wtabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={!off}
            class={off ? "" : "on"}
            onClick={() => pick(false)}
          >
            {title}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={off}
            class={off ? "on" : ""}
            onClick={() => pick(true)}
          >
            {t("champion.files")}
          </button>
        </div>
        {!off && sub && <span class="vsub">{sub}</span>}
        {!off && tools && <div class="vt">{tools}</div>}
      </div>
      {!off && children}
    </>
  );
};

if (import.meta.env.MODE === "development") ViewFrame.displayName = "ViewFrame";
