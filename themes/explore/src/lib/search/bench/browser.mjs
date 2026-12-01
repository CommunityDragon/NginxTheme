// Headless-Chromium bench: real worker, real streaming fetch (gzip), real IndexedDB.
//
//   SEARCH_TOOLS=/dir/with/node_modules node src/lib/search/bench/browser.mjs <files.exported.txt> \
//     [--mbps 40] [--cpu 4] [--chrome /path/to/chrome] [--shots /out/dir]
//
// Needs `esbuild` and `playwright-core` resolvable from $SEARCH_TOOLS or the repo (neither is
// a project dependency). Serves the list as /latest/cdragon/files.exported.txt (gzip, ETag,
// optional bandwidth cap) plus the nginx JSON listing, then measures cold first results, full
// index, IDB save, warm-from-IDB ready, query p50/p95, memory, errors and a UI smoke test.
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import zlib from "node:zlib";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : d;
};
const file = args.find((a, i) => !a.startsWith("--") && !(i && args[i - 1].startsWith("--")));
if (!file) {
  throw new Error(
    "usage: browser.mjs <files.exported.txt> [--mbps n] [--cpu n] [--chrome path] [--shots dir]",
  );
}
const mbps = +opt("--mbps", 0);
const cpu = +opt("--cpu", 1);
const shots = opt("--shots", "");
const req = createRequire(import.meta.url);
const load = async (m) => {
  const x = await import(
    pathToFileURL(
      req.resolve(m, {
        paths: [process.env.SEARCH_TOOLS ?? "", process.cwd(), here],
      }),
    ).href
  );
  return x.default ?? x;
};
const esbuild = await load("esbuild");
const { chromium } = await load("playwright-core");

// ---- bundles (minified, like production)
// (the palette's CSS comes out as a second file next to its JS: the page links it as a style)
const bundleAll = async (o) =>
  (
    await esbuild.build({
      bundle: true,
      minify: true,
      format: "esm",
      target: "es2020",
      write: false,
      outdir: "/out",
      jsx: "automatic",
      jsxImportSource: "preact",
      nodePaths: [path.join(process.env.SEARCH_TOOLS ?? "", "node_modules")],
      ...o,
    })
  ).outputFiles;
const bundle = async (o) => (await bundleAll(o)).find((f) => f.path.endsWith(".js")).contents;
const workerJs = await bundle({
  entryPoints: [path.join(here, "../../../workers/search/worker.ts")],
});
// the sheet as its own entry: the extension's index.ts imports it, and the bench skips index.ts
const paletteOut = await bundleAll({
  entryPoints: [
    path.join(here, "../../../extensions/search/state/mount.tsx"),
    path.join(here, "../../../extensions/search/search.css"),
  ],
  entryNames: "index",
});
const paletteJs = paletteOut.find((f) => f.path.endsWith(".js")).contents;
const paletteCss = paletteOut.find((f) => f.path.endsWith(".css"))?.contents;
const pageJs = await bundle({
  stdin: {
    resolveDir: here,
    contents: `
      const w = new Worker("/worker.ts", { type: "module" });
      let id = 0, waiters = [], st = null;
      w.onmessage = (e) => { const m = e.data; if (m.type === "status") st = m.status; for (const f of waiters.slice()) f(m); };
      const until = (pred) => new Promise((ok) => { const f = (m) => { if (pred(m)) { waiters.splice(waiters.indexOf(f), 1); ok(m); } }; waiters.push(f); });
      window.B = {
        st: () => st,
        open: (patch) => { w.postMessage({ type: "open", patch, base: location.origin }); },
        until,
        // post a query, resolve with the final result and the main-thread round trips:
        // top = until the top-50 was final (settled snapshot or end), rt = until fully counted
        q: async (q, scope = "", limit = 50) => {
          const my = ++id, t = performance.now();
          let top = -1;
          w.postMessage({ type: "query", id: my, text: q, scope, limit });
          const m = await until((m) => {
            if (m.type !== "result" || m.id !== my) return false;
            if (top < 0 && (m.result.settled || !m.result.partial)) top = performance.now() - t;
            return !m.result.partial;
          });
          return { rt: performance.now() - t, top, ms: m.ms, total: m.result.total, n: m.result.items.length, top3: m.result.items.slice(0, 3).map((x) => x.path) };
        },
        send: (q) => { const my = ++id; w.postMessage({ type: "query", id: my, text: q, scope: "", limit: 50 }); return my; },
      };`,
  },
});

