// Dev server that works like production: nginx-before.html + fancyindex listing + nginx-after.html.
//   npm run dev                  -> http://localhost:5173/lol/
//   UPSTREAM=http://127.0.0.1:8080 npm run dev  (a local nginx/fancyindex instead of the live site)
//   PORT=5180 npm run dev
//   TILES=/path/to/tiles npm run dev  (tiles of maps and light models from a folder, local-tiles.ts)
//   VAL_SOUNDS=/path/to/cdragon/sounds serves local effects on /val/latest/.
//   FIND=http://localhost:5190 npm run dev  (the search for pictures, /find, of another server than the live one)
// It runs `vite build --watch --mode development` into dist/, serves /.theme/* from dist/, and for
// every other URL fetches the page from UPSTREAM. Listing pages get their <h1>..</table> part cut
// out and wrapped in our dist/nginx-before.html + dist/nginx-after.html, exactly as nginx would.
// Everything else (files, /json/, content-metadata.json, files.exported.txt) is proxied untouched.
// Like explore's vhost: / is dist/pages/index.html, League is under /lol/ (and /json/lol/), which map to
// the upstream's root, legacy top-level League paths redirect there, and a page the upstream
// answers with a status page's code (STATUS_PAGES: a 404, a 5xx) gets that page (dist/404.html,
// dist/500.html) with the code.
// Under /cn/ it is the same with the Chinese pages (dist/cn/), as the vhost has it.
// Reload the browser after a rebuild; there is no HMR because production has none either.
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { extname, join, normalize } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream } from "node:stream/web";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { build } from "vite";
import { CN } from "../../../shared/tooling/editions.ts";
import { STATUS_PAGES } from "../../../shared/tooling/pages.ts";
import { isPageView, viewRoot } from "../src/lib/view-root.ts";
import { gameList } from "./extensions/games.ts";
import { readManifests } from "./extensions/manifests.ts";
import { serveTiles } from "./local-tiles.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = join(root, "dist");
const UPSTREAM = (process.env.UPSTREAM || "https://raw.communitydragon.org").replace(/\/$/, "");
// the other games' exports (every game but the main one: /tft/, /val/ and their /json/) exist only
// on explore's own host, not on raw: fetch those from there
const GAMES_UPSTREAM = (
  process.env.GAMES_UPSTREAM || "https://explore.communitydragon.org"
).replace(/\/$/, "");
const src = join(root, "src");
// ... and so do the search inside files (/inside/), the voice lines (/sounds/), the folders as zip
// files (/zip/) and the small pictures (/thumb/)
const games = gameList(src, await readManifests(src));
const ON_EXPLORE_ONLY = new RegExp(
  `^/((json/)?(${games
    .filter((game) => !game.main)
    .map((game) => game.id)
    .join("|")})(/|$)|(inside|sounds|changes|zip|thumb)/)`,
);
const FIND = (process.env.FIND || GAMES_UPSTREAM).replace(/\/$/, "");
const PORT = Number(process.env.PORT || 5173);
const { TILES, VAL_SOUNDS } = process.env;
const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
};
const LISTING = /<h1[^>]*>([\s\S]*?<\/h1>\s*<table id="list">[\s\S]*?<\/table>)/;

await build({
  root,
  mode: "development",
  logLevel: "warn",
  build: { watch: {} },
});

interface UpstreamPage {
  fetchedAt: number;
  status: number;
  type: string;
  location: string | null;
  range: string | null;
  body: Buffer;
  /** a big file's bytes, which are handed on as they come and never kept */
  stream?: ReadableStream;
}
const cache = new Map<string, UpstreamPage>();
const CACHE_LIMIT = 300e6;
const BIG_FILE = 20e6;
let cachedBytes = 0;
/** keeps an answer, and lets go of the oldest ones past the limit */
function keep(url: string, entry: UpstreamPage) {
  cachedBytes += entry.body.length - (cache.get(url)?.body.length ?? 0);
  cache.delete(url);
  cache.set(url, entry);
  for (const [oldest, { body }] of cache) {
    if (cachedBytes <= CACHE_LIMIT) {
      break;
    }
    cache.delete(oldest);
    cachedBytes -= body.length;
  }
}

