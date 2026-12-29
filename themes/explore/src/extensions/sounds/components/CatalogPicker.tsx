// The lists over the page, behind the name of the one that shows: a phone has no side column.
import type { FunctionComponent } from "preact";
import { PickDialog } from "../../../components/PickDialog";
import type { Translate } from "../../../lib/dict";
import type { Catalog } from "../state/catalog";
import { CatalogRows } from "./CatalogRows";

/** CatalogPicker's props */
export interface CatalogPickerProps {
  t: Translate;
  catalog: Catalog;
}

/** a press on a list closes it */
export const CatalogPicker: FunctionComponent<CatalogPickerProps> = ({ t, catalog }) => (
  <PickDialog
    label={t("owner")}
    isOpen={catalog.isPicking.value}
    onClose={() => catalog.closePicker()}
    find={t("findList")}
    header={
      <>
        <h3>{t("owner")}</h3>
        <button type="button" class="btn" onClick={() => catalog.closePicker()}>
          {t("close")}
        </button>
      </>
    }
  >
    {(word) => (
      <div class="sounds-picker">
        <CatalogRows t={t} catalog={catalog} word={word} onPick={catalog.closePicker} />
      </div>
    )}
  </PickDialog>
);

if (import.meta.env.MODE === "development") {
  CatalogPicker.displayName = "CatalogPicker";
}
