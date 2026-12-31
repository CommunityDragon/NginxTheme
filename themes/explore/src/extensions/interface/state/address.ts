// What the page shows, and its address: ?view=interface for all pictures and &show=screens for the screens.
// &picture=assets/ux/… is one picture and &screen=itemshop one screen, with &part=… marked on it. The filters
// stand beside a list: &game=tft&patch=new&mode=cherry&on=itemshop&q=gold.
import { createListAddress, partOf } from "../../../lib/list-address.ts";
import type { Lists } from "./files.ts";

export type Kind = keyof Lists;

/** in the order they lie beside each other */
export const KINDS: Kind[] = ["pictures", "screens"];

/** what an address calls one of them */
export const PARAMETERS: Record<Kind, string> = { pictures: "picture", screens: "screen" };

/** `on` is the screen that shows a picture, and `patch` what the patch did to it (files.ts, News) */
export type FilterName = "game" | "patch" | "mode" | "on";

export const FILTERS: Record<Kind, readonly FilterName[]> = {
  pictures: ["game", "patch", "mode", "on"],
  screens: ["game", "patch", "mode"],
};

/** the picked ids of each filter: one of them has to fit */
export type Filters = Partial<Record<FilterName, string[]>>;

const PART = "part";

/** a part of a screen as the list's state keeps it, "" for none */
export const pickOf = (id: string) => (id ? partOf(PART, id) : "");

/** its id again */
export const partIn = (pick: string) => pick.slice(partOf(PART, "").length);

const { read, write } = createListAddress<Kind, FilterName>({
  view: "interface",
  lists: KINDS,
  parameters: PARAMETERS,
  filters: FILTERS,
  parts: { screens: [PART] },
});

export const placeInAddress = read;

/** an id has slashes, which an address can have after its question mark as they are */
export const addressOf: typeof write = (place) => write(place).replaceAll("%2F", "/");
