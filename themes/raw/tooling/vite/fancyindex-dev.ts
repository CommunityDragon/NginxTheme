// `vite` and `vite preview` answer folder URLs the way raw's nginx does: the header, the listing
// table fancyindex would write (rendered from raw's /json/ API by fancyindex.ts), then the footer.
// A folder raw answers with a status page's code (STATUS_PAGES: a 404, a 5xx) gets that page, with
// that code, as a browser does from the vhost's error_page lines; each is also at its own URL in
// the base (/.theme/404.html), to look at.
//   dev      the pages are src/pages/ as Vite serves them, so every edit shows at once
//   preview  they are the built files (nginx-before.html, nginx-after.html, 404.html, ...), the
//            bytes production serves
// Under /cn/ the same folders get the Chinese pages (chinese.ts; in preview, those of dist/cn/).
// Everything else outside the base is raw's own: upstreamProxy() passes it through, a missing
// file's 404 among them.
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { Connect, Plugin, ProxyOptions, ResolvedConfig } from "vite";
import { CN, splitEdition } from "../../../../shared/tooling/editions.ts";
import { LISTING_PAGE, STATUS_PAGES } from "../../../../shared/tooling/pages.ts";
import { inChinese, readWords } from "./chinese.ts";
import { type Entry, filterEntries, table } from "./fancyindex.ts";
import { listingHalves } from "./html.ts";

export interface FancyindexDevOptions {
  /** the server whose folders are listed */
  upstream: string;
  /** folder URLs that are not listings (raw's JSON API, thumbnails, the theme folder) */
  skip: RegExp;
  /** the built header and footer, in the build's outDir */
  files?: { header: string; footer: string };
}

/** where the pages are, relative to Vite's root */
const PAGES_DIR = "src/pages";
// fancyindex reads the folder on every request; /json/ is fetched again after this long
const LISTING_CACHE_MS = 60_000;

/** `text` with the characters that mean something in a regular expression escaped. */
const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Gives the listing's two halves: `before` ends with the <h1> the table continues. */
type PageHalves = (url: string) => Promise<[before: string, after: string]>;
/** Gives the status page built as `file` (a key of STATUS_PAGES), served at `url`. */
type StatusPage = (file: string, url: string) => Promise<string>;

/** The status page nginx sends with `status`, if any. */
const statusPageFor = (status: number) =>
  Object.keys(STATUS_PAGES).find((file) => STATUS_PAGES[file].includes(status));

