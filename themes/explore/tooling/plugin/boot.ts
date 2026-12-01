// The inline boot script: src/boot/boot.ts and the modules it imports, bundled with the games'
// tables written in (tooling/extensions/game-boot.ts bootSource) and the asset maps defined, then
// minified.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { build } from "esbuild";
import { minify } from "terser";
import { bootSource } from "../extensions/game-boot";
import { type BuildGame, bootImages } from "../extensions/games";
import { bootDefine, type Manifests } from "../extensions/manifests";
import { BOOT_ENTRY, noExport, root, SOURCE_DIR } from "./common";

/** every boot module (src/boot/*.ts, relative to src/); i18n.ts is the dictionary scripts' body,
 *  the rest is the inline script */
export const bootFiles = () =>
  readdirSync(join(SOURCE_DIR, "boot"))
    .filter((name) => name.endsWith(".ts") && !name.endsWith(".d.ts"))
    .sort()
    .map((name) => `boot/${name}`);

/** the inline boot script, bundled and minified, and the files it was built from */
export async function buildBoot(
  games: BuildGame[],
  manifests: Manifests,
  i18n: Record<string, string>,
  imageUrls: Record<string, string>,
  watch: boolean,
) {
  const bootImageUrls = Object.fromEntries(
    bootImages(games).map((name) => [name, imageUrls[name]]),
  );
  const result = await build({
    absWorkingDir: root,
    entryPoints: [join(root, BOOT_ENTRY)],
    bundle: true,
    write: false,
    metafile: true,
    format: "iife",
    minify: true,
    target: "es2019",
    logLevel: "silent",
    define: {
      __I18N__: JSON.stringify(i18n),
      __IMG__: JSON.stringify(bootImageUrls),
      __DEV__: String(watch),
      __EXT__: bootDefine(manifests),
    },
    plugins: [
      {
        // the games' tables go in before esbuild reads a module, as they did for the one file
        name: "boot-games",
        setup: (pluginBuild) =>
          pluginBuild.onLoad({ filter: /\.ts$/ }, (args) => ({
            contents: bootSource(readFileSync(args.path, "utf8"), games),
            loader: "ts",
          })),
      },
    ],
  });
  // terser squeezes a few dozen more bytes out of esbuild's output; the boot script is on every
  // page
  const code = (
    await minify(noExport(result.outputFiles[0].text), {
      ecma: 2020,
      compress: { passes: 3, unsafe_arrows: true },
      format: { comments: false },
    })
  ).code as string;
  return {
    code,
    /** the sources it was made from, for the watcher */
    inputs: Object.keys(result.metafile.inputs).map((input) => join(root, input)),
  };
}
