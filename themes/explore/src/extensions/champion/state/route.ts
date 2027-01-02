// What the address picks: #103 for a champion, #103/103009 for one of its skins.
import { pageAddress } from "../../../lib/page-address";

export interface Pick {
  /** 0 for none */
  champion: number;
  skin: number;
}

export function readPick(): Pick {
  const [championId = "", skinId = ""] = pageAddress.now().hash.slice(1).split("/");
  return { champion: +championId || 0, skin: +skinId || 0 };
}

export const writePick = ({ champion, skin }: Pick) =>
  pageAddress.write(`#${champion}${skin ? `/${skin}` : ""}`);
