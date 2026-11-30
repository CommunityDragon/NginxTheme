// The inline boot script: src/boot/boot.ts and the modules it imports, bundled with the games'
// tables written in (tooling/extensions/game-boot.ts bootSource) and the asset maps defined, then
// minified.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { build } from "esbuild";
import { minify } from "terser";
import { bootSource } from "../extensions/game-boot";
import { bootImages, type G } from "../extensions/games";
import { bootDefine, type Manifests } from "../extensions/manifests";
import { noExport, root, SRC } from "./common";

/** every boot module (src/boot/*.ts, relative to src/); i18n.ts is the dictionary scripts' body, the
 *  rest is the inline script */
export const bootFiles = () =>
  readdirSync(join(SRC, "boot"))
    .filter((f) => f.endsWith(".ts") && !f.endsWith(".d.ts"))
    .sort()
    .map((f) => `boot/${f}`);

export async function buildBoot(
  gs: G[],
  ms: Manifests,
  i18n: Record<string, string>,
  img: Record<string, string>,
  watch: boolean,
) {
  const bootImg = Object.fromEntries(bootImages(gs).map((k) => [k, img[k]]));
  const r = await build({
    absWorkingDir: root,
    entryPoints: [join(SRC, "boot/boot.ts")],
    bundle: true,
    write: false,
    metafile: true,
    format: "iife",
    minify: true,
    target: "es2019",
    logLevel: "silent",
    define: {
      __I18N__: JSON.stringify(i18n),
      __IMG__: JSON.stringify(bootImg),
      __DEV__: String(watch),
      __EXT__: bootDefine(ms),
    },
    plugins: [
      {
        // the games' tables go in before esbuild reads a module, as they did for the one file
        name: "boot-games",
        setup: (b) =>
          b.onLoad({ filter: /\.ts$/ }, (a) => ({
            contents: bootSource(readFileSync(a.path, "utf8"), gs),
            loader: "ts",
          })),
      },
    ],
  });
  // terser squeezes a few dozen more bytes out of esbuild's output; the boot script is on every page
  const code = (
    await minify(noExport(r.outputFiles[0].text), {
      ecma: 2020,
      compress: { passes: 3, unsafe_arrows: true },
      format: { comments: false },
    })
  ).code as string;
  return {
    code,
    /** the sources it was made from, for the watcher */
    inputs: Object.keys(r.metafile.inputs).map((f) => join(root, f)),
  };
}
