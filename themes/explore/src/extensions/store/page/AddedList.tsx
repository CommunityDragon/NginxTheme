// The extensions the visitor added: each with its switch, what is wrong with it if anything, a new
// version that waits for a yes, and the way out.
import type { FunctionComponent } from "preact";
import type { PageExt } from "../../../api";
import { ToggleSwitch } from "../../../components/ToggleSwitch";
import { ExtensionIcon } from "../components/ExtensionIcon";
import { KitIcon } from "../kit/KitIcon";
import { wantToAdd, wantToRemove } from "../state/actions";
import { added, switchExtension } from "../state/added";
import { goByClick, storePageUrl } from "../state/address";
import { updateOf } from "../state/catalogue";
import { textIn } from "../state/entry";
import type { Added } from "../state/updates";

export interface AddedListProps {
  ext: PageExt;
}

export const AddedList: FunctionComponent<AddedListProps> = ({ ext }) => {
  const all = Object.values(added.value);
  if (all.length === 0) {
    return (
      <div class="store-empty" role="status">
        <p>{ext.t("noneAdded")}</p>
        <a class="btn" href={storePageUrl()} onClick={goByClick({})}>
          {ext.t("back")}
        </a>
      </div>
    );
  }
  return (
    <ul class="store-rows">
      {all.map((each) => (
        <AddedRow key={each.entry.id} ext={ext} its={each} />
      ))}
    </ul>
  );
};

const AddedRow: FunctionComponent<{ ext: PageExt; its: Added }> = ({ ext, its }) => {
  const { t } = ext;
  const { entry, isOn, stopped } = its;
  const name = textIn(entry.name);
  const update = updateOf(entry.id);

  return (
    <li>
      <ExtensionIcon entry={entry} size={36} />
      <div>
        <a href={storePageUrl({ id: entry.id })} onClick={goByClick({ id: entry.id })}>
          {name}
        </a>
        <small class={stopped ? "is-bad" : ""}>
          {stopped ? t(`stopped.${stopped}`) : `${t("facts.version")} ${entry.version}`}
        </small>
      </div>
      {update && (
        <button type="button" class="btn primary" onClick={() => wantToAdd(update)}>
          {t("update")}
        </button>
      )}
      <button
        type="button"
        class="iconbtn"
        aria-label={`${t("remove")}: ${name}`}
        title={t("remove")}
        onClick={() => wantToRemove(entry)}
      >
        <KitIcon name="trash" />
      </button>
      <ToggleSwitch checked={isOn} label={name} onToggle={() => switchExtension(entry.id, !isOn)} />
    </li>
  );
};

if (import.meta.env.MODE === "development") {
  AddedList.displayName = "AddedList";
  AddedRow.displayName = "AddedRow";
}
