// The side column of a game with lists: whose sounds there are, with a filter over them.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { SideColumn } from "../../../components/SideColumn";
import type { Translate } from "../../../lib/dict";
import type { Catalog } from "../state/catalog";
import { CatalogRows } from "./CatalogRows";

/** CatalogSide's props */
export interface CatalogSideProps {
  t: Translate;
  catalog: Catalog;
}

export const CatalogSide: FunctionComponent<CatalogSideProps> = ({ t, catalog }) => {
  const [filter, setFilter] = useState("");
  if (catalog.status.value === "noVersion") {
    return null;
  }
  return (
    <SideColumn
      shown=""
      picked={catalog.entry.value?.id}
      filter={filter}
      onFilter={setFilter}
      find={t("findList")}
      isListed={catalog.names.value !== undefined}
    >
      <CatalogRows t={t} catalog={catalog} word={filter} onPick={catalog.pickList} />
    </SideColumn>
  );
};

if (import.meta.env.MODE === "development") {
  CatalogSide.displayName = "CatalogSide";
}