/** `range` is the part of the file that is asked for, which is never kept */
async function upstream(url: string, range?: string): Promise<UpstreamPage> {
  const hit = range ? undefined : cache.get(url);
  if (hit && Date.now() - hit.fetchedAt < 5 * 60e3) {
    return hit;
  }
  const response = await fetch((ON_EXPLORE_ONLY.test(url) ? GAMES_UPSTREAM : UPSTREAM) + url, {
    headers: {
      "accept-encoding": "identity",
      "user-agent": "cdragon-theme-dev",
      ...(range && { range }),
    },
    redirect: "manual",
  });
  const head = {
    fetchedAt: Date.now(),
    status: response.status,
    type: response.headers.get("content-type") || "",
    location: response.headers.get("location"),
    range: response.headers.get("content-range"),
  };
  if (Number(response.headers.get("content-length")) > BIG_FILE) {
    return { ...head, body: Buffer.alloc(0), stream: response.body as ReadableStream };
  }

  const entry: UpstreamPage = { ...head, body: Buffer.from(await response.arrayBuffer()) };
  if (response.ok && !range && entry.body.length < BIG_FILE) {
    keep(url, entry);
  }
  return entry;
}

/** the texts that were sent, packed as nginx does it: some have 18 MB, and are asked for with every reload */
const packed = new WeakMap<Buffer, Buffer>();
const packedOf = (body: Buffer) => {
  const small = packed.get(body) ?? gzipSync(body, { level: 5 });
  packed.set(body, small);
  return small;
};

function send(response: ServerResponse, { status, type, body, stream, range }: UpstreamPage) {
  const head = { "content-type": type || "application/octet-stream" };
  // Chrome checks the range when playing a recording, even when it asked for the whole file.
  if (range) {
    response.setHeader("content-range", range);
  } else if (type.includes("json") && !stream) {
    return response.writeHead(status, { ...head, "content-encoding": "gzip" }).end(packedOf(body));
  }
  response.writeHead(status, head);
  if (!stream) {
    return response.end(body);
  }
  return pipeline(Readable.fromWeb(stream), response);
}

/** a question to the search for pictures: the only one that brings something along, a picture */
async function askFind(request: IncomingMessage, response: ServerResponse) {
  const parts: Buffer[] = [];
  for await (const part of request) {
    parts.push(part);
  }
  const answered = await fetch(FIND + request.url, {
    method: request.method,
    headers: { "user-agent": "cdragon-theme-dev" },
    body: request.method === "POST" ? Buffer.concat(parts) : undefined,
    redirect: "manual",
  });
  response
    .writeHead(answered.status, { "content-type": answered.headers.get("content-type") || "" })
    .end(Buffer.from(await answered.arrayBuffer()));
}

const page = (response: ServerResponse, status: number, file: string) => {
  const body = readFileSync(join(dist, file), "utf8");
  response
    .writeHead(status, {
      "content-type": CONTENT_TYPES[".html"],
      "cache-control": "no-store",
    })
    .end(body);
};

