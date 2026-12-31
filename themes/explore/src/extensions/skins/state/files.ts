// What players collect in League, which CommunityDragon puts together from the files of the game's client:
// cdragon/<kind>/<language>.json below a patch. The files count the things with numbers; here those are texts
// (state/library.ts), as in an address.
import type { ListedIn } from "../../../lib/list-state.ts";

interface Collected {
  id: string;
  name: string;
  /** the first patch that had it, "pbe" for what is only on the test server, null when it can be older than
   *  our oldest files */
  since: string | null;
}

type Picture = string | null;

/** from the rarest to the others, which the files do not say; one that came later is after them */
export const RARITIES = [
  "transcendent",
  "exalted",
  "ultimate",
  "mythic",
  "legendary",
  "epic",
  "rare",
];

/** the pictures and videos of a skin, or of one of its forms */
export interface Art {
  splash: Picture;
  /** with the champion in the middle */
  centered: Picture;
  tile: Picture;
  loading: Picture;
  /** with the border that early owners have */
  loadingOld: Picture;
  borders: string[];
  animated: { splash: Picture; centered: Picture; card: Picture } | null;
}

export interface Chroma extends Collected {
  /** the name of the colour alone: "Obsidian" */
  colour: string;
  /** one or two */
  colours: string[];
  description: string;
  picture: Picture;
}

/** what a skin turns into in the course of a game or by its owner's play; the first one is the skin itself */
export interface Form extends Art {
  id: string;
  name: string;
  shortName: string;
  description: string;
  folder: string | null;
}

/** something special about an ability of a skin, with a video */
export interface Preview {
  name: string;
  description: string;
  icon: Picture;
  video: Picture;
}

/** what the lists know of a skin: the light file has no more (lib/file-library), so a list that needs something else
 *  has to get it there first */
export interface ListedSkin extends Collected, Pick<Art, "splash" | "centered" | "tile"> {
  /** the champion's name in the files, in lower case, and its name */
  champion: string;
  championName: string;
  /** what a champion looks like without a skin */
  isBase: boolean;
  rarity: string | null;
  /** China has rarities of its own */
  regionRarity: { name: string; picture: Picture } | null;
  lines: string[];
  chromas: { id: string }[];
  tiers: { id: string }[];
  /** what it has of its own: "voice", "recall". Patches before 8.2 do not say it */
  own?: string[];
}

export interface Skin extends ListedSkin, Art {
  isLegacy: boolean | null;
  description: string;
  /** what is special about it, in a few words each */
  features: string[];
  chromaPicture: Picture;
  /** where its model and its textures are */
  folder: string | null;
  previews: Preview[];
  chromas: Chroma[];
  tiers: Form[];
}

/** a skin line, such as K/DA */
export interface Line extends Collected {
  description: string;
  universes: { id: number; name: string }[];
  skins: string[];
}

export interface Icon extends Collected {
  description: string;
  year: number | null;
  isLegacy: boolean | null;
  sets: string[];
  esports: { event: string; team: string; region: string } | null;
  picture: Picture;
}

export interface Emote extends Collected {
  description: string;
  champions: { id: string; name: string }[];
  picture: Picture;
}

export interface Ward extends Collected {
  description: string;
  isLegacy: boolean | null;
  sets: string[];
  picture: Picture;
}

export interface Banner extends Collected {
  /** those of the profile, and the flags and frames of Clash */
  /** "banner", "flag", "frame" */
  type: string;
  description: string;
  rank: string | null;
  theme: string;
  level: number | null;
  picture: Picture;
}

export interface Trophy extends Collected {
  /** "trophy", "pedestal" */
  type: string;
  theme: string;
  /** how many teams the tournament had */
  teams: number | null;
  level: number | null;
  picture: Picture;
}

export interface Finisher extends Collected {
  description: string;
  icon: Picture;
  picture: Picture;
  video: Picture;
}

/** everything there is, by file */
export interface Lists {
  skins: ListedSkin[];
  lines: Line[];
  icons: Icon[];
  emotes: Emote[];
  wards: Ward[];
  banners: Banner[];
  trophies: Trophy[];
  finishers: Finisher[];
}

/** everything about a thing, where the lists know less */
export interface Whole {
  skins: Skin;
}

/** a thing with the kind that it is of, by which its page is found */
export type Listed = ListedIn<Lists>;
