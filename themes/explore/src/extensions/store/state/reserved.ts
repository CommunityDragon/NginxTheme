// The room the added extensions took last time, for the next page to keep free (lib/added-room.ts).
import { type AddedRoom, addedRoomKey } from "../../../lib/added-room";

export const roomOf = (CD: CDGlobal, room: AddedRoom) =>
  Number(CD.getStored(addedRoomKey(room)) ?? 0);

/** remembers it; 0 forgets it */
export function saveRoom(CD: CDGlobal, room: AddedRoom, size: number) {
  CD.setStored(addedRoomKey(room), size > 0 ? String(Math.ceil(size)) : null);
}

export function forgetRooms(CD: CDGlobal) {
  for (const room of ["file", "folder", "actions"] as const) {
    saveRoom(CD, room, 0);
  }
}
