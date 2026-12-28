// Where the height of the added extensions' block in the details panel is kept between pages
// (localStorage, px): the store extension writes it, the details extension keeps that much free
// until the block is there.

export type AddedHeightKind = "file" | "folder";

export const ADDED_HEIGHT_KEYS: Record<AddedHeightKind, string> = {
  file: "cd.xh.file",
  folder: "cd.xh.folder",
};
