// The inline boot script: src/boot/boot.ts and the modules it imports, bundled with the games'
// tables written in (tooling/extensions/game-boot.ts bootSource) and the asset maps defined, then
// minified.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { build, type Metafile } from "esbuild";
import { minify } from "terser";
import { bootSource } from "../extensions/game-boot";
import { bootImages } from "../extensions/games";
import { bootDefine } from "../extensions/manifests";
import { BOOT_ENTRY, noExport, root, SOURCE_DIR, type State } from "./common";
import type { EmbedFiles } from "./embed";

/** every boot module (src/boot/*.ts, relative to src/); i18n.ts is the dictionary scripts' body,
 *  the rest is the inline script */
export const bootFiles = () =>
  readdirSync(join(SOURCE_DIR, "boot"))
    .filter((name) => name.endsWith(".ts") && !name.endsWith(".d.ts"))
    .sort()
    .map((name) => `boot/${name}`);

/** what the build has made for the script to name */
interface BuiltFiles {
  /** language -> its dictionary's hash */
  i18n: Record<string, string>;
  imageUrls: Record<string, string>;
  embed: EmbedFiles;
}

/** the inline boot script, bundled and minified, and the files it was built from */
export async function buildBoot(
  { games, manifests, watch }: State,
  { i18n, imageUrls, embed }: BuiltFiles,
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
      __EMBED__: JSON.stringify(embed),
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
  const cycle = findCycle(result.metafile.inputs);
  if (cycle) {
    throw new Error(`boot modules import each other in a circle: ${cycle.join(" -> ")}`);
  }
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

/** the first import cycle among the bundled modules, as a list of paths, or undefined. esbuild
 *  bundles a cycle without a word, and one can run a module before what it imports is set up,
 *  so the build fails on it (vite.config.ts does the same for the rest of the theme). */
function findCycle(inputs: Metafile["inputs"]): string[] | undefined {
  const done = new Set<string>();
  const path: string[] = [];
  const visit = (file: string): string[] | undefined => {
    if (path.includes(file)) {
      return [...path.slice(path.indexOf(file)), file];
    }
    if (done.has(file)) {
      return;
    }
    path.push(file);
    for (const { path: next, kind } of inputs[file]?.imports ?? []) {
      if (kind !== "import-statement") {
        continue;
      }
      const cycle = visit(next);
      if (cycle) {
        return cycle;
      }
    }
    path.pop();
    done.add(file);
  };
  for (const file of Object.keys(inputs)) {
    const cycle = visit(file);
    if (cycle) {
      return cycle;
    }
  }
}