// ---- server
const raw = fs.readFileSync(file);
const gz = zlib.gzipSync(raw, { level: 6 });
const mtime = new Date(fs.statSync(file).mtimeMs).toUTCString();
const etag = `"${Math.floor(fs.statSync(file).mtimeMs / 1000).toString(16)}-${raw.length.toString(16)}"`;
let gets = 0;
const page = (
  body,
) => `<!doctype html><html class="dark"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>
:root{--bg:#000;--fg:#ededed;--muted:#8b8b94;--faint:#55555d;--surface:#131315;--elevated:#0e0e10;--accent:#9a9cff;--hover-strong:rgba(255,255,255,.09);--edge:0 0 0 1px rgba(255,255,255,.07)}
body{background:var(--bg);color:var(--fg);font-family:system-ui;margin:0;height:100vh}</style><body><div id="host"></div>${body}</body></html>`;
const srv = http.createServer(async (rq, rs) => {
  const u = new URL(rq.url, "http://x");
  const h = {
    "cross-origin-opener-policy": "same-origin",
    "cross-origin-embedder-policy": "require-corp",
    "cache-control": "no-cache",
  };
  const js = (b) => rs.writeHead(200, { ...h, "content-type": "text/javascript" }).end(b);
  if (u.pathname === "/") {
    return rs
      .writeHead(200, { ...h, "content-type": "text/html" })
      .end(page('<script type="module" src="/page.js"></script>'));
  }
  if (u.pathname === "/ui") {
    return rs
      .writeHead(200, { ...h, "content-type": "text/html" })
      .end(
        page(
          '<link rel="stylesheet" href="/index.css"><script type="module">import{mountSearch}from"/index.js";window.mountSearch=mountSearch</script>',
        ),
      );
  }
  if (u.pathname === "/page.js") {
    return js(pageJs);
  }
  if (u.pathname === "/index.js") {
    return js(paletteJs);
  }
  // the palette's own worker URL (new URL(..., import.meta.url)) lands on a deeper path
  if (u.pathname === "/worker.ts" || u.pathname.endsWith("/worker.ts")) {
    return js(workerJs);
  }
  if (u.pathname === "/index.css") {
    return rs.writeHead(200, { ...h, "content-type": "text/css" }).end(paletteCss ?? "");
  }
  if (u.pathname === "/json/latest/cdragon/") {
    return rs
      .writeHead(200, { ...h, "content-type": "application/json" })
      .end(JSON.stringify([{ name: "files.exported.txt", type: "file", mtime, size: raw.length }]));
  }
  if (u.pathname === "/latest/cdragon/files.exported.txt") {
    const hd = {
      ...h,
      "content-type": "text/plain",
      "content-encoding": "gzip",
      etag: `W/${etag}`,
      "last-modified": mtime,
    };
    if (rq.headers["if-none-match"]?.includes(etag)) {
      return rs.writeHead(304, hd).end();
    }
    rs.writeHead(200, hd);
    if (rq.method === "HEAD") {
      return rs.end();
    }
    gets++;
    if (!mbps) {
      return rs.end(gz);
    }
    // bandwidth cap: 16 KB writes paced to `mbps`
    const per = 16384;
    const t0 = performance.now();
    for (let o = 0; o < gz.length; o += per) {
      if (!rs.write(gz.subarray(o, o + per))) {
        await new Promise((ok) => rs.once("drain", ok));
      }
      const due = ((o + per) * 8) / (mbps * 1000);
      const wait = due - (performance.now() - t0);
      if (wait > 1) {
        await new Promise((ok) => setTimeout(ok, wait));
      }
    }
    return rs.end();
  }
  rs.writeHead(404, h).end("not found");
});
await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
const origin = `http://127.0.0.1:${srv.address().port}`;

const exe = opt("--chrome", "") || undefined;
const browser = await chromium.launch({
  executablePath: exe,
  args: ["--enable-precise-memory-info"],
});
const pct = (a, p) =>
  a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
const f1 = (x) => (x == null ? "-" : x.toFixed(1));
const out = {};

async function fresh(ctx) {
  const pg = await ctx.newPage();
  if (cpu > 1) {
    await (await ctx.newCDPSession(pg)).send("Emulation.setCPUThrottlingRate", {
      rate: cpu,
    });
  }
  await pg.goto(`${origin}/`);
  await pg.waitForFunction(() => window.B);
  return pg;
}

