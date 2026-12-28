// Where the champion view reads from, and what the hash picks: #103 for a champion, #103/103009
// for one of its skins.

/** the champions folder the page lists (.../v1/champions/) */
export const folder = window.CD.pathname;

/** the champion and skin ids in the hash, 0 for none */
export const parseHash = () => {
  const [championId = "", skinId = ""] = location.hash.slice(1).split("/");
  return { champion: +championId || 0, skin: +skinId || 0 };
};
