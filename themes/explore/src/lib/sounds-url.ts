// The address of the voice lines (src/extensions/sounds), for the pages that link to it.

/** the channels that always have them; a page of an older patch links to latest */
const CHANNELS = /^lol\/(?:latest|pbe)$/;

/** the page with a skin's voice lines: `alias` is the champion's ("Ahri"), `skinId` the skin's (103014) */
export function soundsUrl(patch: string, alias: string, skinId = 0) {
  const skin = skinId % 1000;
  return `/${CHANNELS.test(patch) ? patch : "lol/latest"}/?view=sounds&champion=${alias.toLowerCase()}${skin ? `&skin=${skin}` : ""}`;
}
