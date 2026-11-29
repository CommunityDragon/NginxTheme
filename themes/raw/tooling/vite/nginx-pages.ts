// Turns the built listing page (src/pages/_listing.html in its layout) into the two files nginx's
// fancyindex wraps around its listing: everything before the listing marker becomes the header,
// everything after its </h1> the footer. The page's
// stylesheet and entry chunk are inlined, so a listing needs no request before first paint, and
// the only chunk left in the output is the one the entry import()s.
//
// Every assumption the inlining relies on is checked, and a build that breaks one fails.
import { basename } from "node:path";
import type { Plugin, Rollup } from "vite";
import { listingHalves } from "./html.ts";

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
  /** the reference the deploy checks for on the live server, so the build checks it too */
  mark: { file: string; re: RegExp };
  /** the built listing page (its path under Vite's root), the header and the footer */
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
    template: "src/pages/_listing.html",
    header: "nginx-before.html",
    footer: "nginx-after.html",
  };
  // `vite build --minify false` keeps helper names in the code; its output is for diffing only
  let unminified = false;

  return {
    name: "nginx-pages",
    apply: "build",
    enforce: "post",
    configResolved(config) {
      unminified = config.build.minify === false;
    },
    // post: after Vite has written the template's tags and filled in the import() preload lists
    generateBundle: {
      order: "post",
      handler(_outputOptions, bundle) {
        const fail: (message: string) => never = (message) => this.error(`nginx-pages: ${message}`);
        const { entry: entryName, lazy: lazyName } = options.inline;

        const template = bundle[files.template];
        if (template?.type !== "asset") return fail(`no ${files.template} in the bundle`);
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
        if (pageChunk.imports.length || lazyChunk.imports.length)
          fail(
            `a shared chunk would load from the inlined page: ${[...pageChunk.imports, ...lazyChunk.imports]}`,
          );
        if (pageChunk.dynamicImports.join() !== lazyChunk.fileName)
          fail(
            `${entryName} must import() only ${lazyChunk.fileName}, not ${pageChunk.dynamicImports}`,
          );
        if (lazyChunk.viteMetadata?.importedCss.size)
          fail(`${lazyName} imports CSS; import it with ?inline`);
        const stylesheets = [...(pageChunk.viteMetadata?.importedCss ?? [])];
        if (stylesheets.length !== 1)
          fail(`expected one stylesheet for the page, got ${stylesheets.length}`);
        const stylesheetName = stylesheets[0];
        const stylesheet = bundle[stylesheetName];
        if (stylesheet?.type !== "asset") return fail(`${stylesheetName} is not in the bundle`);

        // Inlined code runs with the listing's URL as its base, so the chunk Rollup imports by a
        // path relative to its own folder is imported by its absolute URL instead.
        let pageScript = pageChunk.code.trim();
        const relativeImport = JSON.stringify(`./${basename(lazyChunk.fileName)}`);
        if (!occursOnce(pageScript, relativeImport))
          fail(`${entryName} must name ${lazyChunk.fileName} once, as ${relativeImport}`);
        pageScript = pageScript.replace(relativeImport, () =>
          JSON.stringify(options.base + lazyChunk.fileName),
        );
        if (/\bimport\.meta\b/.test(pageScript))
          fail(`${entryName} uses import.meta, which an inline classic script can't`);
        if (!unminified && /__vite/i.test(pageScript))
          fail(`${entryName} still holds a Vite marker or helper`);
        const moduleSyntax = this.parse(pageScript).body.find((node) =>
          /^(Import|Export)/.test(node.type),
        );
        if (moduleSyntax) fail(`${entryName} has a top-level ${moduleSyntax.type}`);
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
        for (const { label, text, closingTag } of inlined)
          if (text.toLowerCase().includes(closingTag) || !isAscii(text))
            fail(`the inlined ${label} contains ${closingTag} or non-ASCII`);

        // --- the template, in its two halves: <head> is in the header, </body> in the footer ---
        let before: string;
        let after: string;
        try {
          [before, after] = listingHalves(String(template.source));
        } catch (error) {
          return fail((error as Error).message);
        }
        /** `part` is once in the page, and in `half` */
        const onceIn = (half: string, part: string) =>
          occursOnce(before + after, part) && half.includes(part);

        // og:image must be an absolute URL, so it gets the origin.
        const ogImageTags = [...before.matchAll(/<meta property="og:image" content="([^"]*)">/g)];
        if (ogImageTags.length !== 1 || !onceIn(before, '"og:image"'))
          fail("expected exactly one og:image, in <head>");
        const [ogImageTag, ogImagePath] = ogImageTags[0];
        if (
          !ogImagePath.startsWith(options.base) ||
          !bundle[ogImagePath.slice(options.base.length)]
        )
          fail(`og:image ${ogImagePath} is not a file of this build`);
        before = before.replace(ogImageTag, () =>
          ogImageTag.replace(ogImagePath, options.origin + ogImagePath),
        );

        // Vite's own tags for the stylesheet and the entry make way for the inlined copies.
        const stylesheetTag = `<link rel="stylesheet" crossorigin href="${options.base}${stylesheetName}">`;
        const entryTag = `<script type="module" crossorigin src="${options.base}${pageChunk.fileName}"></script>`;
        if (!onceIn(before, stylesheetTag))
          fail(`expected Vite's stylesheet link once, in <head>: ${stylesheetTag}`);
        if (!onceIn(before, entryTag))
          fail(`expected Vite's entry script once, in <head>: ${entryTag}`);
        before = before.replace(stylesheetTag, "").replace(entryTag, "");

        // The CSS goes right after the first script, which has to be the inlined one in <head>
        // that sets the theme before anything is painted.
        const headEnd = before.indexOf("</head>");
        const firstScript = before.indexOf("<script");
        if (
          headEnd < 0 ||
          firstScript < 0 ||
          firstScript > headEnd ||
          !before.startsWith("<script>", firstScript)
        )
          fail("the first tag in <head> that is a <script> must be an inline one (data-inline)");
        const firstScriptEnd = before.indexOf("</script>", firstScript) + "</script>".length;
        before = `${before.slice(0, firstScriptEnd)}<style>${cssText}</style>${before.slice(firstScriptEnd)}`;
        // The page code goes last in <body>.
        if (!onceIn(after, "</body>")) fail("expected one </body>, in the footer");
        after = after.replace("</body>", () => `<script>${pageScript}</script></body>`);
        delete bundle[pageChunk.fileName];
        delete bundle[stylesheetName];

        // --- the two halves ---
        if (!/^<!doctype html>/i.test(before))
          fail(`${files.header} must start with <!doctype html>`);
        if (!before.endsWith(options.headerEnd))
          fail(`${files.header} must end with ${options.headerEnd}, which fancyindex continues`);
        if (!after.startsWith(options.footStart))
          fail(`${files.footer} must start with ${options.footStart}`);
        if (!after.endsWith("</html>")) fail(`${files.footer} must end with </html>`);
        if (!before.slice(0, 1024).includes('<meta charset="utf-8">'))
          fail('<meta charset="utf-8"> must be in the first 1024 bytes');

        // In <head>: the inline script, then the <style>, then the analytics script, in that order.
        const headParts = ["<script>", "<style>", "</style><script defer src=", "</head>"];
        const positions = headParts.map((part) => before.indexOf(part));
        const outOfOrder = positions.some(
          (position, index) => position < 0 || (index > 0 && position <= positions[index - 1]),
        );
        if (outOfOrder)
          fail(
            "<head> must hold the inline script, then the <style>, then the deferred analytics script",
          );

        const pages = { [files.header]: before, [files.footer]: after };
        for (const [pageName, pageText] of Object.entries(pages))
          for (const forbidden of FORBIDDEN)
            if (pageText.includes(forbidden)) fail(`${pageName} still contains ${forbidden}`);
        if (!options.mark.re.test(pages[options.mark.file] ?? ""))
          fail(`${options.mark.file} must contain ${options.mark.re}, the deploy checks it`);

        // --- references: every file is used, and every file used is in the build ---
        const scriptFiles = Object.values(bundle).filter((output) =>
          output.fileName.endsWith(".js"),
        );
        const textOf = (output: Rollup.OutputChunk | Rollup.OutputAsset) =>
          output.type === "chunk" ? output.code : String(output.source);
        for (const scriptFile of scriptFiles)
          if (/["'`]\.\.?\//.test(textOf(scriptFile)))
            fail(`${scriptFile.fileName} has a relative URL; the pages only load absolute ones`);

        // Every "<base>path/to/file" in the pages and the scripts names a file of the build.
        const referencedFiles = new Set<string>();
        const referencePattern = new RegExp(
          `${escapeRegExp(options.base)}((?:[\\w-]+/)*[\\w.-]+)`,
          "g",
        );
        for (const text of [before, after, ...scriptFiles.map(textOf)])
          for (const match of text.matchAll(referencePattern)) referencedFiles.add(match[1]);
        // the favicon lives at the site's root, not in the build
        referencedFiles.delete("favicon.ico");
        for (const fileName of referencedFiles)
          if (!bundle[fileName])
            fail(`${options.base}${fileName} is referenced but not in the build`);
        for (const fileName of Object.keys(bundle))
          if (!referencedFiles.has(fileName))
            fail(`${fileName} is in the build but nothing references it`);
        const iconLinks = [...before.matchAll(/<link rel="icon" href="([^"]*)"/g)].map(
          (match) => match[1],
        );
        if (iconLinks.join() !== "/favicon.ico")
          fail(`the favicon must stay /favicon.ico, got ${iconLinks}`);

        this.emitFile({ type: "asset", fileName: files.header, source: before });
        this.emitFile({ type: "asset", fileName: files.footer, source: after });
      },
    },
  };
}
