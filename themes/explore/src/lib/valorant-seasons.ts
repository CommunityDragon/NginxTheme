// How VALORANT's seasons and acts are called. The files have only "ACT I" of the older acts, which says
// nothing without its season.

/** what a name is made of, in cdragon/seasons/<language>.json */
export interface NamedSeason {
  id: string;
  name: string;
  /** of an act its whole name, of a season its own */
  title: string;
  type: string;
  /** the season of an act */
  parent: string | null;
}

/** as the game writes it since Episode 8: "V26 // ACT VI" */
const BETWEEN = " // ";

/** with the season in front of the names of its acts */
export function withFullNames<S extends NamedSeason>(seasons: S[]): S[] {
  const byId = new Map(seasons.map((season) => [season.id, season]));
  return seasons.map((season) => {
    const { type, name, title, parent } = season;
    if (type === "act") {
      const of = byId.get(parent ?? "")?.name;
      return { ...season, name: title || (of ? of + BETWEEN + name : name) };
    }
    return { ...season, name: title ? name + BETWEEN + title : name };
  });
}
