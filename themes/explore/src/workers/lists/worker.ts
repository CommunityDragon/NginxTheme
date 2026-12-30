// Makes the shorter lists of triangles of a figure, for a machine without a graphics card. A large one takes a second.
import { shorterLists } from "../../lib/character/shorter.ts";
import type { ListsReply, ListsRequest } from "./protocol.ts";

addEventListener("message", ({ data: { mesh, most } }: MessageEvent<ListsRequest>) => {
  const lists: ListsReply = [...shorterLists(mesh, most)];
  postMessage(lists, { transfer: lists.map(({ indices }) => indices.buffer) });
});
