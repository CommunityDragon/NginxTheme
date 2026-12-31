// What the build gives the boot modules (tooling/plugin/boot.ts): esbuild defines for the asset
// maps, and tooling/extensions/games.ts bootSource() rewrites the __…__ tokens from each game's
// manifest (contributes.game) before esbuild sees a module.
/** lang -> its dictionary script's file hash */
declare const __I18N__: Record<string, string>;
/** image name (hero, art-<game>) -> its hashed URL */
declare const __IMG__: Record<string, string>;
/** tooling/extensions/manifests.ts bootDefine(): the extensions off by default and the required
 *  ones, the extension each <html> class and each view belongs to, the views that take the place of the
 *  folder's list for good, and the buttons for folders */
declare const __EXT__: {
  offByDefault: string[];
  required: string[];
  classOwners: Record<string, string>;
  viewOwners: Record<string, string>;
  wholePageViews: string[];
  folderActions: (import("../api/types").FolderAction & { owner: string })[];
};
/** tooling/plugin/embed.ts: the script, the styles and the logo of a frame on somebody else's page (src/embed), and
 *  the views that can be shown in one */
declare const __EMBED__: { script: string; styles: string; logo: string; views: string[] };
// From each game's manifest, in order: hero art positions (art-<game>), accent colours, the main
// game's id, a regex matching a game's root segment, whether a game root has path views, the view a
// folder (under <root>/<channel>/, with its closing "/") opens ("" for none), and whether a cd.ver
// key ("lol/pbe") is a channel other than latest.
declare const __ART__: Record<string, string>;
declare const __COLOR__: Record<string, string>;
declare const __MAIN__: string;
declare const __GR__: RegExp;
declare function __VIEW_GAME__(root: string): boolean;
declare function __VIEW__(root: string, folder: string): string;
declare function __CHAN__(key: string): boolean;
