// Dev server that behaves like production: nginx-before.html + the fancyindex listing + nginx-after.html.
//   npm run dev                  -> http://localhost:5173/lol/latest/
//   UPSTREAM=http://127.0.0.1:8080 npm run dev   (a local nginx/fancyindex instead of the live site)
//   PORT=5180 npm run dev
// It runs `vite build --watch --mode development` into dist/, serves /.theme/* from dist/, and for
// every other URL fetches the page from UPSTREAM. Listing pages get their <h1>..</table> part cut
// out and wrapped in our dist/nginx-before.html + dist/nginx-after.html, exactly as nginx would.
// Everything else (files, /json/, content-metadata.json, files.exported.txt) is proxied untouched.
// Like explore's vhost: / is dist/home.html, League is under /lol/ (and /json/lol/), which map to
// the upstream's root, legacy top-level League paths redirect there, and a page the upstream answers
// with a status page's code (STATUS_PAGES: a 404, a 5xx) gets that page (dist/404.html,
// dist/500.html) with the code.
// Reload the browser after a rebuild; there is no HMR because production has none either.
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer, type ServerResponse } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { STATUS_PAGES } from "../../../shared/tooling/pages.ts";
import { gameList } from "./extensions/games.ts";
import { readManifests } from "./extensions/manifests.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = join(root, "dist");
const UP = (process.env.UPSTREAM || "https://raw.communitydragon.org").replace(/\/$/, "");
// the other games' exports (every game but the main one: /tft/, /val/ and their /json/) exist only
// on explore's own host, not on raw: fetch those from there
const GAMES = (process.env.GAMES_UPSTREAM || "https://explore.communitydragon.org").replace(
  /\/$/,
  "",
);
const src = join(root, "src");
const OTHER = new RegExp(
  `^/(json/)?(${gameList(src, await readManifests(src))
    .filter((g) => !g.main)
    .map((g) => g.id)
    .join("|")})(/|$)`,
);
const PORT = Number(process.env.PORT || 5173);
const TYPES: Record<string, string> = {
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
const LIST = /<h1[^>]*>([\s\S]*?<\/h1>\s*<table id="list">[\s\S]*?<\/table>)/;

await build({
  root,
  mode: "development",
  logLevel: "warn",
  build: { watch: {} },
});

interface Up {
  at: number;
  status: number;
  type: string;
  location: string | null;
  body: Buffer;
}
const cache = new Map<string, Up>();
async function upstream(url: string): Promise<Up> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < 5 * 60e3) return hit;
  const r = await fetch((OTHER.test(url) ? GAMES : UP) + url, {
    headers: {
      "accept-encoding": "identity",
      "user-agent": "cdragon-theme-dev",
    },
    redirect: "manual",
  });
  const res: Up = {
    at: Date.now(),
    status: r.status,
    type: r.headers.get("content-type") || "",
    location: r.headers.get("location"),
    body: Buffer.from(await r.arrayBuffer()),
  };
  if (r.ok && res.body.length < 20e6) cache.set(url, res);
  return res;
}

const page = (res: ServerResponse, status: number, f: string) => {
  const body = readFileSync(join(dist, f), "utf8");
  res
    .writeHead(status, {
      "content-type": TYPES[".html"],
      "cache-control": "no-store",
    })
    .end(body);
};

createServer(async (req, res) => {
  const url = req.url || "/";
  try {
    if (url.startsWith("/.theme/")) {
      const p = normalize(join(dist, decodeURIComponent(url.slice(8).split("?")[0])));
      if (!p.startsWith(dist) || !existsSync(p) || statSync(p).isDirectory())
        return res.writeHead(404).end("not built yet");
      res.writeHead(200, {
        "content-type": TYPES[extname(p)] || "application/octet-stream",
        "cache-control": "no-store",
      });
      return createReadStream(p)
        .on("error", () => res.destroy())
        .pipe(res);
    }
    if (url === "/" || url.startsWith("/?")) return page(res, 200, "home.html");
    if (/^\/(latest|pbe|\d+\.\d+)(\/|$)/.test(url))
      return res.writeHead(301, { location: `/lol${url}` }).end();
    const up = await upstream(
      url.replace(/^\/lol(?=\/|$)/, "").replace(/^\/json\/lol(?=\/|$)/, "/json") || "/",
    );
    const status = Object.keys(STATUS_PAGES).find((f) => STATUS_PAGES[f].includes(up.status));
    if (status && !/\/json\/|\.\w+$/.test(url.split("?")[0])) return page(res, up.status, status);
    if (up.status >= 300 && up.status < 400 && up.location) {
      const loc = up.location.replace(UP, "").replace(GAMES, "");
      const lol = url.startsWith("/lol/") && loc.startsWith("/") ? "/lol" : "";
      return res.writeHead(up.status, { location: lol + loc }).end();
    }
    const m = up.type.includes("text/html") && LIST.exec(up.body.toString("utf8"));
    if (m) {
      const before = readFileSync(join(dist, "nginx-before.html"), "utf8");
      const after = readFileSync(join(dist, "nginx-after.html"), "utf8");
      res.writeHead(up.status, {
        "content-type": TYPES[".html"],
        "cache-control": "no-store",
      });
      return res.end(`${before}${m[1]}\n${after}`);
    }
    res.writeHead(up.status, {
      "content-type": up.type || "application/octet-stream",
    });
    res.end(up.body);
  } catch (e) {
    if (res.headersSent) return res.destroy();
    res.writeHead(502, { "content-type": "text/plain" }).end(String(e));
  }
}).listen(PORT, () =>
  console.log(`cdragon theme dev: http://localhost:${PORT}/lol/latest/  (upstream ${UP})`),
);
