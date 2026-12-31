// The page in a frame on somebody else's page (src/embed), a bundle of its own beside the site's: it has nothing of
// core, and the site's files stay as they are without it. The boot script gets the addresses of its script and its
// styles, and the views that can be embedded: every extension with a file embed.tsx.
import { existsSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import type { OutputBundle, PluginContext, RollupOutput } from "rollup";
import { build } from "vite";
import { extensionsDir } from "../extensions/manifests";
import { BASE, EMBED_ENTRY, root, SOURCE_DIR, type State } from "./common";
import { cssPlugin } from "./css";
import { preload } from "./preload";
import { extensionStrings } from "./strings";

/** what the boot script knows of it (__EMBED__ in src/boot/env.d.ts) */
export interface EmbedFiles {
  script: string;
  styles: string;
  logo: string;
  views: string[];
}

/** the extensions whose view can be embedded; the view has the extension's name */
const embeddable = () =>
  readdirSync(extensionsDir(SOURCE_DIR))
    .filter((id) => existsSync(join(extensionsDir(SOURCE_DIR), id, "embed.tsx")))
    .sort();

export const buildEmbed = (state: State) =>
  build({
    configFile: false,
    root,
    base: BASE,
    mode: state.watch ? "development" : "production",
    logLevel: "warn",
    publicDir: false,
    esbuild: { jsx: "automatic", jsxImportSource: "preact" },
    plugins: [preload(), extensionStrings(), cssPlugin(state)],
    worker: { format: "es" },
    build: {
      write: false,
      target: "es2020",
      assetsDir: "v5",
      modulePreload: { polyfill: false },
      minify: state.watch ? false : "terser",
      terserOptions: { compress: { passes: 2 }, format: { comments: false } },
      rollupOptions: {
        input: { embed: EMBED_ENTRY },
        output: {
          entryFileNames: "v5/[name].[hash:6].js",
          chunkFileNames: "v5/embed-[name].[hash:8].js",
          assetFileNames: "v5/[name].[hash:6][extname]",
          // what two views share is a file of its own, unless it is next to nothing
          experimentalMinChunkSize: 500,
        },
      },
    },
  }) as Promise<RollupOutput>;

/** puts its files beside the site's. Both have the same workers, under the same names */
export function emitEmbed(
  ctx: PluginContext,
  { output }: RollupOutput,
  bundle: OutputBundle,
): Omit<EmbedFiles, "logo"> {
  const files = { script: "", styles: "", views: embeddable() };
  for (const file of output) {
    const source = file.type === "chunk" ? file.code : file.source;
    if (file.type === "chunk") {
      const site = file.moduleIds.find((id) => /\/src\/(?:core|api)\/(?!route\.ts)/.test(id));
      if (site) {
        throw new Error(
          `the embedded page would load ${relative(root, site)}, which is the site's`,
        );
      }
      for (const id of file.moduleIds.filter((name) => name.startsWith(root))) {
        ctx.addWatchFile(id.split("?")[0]);
      }
    }
    if (file.type === "chunk" && file.isEntry) {
      files.script = BASE + file.fileName;
      files.styles =
        [...(file.viteMetadata?.importedCss ?? [])].map((name) => BASE + name)[0] ?? "";
    }
    if (!bundle[file.fileName]) {
      ctx.emitFile({ type: "asset", fileName: file.fileName, source });
    }
  }
  return files;
}
