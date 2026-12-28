// The room the added extensions' block took last time at the top of the details panel, for a chosen
// file and for a folder. The details panel keeps that much free from its first paint (html
// #dw:empty, extensions/details), so it does not move when they start.
import { ADDED_HEIGHT_KEYS, type AddedHeightKind } from "../../../lib/added-height";

export const reservedHeight = (CD: CDGlobal, kind: AddedHeightKind) =>
  Number(CD.getStored(ADDED_HEIGHT_KEYS[kind]) ?? 0);

/** remembers it; 0 forgets it */
export function saveHeight(CD: CDGlobal, kind: AddedHeightKind, height: number) {
  CD.setStored(ADDED_HEIGHT_KEYS[kind], height > 0 ? String(Math.round(height)) : null);
}

export function forgetHeights(CD: CDGlobal) {
  saveHeight(CD, "file", 0);
  saveHeight(CD, "folder", 0);
}
