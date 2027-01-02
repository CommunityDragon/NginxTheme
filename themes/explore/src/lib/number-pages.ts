// How a list of things shows: as tiles, in a table to sort or a few of them side by side, and what of the address says
// so: &as=table&sort=-armor, and &as=side&compare=ahri,syndra.
import { addressWords } from "./page-address.ts";

/** "" for the tiles */
export type Form = "" | "table" | "side";

export interface TablePicks {
  form: Form;
  /** "armor", "-armor" for the most first, "" for the order that the table starts with */
  sort: string;
  /** the keys of those that are compared */
  compare: string[];
}

export const NO_TABLE: TablePicks = { form: "", sort: "", compare: [] };

/** in the order they lie beside each other */
export const FORMS: Form[] = ["", "table", "side"];

/** what an address says about it */
export function tableIn(params: URLSearchParams): TablePicks {
  const asked = params.get("as");
  return {
    form: FORMS.find((form) => form === asked) ?? "",
    sort: params.get("sort") ?? "",
    compare: (params.get("compare") ?? "").toLowerCase().split(",").filter(Boolean),
  };
}

/** what the page's address says */
export const tableInAddress = () => tableIn(addressWords());

/** adds it to an address; the tiles need nothing */
export function addTable(params: URLSearchParams, { form, sort, compare }: TablePicks) {
  if (form === "") {
    return;
  }
  params.set("as", form);
  if (sort) {
    params.set("sort", sort);
  }
  if (compare.length > 0) {
    params.set("compare", compare.join(","));
  }
}

/** puts one beside the others, or takes it away again */
export const toggled = (compare: string[], key: string) =>
  compare.includes(key) ? compare.filter((one) => one !== key) : [...compare, key];

/** as many as a wide page has room for beside each other */
export const MOST_BESIDE = 4;

/** the others with one more; the last of them makes room for it */
export const withOne = (compare: string[], key: string) => [
  ...compare.filter((one) => one !== key).slice(0, MOST_BESIDE - 1),
  key,
];
