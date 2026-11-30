// What the build gives the boot modules (tooling/plugin/boot.ts): esbuild defines for the asset maps,
// and tooling/extensions/games.ts bootSource() rewrites the __…__ tokens from each game's manifest
// (contributes.game) before esbuild sees a module.
declare const __I18N__: Record<string, string>; // lang -> dictionary file hash
declare const __IMG__: Record<string, string>;
/** tooling/extensions/manifests.ts bootDefine(): extensions off by default (d) and required (q), the <html> classes
 *  (r) and views (v) that belong to one */
declare const __EXT__: {
  offByDefault: string[];
  required: string[];
  classOwners: Record<string, string>;
  viewOwners: Record<string, string>;
};
// hero art positions (art-<game>), accent colours, the main game's id, a regex matching a game's root
// segment, whether game root r has path views, the view a folder f (under <root>/<channel>/, with its
// closing "/") opens ("" for none), and whether a cd.ver key ("lol/pbe") is a channel other than latest
declare const __ART__: Record<string, string>;
declare const __COLOR__: Record<string, string>;
declare const __MAIN__: string;
declare const __GR__: RegExp;
declare function __VIEW_GAME__(r: string): boolean;
declare function __VIEW__(r: string, f: string): string;
declare function __CHAN__(k: string): boolean;
