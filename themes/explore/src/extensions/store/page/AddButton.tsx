// The button that adds an extension; once it is added, says so, or offers the new version that
// waits for a yes.
import type { FunctionComponent } from "preact";
import type { PageExt } from "../../../api";
import { KitIcon } from "../kit/KitIcon";
import { wantToAdd } from "../state/actions";
import { added } from "../state/added";
import { updateOf } from "../state/catalogue";
import { type Entry, textIn } from "../state/entry";

export interface AddButtonProps {
  ext: PageExt;
  entry: Entry;
}

export const AddButton: FunctionComponent<AddButtonProps> = ({ ext, entry }) => {
  const { t } = ext;
  const update = updateOf(entry.id);
  const isAdded = added.value[entry.id] !== undefined;

  if (isAdded && !update) {
    return (
      <span class="btn store-added">
        <KitIcon name="check" class="sm" />
        {t("added")}
      </span>
    );
  }

  const label = isAdded ? t("update") : t("add");
  return (
    <button
      type="button"
      class="btn primary"
      aria-label={`${label}: ${textIn(entry.name)}`}
      onClick={() => wantToAdd(update ?? entry)}
    >
      {label}
    </button>
  );
};

if (import.meta.env.MODE === "development") {
  AddButton.displayName = "AddButton";
}
