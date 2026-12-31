// The pictures of a part that the game drew in white: signs of abilities, traits and modes.

const WHITE = [
  /^shootergame\/content\/(?:characters|currencies|gamemodes)\//,
  /^shootergame\/content\/ui\/(?:ingame\/hud\/abilities|textures\/icons\/gamemodes)\//,
  /^shootergame\/content\/ui\/(?:shared\/icons\/modes|screens\/shared\/icons\/armor)\//,
  /^lion\/.*\/icons\/fuses\//,
  // the emblems lie between the signs of the traits, and are items in full colour
  /^tft\/.*(?:traiticon(?!s\/iconitem\/)|uniquetrait)/,
  /^game\/assets\/ux\/traiticons\//,
  /^cdragon\/interface\//,
  /\/augments\/icons\/[^/]*_small\.png$/,
];

/** the class of a picture the game drew in white for its dark screens, which gets something dark behind it */
export const signClass = (picture = "") =>
  WHITE.some((place) => place.test(picture)) ? "changes-sign" : undefined;
