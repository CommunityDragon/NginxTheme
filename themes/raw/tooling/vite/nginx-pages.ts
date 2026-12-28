// Turns the built layout (src/pages/_layout.html, the build's one HTML entry) into raw's pages:
// every page of src/pages/ (shared/tooling/pages.ts) is put into it, with the page's stylesheet and
// entry chunk inlined, so a page needs no request before first paint, and the only chunk left in
// the output is the one the entry import()s. Then
//   the listing (_listing.html)        is cut in the two files nginx's fancyindex wraps around its
//                                      listing: everything before the listing marker becomes the
//                                      header, everything after its </h1> the footer;
//   a status page (_404.html, ...)     is one whole file, which the vhost's error_page sends.
// Each is written twice, the second time in Chinese under cn/ (chinese.ts).
// pages.json lists what was written, for the deploy (install-theme.sh).
//
// Every assumption the inlining relies on is checked, and a build that breaks one fails.
import { readFileSync } from "node:fs";
import { basename, relative, resolve } from "node:path";
import type { Plugin, Rollup } from "vite";
import { CN, type Edition, onlyEdition } from "../../../../shared/tooling/editions.ts";
import {
  checkStatusPages,
  compose,
  expandIncludes,
  listPages,
  MANIFEST,
  type Page,
  pagesManifest,
} from "../../../../shared/tooling/pages.ts";
import { inChinese, missingScriptWords, readWords, WORDS_FILE } from "./chinese.ts";
import { collapse, listingHalves } from "./html.ts";

export interface NginxPagesOptions {
  /** the header has to end with this, which fancyindex continues */
  headerEnd: string;
  /** the footer has to start with this */
  footStart: string;
  /** the build's base, which every theme file is served under */
  base: string;
  /** og:image has to be an absolute URL, so it gets this origin */
  origin: string;
  /** the chunk names of the entry that gets inlined and of the one chunk it import()s */
  inline: { entry: string; lazy: string };
  /** the reference the deploy checks for in each live page (the listing's footer), so the build
   *  checks it too */
  mark: RegExp;
  /** the built layout (its path under Vite's root), and the listing's header and footer */
  files?: { template: string; header: string; footer: string };
}

// None of these may survive into a page: a template placeholder, a source or dev-server path, an
// unhashed asset, a comment, or a tag Vite adds that the inlining should have replaced.
const FORBIDDEN = [
  "{{",
  "/src/",
  "/@vite",
  "data-inline",
  "<!--",
  "vite-ignore",
  'rel="modulepreload"',
  'type="module"',
  'rel="stylesheet"',
  '"./',
  "'./",
];

/** True when `part` occurs exactly once in `text`. */
const occursOnce = (text: string, part: string) => text.split(part).length === 2;
/** `text` with the characters that mean something in a regular expression escaped. */
const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** True when `text` holds only printable ASCII, tabs and line breaks. */
const isAscii = (text: string) => /^[\x20-\x7e\t\n\r]*$/.test(text);

