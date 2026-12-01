// The toolbar above the tree: the filter, the object count, tree/JSON and expand all.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";

/** Toolbar's props */
export interface ToolbarProps {
  /** the extension's strings */
  t: Translate;
}

/** the filter, the object count and the format switch. Rendered once: the count, the tab state and
 *  the expand label are set on it directly */
export const Toolbar: FunctionComponent<ToolbarProps> = ({ t }) => (
  <>
    <label class="filter lg">
      <Icon name="search" class="sm" />
      <input
        id="binq"
        type="search"
        autocomplete="off"
        spellcheck={false}
        placeholder={t("find")}
        aria-label={t("find")}
      />
      <kbd>/</kbd>
    </label>
    <span class="count num" id="bcnt" />
    <div class="right">
      <div class="segmented-control" role="group" aria-label={t("format")}>
        <button type="button" class="on" data-tab="tree">
          {t("tree")}
        </button>
        <button type="button" data-tab="json">
          {t("json")}
        </button>
      </div>
      <button type="button" class="toolbar-button" data-all="">
        <Icon name="expand" class="sm" />
        <span />
      </button>
    </div>
  </>
);

if (import.meta.env.MODE === "development") {
  Toolbar.displayName = "Toolbar";
}