async function answer(request: IncomingMessage, response: ServerResponse) {
  const asked = request.url || "/";
  const isChinese = /^\/cn(?=[/?]|$)/.test(asked);
  if (isChinese && !asked.startsWith(`${CN.base}/`)) {
    return response.writeHead(301, { location: `${CN.base}/` }).end();
  }
  const url = isChinese ? asked.slice(CN.base.length) : asked;
  const base = isChinese ? CN.base : "";
  const folder = isChinese ? CN.folder : "";
  try {
    const sound = /^\/val\/latest\/cdragon\/sounds\/(effects\w*\.json)$/.exec(url)?.[1];
    if (VAL_SOUNDS && sound) {
      const file = join(VAL_SOUNDS, sound);
      if (!existsSync(file)) {
        return response.writeHead(404).end();
      }
      response.writeHead(200, {
        "content-type": CONTENT_TYPES[".json"],
        "cache-control": "no-store",
      });
      return response.end(readFileSync(file));
    }
    if (url.startsWith("/.theme/")) {
      const filePath = normalize(join(dist, decodeURIComponent(url.slice(8).split("?")[0])));
      if (!filePath.startsWith(dist) || !existsSync(filePath) || statSync(filePath).isDirectory()) {
        return response.writeHead(404).end("not built yet");
      }
      response.writeHead(200, {
        "content-type": CONTENT_TYPES[extname(filePath)] || "application/octet-stream",
        "cache-control": "no-store",
      });
      return createReadStream(filePath)
        .on("error", () => response.destroy())
        .pipe(response);
    }
    if (url === "/" || url.startsWith("/?")) {
      return page(response, 200, `${folder}pages/index.html`);
    }
    if (/^\/(latest|pbe|\d+\.\d+)(\/|$)/.test(url)) {
      return response.writeHead(301, { location: `${base}/lol${url}` }).end();
    }
    // a view in a frame has a page of its own around the listing, as the vhost has it (ARCHITECTURE.md); the upstream
    // would answer with its own one, which has no listing to cut out
    const isFramed = /^[^?]*\/\?(?:.*&)?embed=1(?:&|$)/.test(url);
    const live = /^\/(\w+)\/latest\/(\?.*)$/.exec(url);
    if (live && !isFramed && games.some(({ id }) => id === live[1])) {
      const view = new URLSearchParams(live[2]).get("view") || "";
      if (isPageView(view)) {
        const location = base + viewRoot(`${live[1]}/latest`) + live[2];
        return response.writeHead(301, { location }).end();
      }
    }
    const fromUpstream = await upstream(
      (isFramed ? url.split("?")[0] : url)
        .replace(/^\/lol(?=\/|$)/, "")
        .replace(/^\/json\/lol(?=\/|$)/, "/json") || "/",
      request.headers.range,
    );
    const statusPage = Object.keys(STATUS_PAGES).find((file) =>
      STATUS_PAGES[file].includes(fromUpstream.status),
    );
    if (statusPage && !/\/json\/|\.\w+$/.test(url.split("?")[0])) {
      return page(response, fromUpstream.status, folder + statusPage);
    }
    if (fromUpstream.status >= 300 && fromUpstream.status < 400 && fromUpstream.location) {
      const target = fromUpstream.location.replace(UPSTREAM, "").replace(GAMES_UPSTREAM, "");
      const lolPrefix = url.startsWith("/lol/") && target.startsWith("/") ? "/lol" : "";
      return response.writeHead(fromUpstream.status, { location: base + lolPrefix + target }).end();
    }
    const listing =
      fromUpstream.type.includes("text/html") && LISTING.exec(fromUpstream.body.toString("utf8"));
    if (listing) {
      const pages = join(dist, folder, isFramed ? "embed" : "");
      const before = readFileSync(join(pages, "nginx-before.html"), "utf8");
      const after = readFileSync(join(pages, "nginx-after.html"), "utf8");
      response.writeHead(fromUpstream.status, {
        "content-type": CONTENT_TYPES[".html"],
        "cache-control": "no-store",
      });
      return response.end(`${before}${listing[1]}\n${after}`);
    }
    await send(response, fromUpstream);
  } catch (e) {
    if (response.headersSent) {
      return response.destroy();
    }
    response.writeHead(502, { "content-type": "text/plain" }).end(String(e));
  }
}

createServer((request, response) => {
  if (TILES && serveTiles(TILES, request, response)) {
    return;
  }
  if (request.url?.startsWith("/find?")) {
    askFind(request, response).catch((error) => response.writeHead(502).end(String(error)));
    return;
  }
  answer(request, response);
}).listen(PORT, () =>
  console.log(`cdragon theme dev: http://localhost:${PORT}/lol/  (upstream ${UPSTREAM})`),
);
