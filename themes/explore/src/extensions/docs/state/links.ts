// Where the article points outside the page.
const GITHUB = "https://github.com/CommunityDragon/";
/** the hash lists, where unknown names are added */
export const HASHES = `${GITHUB}Data/tree/master/hashes/lol`;
/** the article's source, for "Edit this page" */
export const SOURCE = `${GITHUB}Docs`;

/** a sample file URL, shown with a break chance after "https://" and each folder's "/": a narrow
 *  column folds the URL between folders ("…/ahri/" then "ahri.bin.json"), never inside the host
 *  or a name */
export const SAMPLE =
  "https://raw.communitydragon.org/16.23/game/data/characters/ahri/ahri.bin.json";

/** a link's attributes to open in a new tab */
export const EXTERNAL = { target: "_blank", rel: "noopener" };
