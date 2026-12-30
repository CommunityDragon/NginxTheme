// What else one can do with a link than copying it: open it, and save its file.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { fileNameOf, saveLink } from "../state/save-link";
import type { ShortLinksState } from "../state/short-links";
import type { ThingLink } from "../state/thing-links";

/** LinkActions' props */
export interface LinkActionsProps {
  t: Translate;
  state: ShortLinksState;
  one: ThingLink;
  /** "btn", or that of a small button without words */
  class: string;
  /** with words beside the pictures */
  isNamed?: boolean;
}

/** two buttons, beside the one that copies */
export const LinkActions: FunctionComponent<LinkActionsProps> = (props) => {
  const { t, state, one, class: look, isNamed = false } = props;
  const [saving, setSaving] = useState<"" | "busy" | "failed">("");
  const url = state.urlOfLink(one);
  const saveText = t(saving === "failed" ? "not_saved" : "save");

  return (
    <>
      <a
        class={look}
        href={url}
        target="_blank"
        rel="noopener"
        title={isNamed ? undefined : t("open")}
        aria-label={isNamed ? undefined : t("open")}
      >
        <Icon name="ext" class="sm" />
        {isNamed && t("open")}
      </a>
      <button
        type="button"
        class={look}
        disabled={saving === "busy"}
        title={isNamed ? undefined : saveText}
        aria-label={isNamed ? undefined : saveText}
        onClick={save}
      >
        <Icon name={saving === "failed" ? "x" : "download"} class="sm" />
        {isNamed && saveText}
      </button>
    </>
  );

  function save() {
    const name = state.nameInLinks.value?.text ?? "";
    setSaving("busy");
    saveLink(url, fileNameOf(one, name)).then(
      () => setSaving(""),
      () => setSaving("failed"),
    );
  }
};

if (import.meta.env.MODE === "development") {
  LinkActions.displayName = "LinkActions";
}
