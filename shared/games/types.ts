// The games, one folder shared/games/<id>/ each, its id the root segment the game is served from
// (/lol/, /tft/, /2xko/). Adding a game is adding a folder:
//   game.ts          `export default {...} satisfies Game`: data, with only `import type` imports
//                    (both builds evaluate it)
//   i18n/<tag>.json  {"games": {"<id>": name, "<id>Short": short name},
//                     "hero": {"<id>": its blurb}}; en.json is needed, the other languages of
//                    explore's dictionaries are optional
//   badge.webp       its round icon, 68px (twice the largest it is drawn: 34px): both themes' nav,
//                    games menu or picker and footer, explore's home tile
//   tile.webp        explore's home tile art (with `home`)
//   art.webp         explore's hero art on its pages (not the main game's: that one has the site's)
//   card.webp        explore's landing: the live card; card-<channel>.webp another channel's, which
//                    is drawn only when it exists
// Explore makes every per-game table from these (themes/explore/tooling/extensions/games.ts): its
// boot script's colours, art and path views, the shell's nav badges, picker, home tiles and footer
// links, the landing block's heights, cards and popular folders, the version pills. Each game is
// also an extension there, which Settings can turn off: its links then leave the nav, picker, home
// tiles and footer from the next page on (html.x-<id>, main.css), and its own pages keep working.
// Raw lists them in its nav's games button and menu and in its footer
// (themes/raw/tooling/vite/games.ts); shared/tooling/games.ts reads them for both, in list order.

/** what a game's game.ts holds */
export interface Game {
  /** accent colour (--g on its pages, --gc on its links) */
  color: string;
  /** the accent on a light background, where `color` is too pale */
  shade: string;
  /** the picker's short label on a phone ("TFT") */
  abbr: string;
  /** the default game: home and every page outside a game root are its pages. Exactly one */
  main?: boolean;
  /** art.webp's object-position in the hero; `phone` from 860px down */
  art?: { position: string; phone?: string };
  /** its channels, the live one ("latest") first; without "pbe" every PBE row hides on its pages */
  channels: string[];
  /** its home tile, by `order` (every list of games is sorted by it; games without a tile go last).
   *  `versions`: the tile shows the live and PBE versions instead of "Live" */
  home:
    | {
        order: number;
        versions?: boolean;
        /** home's ghost text for it while home's data loads (each word a bar its size, so nothing
         *  moves when the real one comes): today's figures written as 8s, since digits are tabular
         *  and only how many there are counts. `version` its version ("88.8"; default "8.8");
         *  `export` its last export: files, bytes, images written, how long it took ("28m") and the
         *  client build, left out where its folder's name ends in it (default none: no ghost) */
        ghost?: {
          version?: string;
          export?: {
            files: number;
            bytes: number;
            images: number;
            took: string;
            build?: string;
          };
        };
      }
    | false;
  /** the landing block's height on its root before it is drawn (--landh, px), so the block's arrival
   *  moves nothing: `base`, then the height from each max-width (px) down where it changes, as
   *  measured in English in Chromium */
  landHeight: { base: number; [maxWidth: number]: number };
  /** where the version pills read its version: `url` under /<id>/<channel>/; `read` the JSON fields
   *  tried in turn ("meta.version"), each through an optional regex source (its group 1, else the
   *  match, with "-" read as "."); `newest`: failing those, the newest version folder of /json/<id>/ */
  version: {
    url: string;
    read: { field: string; regex?: string }[];
    newest?: boolean;
    /** the patch a version folder is a build of: a regex source, its match (default "^\\d+\\.\\d+":
     *  13.10 of "13.10.00.5893614", 18.7 of "18.7.0") */
    patch?: string;
    /** the client build its folders' names end in: a regex source, its group 1 (default none: the
     *  build comes with its export, and the names are short enough for the narrow tiles) */
    build?: string;
    /** the oldest patch whose folder's date is when it shipped; older ones carry the date of an
     *  import, so home's estimate leaves them out (default: every folder's date holds) */
    dated?: string;
    /** its root's versions before a first fetch, [tiles, folded major versions], as many as it has
     *  now, so their arrival moves nothing (default [1, 0]) */
    shape?: [number, number];
    /** it may have no version folder yet: its root draws the landing anyway, the live card waiting
     *  for one (default false: the plain listing comes back) */
    empty?: boolean;
  };
  /** folders that open a view (core/route.ts loads its extension): `path` a regex source tested
   *  against the path under /<id>/<channel>/, from ^ to its closing "/$". Search links a file in
   *  one to the folder, not to its details panel */
  views?: { path: string; view: string }[];
  /** the landing's popular files: [heading, [path, label?][]][]. A heading or label is an i18n key
   *  (land.*), a label may be plain text (else the file name shows). A path is under
   *  /<id>/latest/ unless it starts with "/". `{set}` in a path is the newest set_<n> folder of
   *  latest/: only the first group may use it; it shows as bars until that is known and is left
   *  out when there is none, and its heading gets {n} */
  popular: [string, ([string] | [string, string])[]][];
  /** the landing cards' art object-position, by channel (default "50% 50%") */
  cards?: Record<string, string>;
}