export function fancyindexDev(options: FancyindexDevOptions): Plugin {
  const files = options.files ?? { header: "nginx-before.html", footer: "nginx-after.html" };
  const listingCache = new Map<string, { fetchedAt: number; entries: Entry[] }>();

  // The folder's entries as fancyindex lists them, or raw's status when it answers the URL with
  // anything but a listing (a 404, a redirect).
  async function listing(pathname: string): Promise<Entry[] | number> {
    const cached = listingCache.get(pathname);
    if (cached && Date.now() - cached.fetchedAt < LISTING_CACHE_MS) {
      return structuredClone(cached.entries);
    }
    const response = await fetch(`${options.upstream}/json${pathname}`, { redirect: "manual" });
    if (!response.ok) {
      return response.status;
    }
    const entries = filterEntries((await response.json()) as Entry[]);
    listingCache.set(pathname, { fetchedAt: Date.now(), entries });
    return structuredClone(entries);
  }

  // The middleware that answers a folder URL with a listing or a status page, and a status page's
  // own URL with it; anything else goes on to Vite.
  const servePages =
    (pageHalves: PageHalves, statusPage: StatusPage, base: string): Connect.NextHandleFunction =>
    async (request, response, next) => {
      try {
        const url = request.url ?? "/";
        const queryStart = url.indexOf("?");
        const fullPath = queryStart < 0 ? url : url.slice(0, queryStart);
        const { url: pathname } = splitEdition(fullPath);
        const query = queryStart < 0 ? "" : url.slice(queryStart + 1);
        if (!["GET", "HEAD"].includes(request.method ?? "")) {
          return next();
        }
        const send = (status: number, body: string) => {
          response.writeHead(status, {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
          });
          response.end(request.method === "HEAD" ? undefined : body);
        };

        const viewed = Object.keys(STATUS_PAGES).find((file) => pathname === base + file);
        if (viewed) {
          return send(200, await statusPage(viewed, url));
        }
        if (!pathname.endsWith("/") || options.skip.test(pathname)) {
          return next();
        }

        const entries = await listing(pathname);
        if (typeof entries === "number") {
          // the vhost sends its status pages to browsers only; the proxy passes on raw's answer
          const file = statusPageFor(entries);
          if (!file || !request.headers.accept?.includes("text/html")) {
            return next();
          }
          return send(entries, await statusPage(file, url));
        }
        const [before, after] = await pageHalves(url);
        // nginx sorts by the raw query string and shows the decoded path
        send(200, before + table(decodeURIComponent(pathname), entries, query) + after);
      } catch (error) {
        next(error);
      }
    };

  // After Vite's own URLs (which point at the base, the theme folder), print where the listings and
  // the status pages are.
  const alsoPrintListingUrls = (server: {
    config: ResolvedConfig;
    resolvedUrls: { local: string[] } | null;
    printUrls: () => void;
  }) => {
    const printViteUrls = server.printUrls.bind(server);
    server.printUrls = () => {
      printViteUrls();
      for (const localUrl of server.resolvedUrls?.local ?? []) {
        server.config.logger.info(
          `  ➜  Listings: ${new URL("/", localUrl).href} (${options.upstream})`,
        );
        const statusUrls = Object.keys(STATUS_PAGES).map((file) => new URL(file, localUrl).href);
        server.config.logger.info(`  ➜  Status pages: ${statusUrls.join(", ")}`);
      }
    };
  };

  return {
    name: "fancyindex-dev",
    configureServer(server) {
      // a page as Vite serves it (tooling/vite/pages.ts puts it into the layout)
      const devPage = async (name: string, url: string) => {
        const page = `/${PAGES_DIR}/${name}`;
        const source = await readFile(resolve(server.config.root, page.slice(1)), "utf8");
        const html = await server.transformIndexHtml(page, source, url);
        const { root } = server.config;
        return splitEdition(url).edition === "cn" ? inChinese(html, readWords(root), root) : html;
      };
      // the listing cut and collapsed the way the build does
      const devPageHalves: PageHalves = async (url) =>
        listingHalves(await devPage(LISTING_PAGE, url));
      const devStatusPage: StatusPage = (file, url) => devPage(`_${file}`, url);
      // used directly, not returned: it runs before Vite's own middlewares and the proxy
      server.middlewares.use(servePages(devPageHalves, devStatusPage, server.config.base));
      alsoPrintListingUrls(server);
    },
    configurePreviewServer(server) {
      const outDir = resolve(server.config.root, server.config.build.outDir);
      // the built pages, exactly as production serves them
      const built = (file: string, url: string) => {
        const folder = splitEdition(url).edition === "cn" ? CN.folder : "";
        return readFile(resolve(outDir, folder, file), "utf8");
      };
      const builtPageHalves: PageHalves = async (url) => [
        await built(files.header, url),
        await built(files.footer, url),
      ];
      const builtStatusPage: StatusPage = built;
      server.middlewares.use(servePages(builtPageHalves, builtStatusPage, server.config.base));
      alsoPrintListingUrls(server);
    },
  };
}

/** The dev and preview proxy: every URL outside `base` goes to `upstream`, as it would on raw. */
export function upstreamProxy(upstream: string, base: string): Record<string, ProxyOptions> {
  const upstreamOrigin = new RegExp(`^https?://${escapeRegExp(new URL(upstream).host)}(?=/|$)`);
  return {
    // in dev, Vite puts the base in front of the template's root URLs, /favicon.ico among them
    [`^${escapeRegExp(base)}favicon\\.ico$`]: {
      target: upstream,
      changeOrigin: true,
      rewrite: () => "/favicon.ico",
    },
    [`^/(?!${escapeRegExp(base.slice(1))})`]: {
      target: upstream,
      changeOrigin: true,
      rewrite: (url) => splitEdition(url).url,
      // raw redirects a folder without its slash to an absolute URL; keep the browser here
      configure: (proxy) =>
        proxy.on("proxyRes", (upstreamResponse) => {
          const { location } = upstreamResponse.headers;
          if (location) {
            upstreamResponse.headers.location = location.replace(upstreamOrigin, "") || "/";
          }
        }),
    },
  };
}
