// The address of what patches changed (src/extensions/changes), for the pages that link to it.

/** everything patches did to a champion: `alias` is its name in the files ("MonkeyKing") */
export const championChangesUrl = (alias: string) =>
  `/lol/latest/?view=changes&champion=${alias.toLowerCase()}`;
