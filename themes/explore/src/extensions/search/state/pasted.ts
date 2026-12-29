// What people paste into the field: a link to one of our sites, or a path as the games' own files write it.
// Neither is in the list of files as it stands.
import { decodeSafely } from "./decode.ts";

const OUR_SITE = /^https?:\/\/(?:[a-z]+\.)?communitydragon\.(?:org|cn)\//i;

/** what stands before a file's path in a link: "latest/" on raw, "lol/latest/" on explore */
const BEFORE_PATH = /^(?:json\/)?(?:[^/]+\/)?(?:latest|pbe|\d+(?:\.\d+)+)\//i;

/** how the JSON of League's client starts the path of a picture */
const CLIENT_PATH = /^.*\/?lol-game-data\/assets\//i;

/** a texture in League's files, of which the list has the .png: "ASSETS/Characters/…/Ahri_Q.dds" */
const TEXTURE = /^\/?(assets\/.+)\.(?:tex|dds|tga)$/i;

/** something in Unreal's files, by the package it is in and its own name or number in that:
 *  "/Game/Maps/T_Icon.T_Icon", "/Set_19/Champions/Ahri/DA_Ahri19.21" */
const UNREAL_PATH = /^(?:\w+')?\/(\w+)\/((?:.+\/)?([^/.]+))\.(?:\3|\d+)'?$/;

/** the part of a link that the list of files has: explore opens a file beside its folder, "…/hud/#f=ahri.png" */
function pathOfLink(link: string) {
  const [address, hash = ""] = link.replace(OUR_SITE, "").split("#");
  const [folder] = address.split("?");
  const file = /^f=([^&]+)/.exec(hash)?.[1] ?? "";
  return decodeSafely(folder + file).replace(BEFORE_PATH, "");
}

/** the path to search for in place of a pasted link or path, "" for any other text */
export function pastedPath(text: string) {
  const pasted = text.trim().replace(/^"|",?$/g, "");
  const path = OUR_SITE.test(pasted) ? pathOfLink(pasted) : pasted;

  const [, mount, rest] = UNREAL_PATH.exec(path) ?? [];
  if (rest) {
    return `${mount === "Game" ? "" : `${mount}/`}content/${rest}`.toLowerCase();
  }
  const found = path.replace(CLIENT_PATH, "").replace(TEXTURE, "$1.png").toLowerCase();
  return found === text.trim().toLowerCase() ? "" : found;
}
