// The room the added extensions took last time (localStorage, px): the store extension writes it,
// and what is around them keeps it free from the first paint, so nothing moves when they start.

/** "file" and "folder": the height of their block in the details panel (extensions/details), for a
 *  chosen file and for the folder; "actions": the width of their buttons in the path bar
 *  (boot/crumbs.ts) */
export type AddedRoom = "file" | "folder" | "actions";

export const addedRoomKey = (room: AddedRoom) => `cd.xh.${room}`;
