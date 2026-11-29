// `vite` and `vite preview` answer folder URLs the way raw's nginx does: the header, the listing
// table fancyindex would write (rendered from raw's /json/ API by fancyindex.ts), then the footer.
//   dev      the header and footer are src/pages/_listing.html as Vite serves it, so every edit
//            shows at once
//   preview  they are the built nginx-before.html and nginx-after.html, the bytes production serves
// Everything else outside the base is raw's own: upstreamProxy() passes it through.
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { Connect, Plugin, ProxyOptions, ResolvedConfig } from "vite";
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

/** the listing page, relative to Vite's root */
const LISTING_PAGE = "src/pages/_listing.html";
// fancyindex reads the folder on every request; /json/ is fetched again after this long
const LISTING_CACHE_MS = 60_000;

/** `text` with the characters that mean something in a regular expression escaped. */
const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Gives the listing's two halves: `before` ends with the <h1> the table continues. */
type PageHalves = (url: string) => Promise<[before: string, after: string]>;

export function fancyindexDev(options: FancyindexDevOptions): Plugin {
  const files = options.files ?? { header: "nginx-before.html", footer: "nginx-after.html" };
  const listingCache = new Map<string, { fetchedAt: number; entries: Entry[] }>();

  // The folder's entries as fancyindex lists them, or null when raw answers the URL with
  // anything but a listing (a 404, a redirect), which the proxy then passes on as it is.
  async function listing(pathname: string): Promise<Entry[] | null> {
    const cached = listingCache.get(pathname);
    if (cached && Date.now() - cached.fetchedAt < LISTING_CACHE_MS)
      return structuredClone(cached.entries);
    const response = await fetch(`${options.upstream}/json${pathname}`, { redirect: "manual" });
    if (!response.ok) return null;
    const entries = filterEntries((await response.json()) as Entry[]);
    listingCache.set(pathname, { fetchedAt: Date.now(), entries });
    return structuredClone(entries);
  }

  // The middleware that answers a folder URL with a listing page; anything else goes on to Vite.
  const servePageForFolders =
    (pageHalves: PageHalves): Connect.NextHandleFunction =>
    async (request, response, next) => {
      try {
        const url = request.url ?? "/";
        const queryStart = url.indexOf("?");
        const pathname = queryStart < 0 ? url : url.slice(0, queryStart);
        const query = queryStart < 0 ? "" : url.slice(queryStart + 1);
        const isRead = ["GET", "HEAD"].includes(request.method ?? "");
        if (!isRead || !pathname.endsWith("/") || options.skip.test(pathname)) return next();

        const entries = await listing(pathname);
        if (!entries) return next();
        const [before, after] = await pageHalves(url);
        // nginx sorts by the raw query string and shows the decoded path
        const body = before + table(decodeURIComponent(pathname), entries, query) + after;
        response.writeHead(200, {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store",
        });
        response.end(request.method === "HEAD" ? undefined : body);
      } catch (error) {
        next(error);
      }
    };

  // After Vite's own URLs (which point at the base, the theme folder), print where the listings are.
  const alsoPrintListingUrls = (server: {
    config: ResolvedConfig;
    resolvedUrls: { local: string[] } | null;
    printUrls: () => void;
  }) => {
    const printViteUrls = server.printUrls.bind(server);
    server.printUrls = () => {
      printViteUrls();
      for (const localUrl of server.resolvedUrls?.local ?? [])
        server.config.logger.info(
          `  ➜  Listings: ${new URL("/", localUrl).href} (${options.upstream})`,
        );
    };
  };

  return {
    name: "fancyindex-dev",
    configureServer(server) {
      const templateFile = resolve(server.config.root, LISTING_PAGE);
      // the listing as Vite serves it, cut and collapsed the way the build does
      const devPageHalves: PageHalves = async (url) => {
        const template = await readFile(templateFile, "utf8");
        const html = await server.transformIndexHtml(`/${LISTING_PAGE}`, template, url);
        return listingHalves(html);
      };
      // used directly, not returned: it runs before Vite's own middlewares and the proxy
      server.middlewares.use(servePageForFolders(devPageHalves));
      alsoPrintListingUrls(server);
    },
    configurePreviewServer(server) {
      const outDir = resolve(server.config.root, server.config.build.outDir);
      // the built header and footer, exactly as production serves them
      const builtPageHalves: PageHalves = async () => [
        await readFile(resolve(outDir, files.header), "utf8"),
        await readFile(resolve(outDir, files.footer), "utf8"),
      ];
      server.middlewares.use(servePageForFolders(builtPageHalves));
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
      // raw redirects a folder without its slash to an absolute URL; keep the browser here
      configure: (proxy) =>
        proxy.on("proxyRes", (upstreamResponse) => {
          const { location } = upstreamResponse.headers;
          if (location)
            upstreamResponse.headers.location = location.replace(upstreamOrigin, "") || "/";
        }),
    },
  };
}