export function nginxPages(options: NginxPagesOptions): Plugin {
  const files = options.files ?? {
    template: "src/pages/_layout.html",
    header: "nginx-before.html",
    footer: "nginx-after.html",
  };
  // `vite build --minify false` keeps helper names in the code; its output is for diffing only
  let unminified = false;
  let root = "";

  return {
    name: "nginx-pages",
    apply: "build",
    enforce: "post",
    configResolved(config) {
      unminified = config.build.minify === false;
      root = config.root;
    },
    // post: after Vite has written the template's tags and filled in the import() preload lists
    generateBundle: {
      order: "post",
      handler(_outputOptions, bundle) {
        const fail: (message: string) => never = (message) => this.error(`nginx-pages: ${message}`);
        const { entry: entryName, lazy: lazyName } = options.inline;

        const template = bundle[files.template];
        if (template?.type !== "asset") {
          return fail(`no ${files.template} in the bundle`);
        }
        delete bundle[files.template];

        // --- chunks: the entry, inlined, and the one chunk it loads with import() ---
        const chunks = Object.values(bundle).filter(
          (output): output is Rollup.OutputChunk => output.type === "chunk",
        );
        const pageChunk = chunks.find((chunk) => chunk.isEntry && chunk.name === entryName);
        const lazyChunk = chunks.find(
          (chunk) => !chunk.isEntry && chunk.isDynamicEntry && chunk.name === lazyName,
        );
        if (!pageChunk || !lazyChunk || chunks.length !== 2) {
          const chunkNames = chunks.map((chunk) => chunk.fileName);
          return fail(`expected the chunks ${entryName} and ${lazyName}, got ${chunkNames}`);
        }
        if (pageChunk.imports.length || lazyChunk.imports.length) {
          fail(
            `a shared chunk would load from the inlined page: ${[...pageChunk.imports, ...lazyChunk.imports]}`,
          );
        }
        if (pageChunk.dynamicImports.join() !== lazyChunk.fileName) {
          fail(
            `${entryName} must import() only ${lazyChunk.fileName}, not ${pageChunk.dynamicImports}`,
          );
        }
        if (lazyChunk.viteMetadata?.importedCss.size) {
          fail(`${lazyName} imports CSS; import it with ?inline`);
        }
        const stylesheets = [...(pageChunk.viteMetadata?.importedCss ?? [])];
        if (stylesheets.length !== 1) {
          fail(`expected one stylesheet for the page, got ${stylesheets.length}`);
        }
        const stylesheetName = stylesheets[0];
        const stylesheet = bundle[stylesheetName];
        if (stylesheet?.type !== "asset") {
          return fail(`${stylesheetName} is not in the bundle`);
        }

        // Inlined code runs with the listing's URL as its base, so the chunk Rollup imports by a
        // path relative to its own folder is imported by its absolute URL instead.
        let pageScript = pageChunk.code.trim();
        const relativeImport = JSON.stringify(`./${basename(lazyChunk.fileName)}`);
        if (!occursOnce(pageScript, relativeImport)) {
          fail(`${entryName} must name ${lazyChunk.fileName} once, as ${relativeImport}`);
        }
        pageScript = pageScript.replace(relativeImport, () =>
          JSON.stringify(options.base + lazyChunk.fileName),
        );
        if (/\bimport\.meta\b/.test(pageScript)) {
          fail(`${entryName} uses import.meta, which an inline classic script can't`);
        }
        if (!unminified && /__vite/i.test(pageScript)) {
          fail(`${entryName} still holds a Vite marker or helper`);
        }
        const moduleSyntax = this.parse(pageScript).body.find((node) =>
          /^(Import|Export)/.test(node.type),
        );
        if (moduleSyntax) {
          fail(`${entryName} has a top-level ${moduleSyntax.type}`);
        }
        // the inline <script> is classic, not a module: keep its top-level names out of the global
        // scope
        pageScript = `(()=>{${pageScript}})();`;
        const cssText = String(stylesheet.source).trim();

        // Neither may end its own tag early, and both must be ASCII (the pages carry no charset of
        // their own for nginx to send).
        const inlined = [
          { label: "code", text: pageScript, closingTag: "</script" },
          { label: "CSS", text: cssText, closingTag: "</style" },
        ];
        for (const { label, text, closingTag } of inlined) {
          if (text.toLowerCase().includes(closingTag) || !isAscii(text)) {
            fail(`the inlined ${label} contains ${closingTag} or non-ASCII`);
          }
        }

        // --- the pages, each in the layout ---
        let pages: Page[];
        try {
          pages = listPages(resolve(root, "src/pages"));
          checkStatusPages(pages);
        } catch (error) {
          return fail((error as Error).message);
        }
        const layout = String(template.source);
        /** every file written for a page, by name */
        const outputs = new Map<string, string>();
        const words = readWords(root);
        const missing = new Set(missingScriptWords(words, root));
        /** puts one edition's files of `page` in `outputs` */
        const writePage = (page: Page, edition: Edition) => {
          const where = relative(root, page.file);
          if (page.kind === "index" || page.kind === "page") {
            return fail(`${where}: raw has no pages of its own, only the listing and status pages`);
          }
          // the listing in its two halves (<head> is in the header, </body> in the footer), or a
          // status page whole
          let parts: string[];
          try {
            const source = expandIncludes(readFileSync(page.file, "utf8"), page.file);
            const written = compose(
              onlyEdition(layout, edition),
              onlyEdition(source, edition),
              where,
            );
            const html = edition === "cn" ? inChinese(written, words, root, missing) : written;
            parts = page.kind === "listing" ? listingHalves(html) : [collapse(html)];
          } catch (error) {
            return fail((error as Error).message);
          }
          const folder = edition === "cn" ? CN.folder : "";
          const names = (page.kind === "listing" ? [files.header, files.footer] : [page.out]).map(
            (name) => folder + name,
          );
          const last = parts.length - 1;
          /** `part` is once in the page, and in its part `index` */
          const onceIn = (index: number, part: string) =>
            occursOnce(parts.join(""), part) && parts[index].includes(part);

          // og:image must be an absolute URL, so it gets the origin.
          const ogImageTags = [
            ...parts[0].matchAll(/<meta property="og:image" content="([^"]*)">/g),
          ];
          if (ogImageTags.length !== 1 || !onceIn(0, '"og:image"')) {
            fail(`${where}: expected exactly one og:image, in <head>`);
          }
          const [ogImageTag, ogImagePath] = ogImageTags[0];
          if (
            !ogImagePath.startsWith(options.base) ||
            !bundle[ogImagePath.slice(options.base.length)]
          ) {
            fail(`og:image ${ogImagePath} is not a file of this build`);
          }
          parts[0] = parts[0].replace(ogImageTag, () =>
            ogImageTag.replace(ogImagePath, options.origin + ogImagePath),
          );

          // Vite's own tags for the stylesheet and the entry make way for the inlined copies.
          const stylesheetTag = `<link rel="stylesheet" crossorigin href="${options.base}${stylesheetName}">`;
          const entryTag = `<script type="module" crossorigin src="${options.base}${pageChunk.fileName}"></script>`;
          if (!onceIn(0, stylesheetTag)) {
            fail(`${where}: expected Vite's stylesheet link once, in <head>: ${stylesheetTag}`);
          }
          if (!onceIn(0, entryTag)) {
            fail(`${where}: expected Vite's entry script once, in <head>: ${entryTag}`);
          }
          parts[0] = parts[0].replace(stylesheetTag, "").replace(entryTag, "");

          // The CSS goes right after the first script, which has to be the inlined one in <head>
          // that sets the theme before anything is painted.
          const head = parts[0];
          const headEnd = head.indexOf("</head>");
          const firstScript = head.indexOf("<script");
          if (
            headEnd < 0 ||
            firstScript < 0 ||
            firstScript > headEnd ||
            !head.startsWith("<script>", firstScript)
          ) {
            fail("the first tag in <head> that is a <script> must be an inline one (data-inline)");
          }
          const firstScriptEnd = head.indexOf("</script>", firstScript) + "</script>".length;
          parts[0] = `${head.slice(0, firstScriptEnd)}<style>${cssText}</style>${head.slice(firstScriptEnd)}`;
          // The page code goes last in <body>.
          if (!onceIn(last, "</body>")) {
            fail(`${where}: expected one </body>, in ${names[last]}`);
          }
          parts[last] = parts[last].replace(
            "</body>",
            () => `<script>${pageScript}</script></body>`,
          );

          // --- the page's files ---
          if (!/^<!doctype html>/i.test(parts[0])) {
            fail(`${names[0]} must start with <!doctype html>`);
          }
          if (page.kind === "listing" && !parts[0].endsWith(options.headerEnd)) {
            fail(`${names[0]} must end with ${options.headerEnd}, which fancyindex continues`);
          }
          if (page.kind === "listing" && !parts[last].startsWith(options.footStart)) {
            fail(`${names[last]} must start with ${options.footStart}`);
          }
          if (!parts[last].endsWith("</html>")) {
            fail(`${names[last]} must end with </html>`);
          }
          if (!parts[0].slice(0, 1024).includes('<meta charset="utf-8">')) {
            fail(`${names[0]}: <meta charset="utf-8"> must be in the first 1024 bytes`);
          }

          // In <head>: the inline script, then the <style>, in that order (nginx adds the tag
          // script before </head>).
          const headParts = ["<script>", "<style>", "</style>", "</head>"];
          const positions = headParts.map((part) => parts[0].indexOf(part));
          const outOfOrder = positions.some(
            (position, index) => position < 0 || (index > 0 && position <= positions[index - 1]),
          );
          if (outOfOrder) {
            fail(`${names[0]}: <head> must hold the inline script, then the <style>`);
          }
          const iconLinks = [...parts[0].matchAll(/<link rel="icon" href="([^"]*)"/g)].map(
            (match) => match[1],
          );
          if (iconLinks.join() !== "/favicon.ico") {
            fail(`${names[0]}: the favicon must stay /favicon.ico, got ${iconLinks}`);
          }
          if (!options.mark.test(parts[last])) {
            fail(`${names[last]} must contain ${options.mark}, the deploy checks it`);
          }
          names.forEach((name, index) => outputs.set(name, parts[index]));
        };

        for (const page of pages) {
          writePage(page, "global");
          writePage(page, "cn");
        }
        if (missing.size) {
          this.warn(`no Chinese (${WORDS_FILE}) for:\n  ${[...missing].join("\n  ")}`);
        }

        delete bundle[pageChunk.fileName];
        delete bundle[stylesheetName];

        for (const [pageName, pageText] of outputs) {
          for (const forbidden of FORBIDDEN) {
            if (pageText.includes(forbidden)) {
              fail(`${pageName} still contains ${forbidden}`);
            }
          }
        }

        // --- references: every file is used, and every file used is in the build ---
        const scriptFiles = Object.values(bundle).filter((output) =>
          output.fileName.endsWith(".js"),
        );
        const textOf = (output: Rollup.OutputChunk | Rollup.OutputAsset) =>
          output.type === "chunk" ? output.code : String(output.source);
        for (const scriptFile of scriptFiles) {
          if (/["'`]\.\.?\//.test(textOf(scriptFile))) {
            fail(`${scriptFile.fileName} has a relative URL; the pages only load absolute ones`);
          }
        }

        // Every "<base>path/to/file" in the pages and the scripts names a file of the build.
        const referencedFiles = new Set<string>();
        const referencePattern = new RegExp(
          `${escapeRegExp(options.base)}((?:[\\w-]+/)*[\\w.-]+)`,
          "g",
        );
        for (const text of [...outputs.values(), ...scriptFiles.map(textOf)]) {
          for (const match of text.matchAll(referencePattern)) {
            referencedFiles.add(match[1]);
          }
        }
        // the favicon lives at the site's root, not in the build
        referencedFiles.delete("favicon.ico");
        for (const fileName of referencedFiles) {
          if (!bundle[fileName]) {
            fail(`${options.base}${fileName} is referenced but not in the build`);
          }
        }
        for (const fileName of Object.keys(bundle)) {
          if (!referencedFiles.has(fileName)) {
            fail(`${fileName} is in the build but nothing references it`);
          }
        }

        for (const [fileName, source] of outputs) {
          this.emitFile({ type: "asset", fileName, source });
        }
        const manifest = pagesManifest(pages, { header: files.header, footer: files.footer });
        this.emitFile({
          type: "asset",
          fileName: MANIFEST,
          source: `${JSON.stringify(manifest, null, 2)}\n`,
        });
      },
    },
  };
}
