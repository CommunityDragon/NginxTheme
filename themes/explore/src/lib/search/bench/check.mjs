// Correctness: engine totals/top hits vs a brute-force scan.
// node src/lib/search/bench/check.mjs <files.exported.txt> [sliceLines]
import fs from "node:fs";
import { Index } from "../index.ts";

const raw = fs.readFileSync(process.argv[2]);
let lines = raw.toString("latin1").split("\n").filter(Boolean);
if (process.argv[3]) lines = lines.slice(0, +process.argv[3]);
const buf = Buffer.from(`${lines.join("\n")}\n`, "latin1");
const idx = new Index();
for (let i = 0; i < buf.length; i += 65536)
  idx.push(buf.subarray(i, i + 65536));
idx.finish();
console.log("files", idx.n, "dirs", idx.nd, "sorted", idx.sorted);

const globRe = (w) =>
  new RegExp(
    (w[0] === "*" ? "" : "(^|/)") +
      w
        .split("*")
        .map((p) => p.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
        .join(".*") +
      (w.endsWith("*") ? "" : "$"),
  );
function brute(q, prefix) {
  const ws = q.toLowerCase().split(/\s+/).filter(Boolean);
  let c = 0;
  for (const p of lines) {
    if (!p.startsWith(prefix)) continue;
    const r = p.slice(prefix.length);
    if (
      ws.every((w) =>
        w.includes("*")
          ? globRe(w).test(p) &&
            w
              .split("*")
              .filter(Boolean)
              .every((x) => r.includes(x))
          : r.includes(w),
      )
    )
      c++;
  }
  return c;
}
const run = (q, sd) => {
  const g = idx.search(q, sd);
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
};
let bad = 0;
const qs = [
  "ahri",
  "ahri.bin",
  "zed",
  "champions/ahri",
  "/ahri",
  "ahri/",
  "skin15 ahri",
  "loadscreen",
  "png",
  "x",
  "ahri*.bin",
  "*.ogg",
  "icons_ahri*",
  "characters/ahri/skins",
  "nonexistentzzz",
  "a",
  "qz",
  "particles ahri tx_cm",
  "map11",
  ".json",
  ".png",
  "skins/base",
  "base",
  "tx_cm",
  "_x",
  "aa",
];
for (const prefix of [
  "",
  "game/",
  "game/assets/characters/ahri/",
  "plugins/rcp-be-lol-game-data/",
]) {
  const sd = idx.findDir(prefix);
  if (sd < 0) {
    console.log("no dir", prefix);
    continue;
  }
  for (const q of qs) {
    const r = run(q, sd);
    const want = brute(q, prefix);
    const got = r.total - r.dirs;
    const okTop = r.items.every(
      (h) =>
        h.d ||
        (h.p.startsWith(prefix) &&
          q
            .split(/\s+/)
            .every(
              (w) => w.includes("*") || h.p.slice(prefix.length).includes(w),
            )),
    );
    // early termination must give exactly the exhaustive top-K
    idx.exhaustive = true;
    idx.last = null;
    const ex = run(q, sd);
    idx.exhaustive = false;
    idx.last = null;
    const okK = JSON.stringify(ex.items) === JSON.stringify(r.items);
    if (!okK) {
      bad++;
      console.log("EARLY-STOP MISMATCH", JSON.stringify(prefix), q);
    }
    if (got !== want || !okTop) {
      bad++;
      console.log(
        "MISMATCH",
        JSON.stringify(prefix),
        q,
        "got",
        got,
        "want",
        want,
        "top ok",
        okTop,
      );
    }
  }
}
// refinement path (typing): results must equal fresh results
for (const q of ["a", "ah", "ahr", "ahri", "ahri_", "ahri_s"]) {
  const r = run(q, 0);
  const want = brute(q, "");
  if (r.total - r.dirs !== want) {
    bad++;
    console.log("REFINE MISMATCH", q, r.total - r.dirs, want);
  }
}
const top = run("ahri", 0)
  .items.slice(0, 12)
  .map((h) => (h.d ? "[dir] " : "") + h.p);
console.log(top.join("\n"));
console.log(
  run("champions/ahri", 0)
    .items.slice(0, 5)
    .map((h) => `${h.p} ${JSON.stringify(h.h)}`)
    .join("\n"),
);
// persistence: save() -> one buffer -> load() must answer identically
{
  const sv = idx.save();
  const buf2 = await new Blob(sv.parts).arrayBuffer();
  const back = Index.load(sv.meta, buf2);
  for (const q of [
    "ahri",
    "champions/ahri",
    "*.ogg",
    "skin15 png",
    ".png",
    "x",
  ]) {
    const a = JSON.stringify(run(q, 0).items);
    const g = back.search(q, 0);
    let r;
    for (;;) {
      r = g.next();
      if (r.done) break;
    }
    if (a !== JSON.stringify(r.value.items)) {
      bad++;
      console.log("LOAD MISMATCH", q);
    }
  }
  console.log(
    "saved",
    (sv.parts.reduce((s, x) => s + x.byteLength, 0) / 1e6).toFixed(1),
    "MB; warm",
    back.warm(1e9),
  );
}
console.log(bad ? `${bad} FAILURES` : "all ok");
process.exit(bad ? 1 : 0);