// ---- 1. cold: empty profile, query typed right away
{
  const ctx = await browser.newContext();
  const pg = await fresh(ctx);
  const r = await pg.evaluate(async () => {
    const t0 = performance.now();
    B.open("latest");
    // a user typing "ahri" while the list downloads: re-send every 50 ms until something shows
    let first = null;
    let firstN = 0;
    const stop = B.until((m) => m.type === "status" && m.status.phase === "ready");
    let ready = null;
    let searchable = null;
    stop.then(() => (ready = performance.now() - t0));
    B.until((m) => m.type === "status" && m.status.files > 0).then(
      () => (searchable = performance.now() - t0),
    );
    while (!first) {
      const id = B.send("ahri");
      const m = await B.until((m) => m.type === "result" && m.id === id && !m.result.partial);
      if (m.result.items.length) {
        first = performance.now() - t0;
        firstN = m.result.total;
      } else {
        await new Promise((ok) => setTimeout(ok, 50));
      }
    }
    await stop;
    const saved = await B.until((m) => m.type === "status" && m.status.ms.save != null);
    return { first, firstN, ready, searchable, status: saved.status };
  });
  out.cold = r;
  console.log(
    `cold${mbps ? ` @${mbps} Mbit/s` : " (local, uncapped)"}${cpu > 1 ? ` cpu/${cpu}` : ""}: first files searchable ${f1(r.searchable)} ms, first "ahri" results ${f1(r.first)} ms (${r.firstN} hits so far), ` +
      `first byte ${f1(r.status.ms.first)} ms, full index ${f1(r.ready)} ms, IDB save ${f1(r.status.ms.save)} ms (src ${r.status.source}), files ${r.status.files}, index ~${(r.status.bytes / 1e6).toFixed(1)} MB`,
  );

  // ---- 2. warm: reload, index comes from IndexedDB
  const warm = [];
  for (let i = 0; i < 5; i++) {
    const g0 = gets;
    const p2 = await fresh(ctx);
    const w = await p2.evaluate(async () => {
      const t0 = performance.now();
      B.open("latest");
      const m = await B.until((m) => m.type === "status" && m.status.phase === "ready");
      const rt = performance.now() - t0;
      const q = await B.q("ahri");
      return {
        rt,
        idb: m.status.ms.idb,
        read: m.status.ms.read,
        src: m.status.source,
        q: q.rt,
        total: q.total,
      };
    });
    w.refetched = gets - g0;
    warm.push(w);
    await p2.close();
  }
  out.warm = warm;
  console.log(
    `warm from IDB (5 reloads): ready p50 ${f1(
      pct(
        warm.map((w) => w.rt),
        0.5,
      ),
    )} ms (worker-side ${f1(
      pct(
        warm.map((w) => w.idb),
        0.5,
      ),
    )} ms, of which IDB read ${f1(
      pct(
        warm.map((w) => w.read),
        0.5,
      ),
    )} ms), ` +
      `first query ${f1(
        pct(
          warm.map((w) => w.q),
          0.5,
        ),
      )} ms; src ${warm[0].src}; list re-downloaded: ${warm.map((w) => w.refetched).join(",")}`,
  );

  // ---- 3. query latency on the warm index
  const WORDS = [
    "ahri",
    "ahri.bin",
    "loadscreen",
    "champion-summary",
    "map11",
    "tft set",
    "icons",
    "zed_base",
    "skin15",
    "aatrox q",
    "*.ogg",
    "characters/ahri",
    ".png",
    "sru_",
    "yasuo splash",
    "particles",
    "en_us",
    "x",
    "jinx_base_tx",
    "summoneremotes",
    "vo/",
    "hud",
    "1001",
    "ahri*.bin",
    "skins/base",
  ];
  const FOCUS = ["ahri", ".png", "x", "skins/base", "loadscreen"];
  const p3 = await fresh(ctx);
  const lat = await p3.evaluate(async (WORDS) => {
    B.open("latest");
    await B.until((m) => m.type === "status" && m.status.phase === "ready");
    const cold = [];
    const typing = [];
    const per = {};
    const foc = {};
    for (let rep = 0; rep < 11; rep++) {
      for (const w of WORDS) {
        await B.q("~reset~");
        const r = await B.q(w);
        if (rep) {
          cold.push(r.top);
        }
        if (rep) {
          foc[w] ??= [];
          foc[w].push(r.top);
        }
        per[w] = Math.min(per[w] ?? 1e9, r.rt);
        per[`${w} #`] = r.total;
      }
    }
    for (let rep = 0; rep < 2; rep++) {
      for (const w of WORDS) {
        await B.q("~reset~");
        for (let i = 1; i <= w.length; i++) {
          typing.push((await B.q(w.slice(0, i))).top);
        }
      }
    }
    const scope = await B.q("ahri", "game/assets/characters/");
    let mem = null;
    if (crossOriginIsolated && performance.measureUserAgentSpecificMemory) {
      mem = await performance.measureUserAgentSpecificMemory().catch(() => null);
    }
    return {
      cold,
      typing,
      per,
      foc,
      scope,
      mem: mem && {
        bytes: mem.bytes,
        parts: mem.breakdown
          .filter((b) => b.bytes > 1e6)
          .map((b) => [b.types.join("+"), b.attribution.map((a) => a.scope).join("+"), b.bytes]),
      },
    };
  }, WORDS);
  out.lat = lat;
  for (const w of FOCUS) {
    console.log(
      `  focus ${w.padEnd(12)} top-50 round trip p50 ${pct(lat.foc[w], 0.5).toFixed(2)} p95 ${pct(lat.foc[w], 0.95).toFixed(2)} ms`,
    );
  }
  console.log(
    `query round trip to the final top-50 (main thread, warm): cold p50 ${f1(pct(lat.cold, 0.5))} p95 ${f1(pct(lat.cold, 0.95))} max ${f1(Math.max(...lat.cold))} ms | typing p50 ${f1(pct(lat.typing, 0.5))} p95 ${f1(pct(lat.typing, 0.95))} max ${f1(Math.max(...lat.typing))} ms`,
  );
  for (const w of WORDS) {
    console.log(`  ${w.padEnd(20)} ${f1(lat.per[w]).padStart(7)} ms  ${lat.per[`${w} #`]} hits`);
  }
  console.log(
    `  scoped "ahri" in game/assets/characters/: ${f1(lat.scope.rt)} ms, ${lat.scope.total} hits`,
  );
  if (lat.mem) {
    console.log(
      `memory (measureUserAgentSpecificMemory): total ${(lat.mem.bytes / 1e6).toFixed(1)} MB`,
      JSON.stringify(lat.mem.parts),
    );
  }
  await ctx.close();
}

// ---- 4. errors: missing list, offline
{
  const ctx = await browser.newContext();
  const pg = await fresh(ctx);
  const miss = await pg.evaluate(async () => {
    B.open("runeterra");
    return (
      await B.until(
        (m) => m.type === "status" && (m.status.phase === "error" || m.status.phase === "ready"),
      )
    ).status;
  });
  await ctx.setOffline(true);
  const off = await pg.evaluate(async () => {
    B.open("latest");
    return (
      await B.until(
        (m) => m.type === "status" && (m.status.phase === "error" || m.status.phase === "ready"),
      )
    ).status;
  });
  console.log(
    `errors: missing patch -> ${miss.phase}/${miss.error}; offline, no cache -> ${off.phase}/${off.error}`,
  );
  await ctx.close();
}

// ---- 5. UI smoke test (+ optional screenshots)
for (const vp of [
  { width: 1280, height: 800, name: "desktop" },
  { width: 390, height: 844, name: "mobile", isMobile: true, hasTouch: true },
]) {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    isMobile: vp.isMobile,
    hasTouch: vp.hasTouch,
    colorScheme: "dark",
  });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  await pg.goto(`${origin}/ui`);
  await pg.waitForFunction(() => window.mountSearch);
  await pg.evaluate(() =>
    mountSearch(document.getElementById("host"), {
      patch: "latest",
      prefix: "game/assets/characters/",
      t: (k) => k,
    }),
  );
  await pg.waitForFunction(() => document.activeElement?.tagName === "INPUT");
  await pg.keyboard.type("ahri splash");
  await pg.waitForFunction(
    () =>
      document.querySelectorAll(".search-result").length > 3 &&
      !/Indexing|Loading/.test(
        document.querySelector(".search-palette__dialog")?.textContent ?? "",
      ),
    null,
    { timeout: 120000 },
  );
  await pg.waitForTimeout(300);
  await pg.keyboard.press("ArrowDown");
  const s1 = await pg.evaluate(() => ({
    rows: document.querySelectorAll(".search-result").length,
    sel: document.querySelector('.search-result[aria-selected="true"]')?.id,
    foot: document.querySelector(".search-footer__count")?.textContent,
    scope: document.querySelector(".search-scope [aria-pressed=true]")?.textContent,
    first: document.querySelector(".search-result .search-result__name")?.textContent,
  }));
  if (shots) {
    fs.mkdirSync(shots, { recursive: true });
    await pg.screenshot({ path: path.join(shots, `palette-${vp.name}.png`) });
  }
  await pg.keyboard.press("Tab");
  const s2 = await pg.evaluate(
    () => document.querySelector(".search-scope [aria-pressed=true]")?.textContent,
  );
  await pg.keyboard.press("Escape");
  const closed = await pg.evaluate(() => !document.querySelector(".search-palette__dialog"));
  await pg.keyboard.press("Control+k");
  await pg.waitForTimeout(150);
  const reopened = await pg.evaluate(
    () =>
      document.activeElement?.tagName === "INPUT" && document.activeElement.value === "ahri splash",
  );
  console.log(
    `ui ${vp.name}: rows ${s1.rows}, selected ${s1.sel}, first "${s1.first}", scope ${s1.scope} -> tab -> ${s2}, footer "${s1.foot}", esc closes ${closed}, ctrl+k reopens ${reopened}, page errors ${errs.length ? errs.join(" | ") : 0}`,
  );
  await ctx.close();
}

if (opt("--json", "")) {
  fs.writeFileSync(opt("--json", ""), JSON.stringify(out, null, 1));
}
await browser.close();
srv.close();
