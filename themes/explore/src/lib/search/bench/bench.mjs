// Node bench for the search engine.
//   node src/lib/search/bench/bench.mjs <files.exported.txt> [more.txt ...] [--sweep] [--baseline]
// Several files are merged as "<i>/<path>" so the result stays sorted (1.5M-line stress test).
import fs from "node:fs";
import { Index } from "../search-index.ts";
import { DEFAULT_PARAMS } from "../signature.ts";

const args = process.argv.slice(2);
const files = args.filter((a) => !a.startsWith("--"));
const flag = (f) => args.includes(f);
let buf;
if (files.length === 1) {
  buf = fs.readFileSync(files[0]);
} else {
  buf = Buffer.from(
    `${files
      .map((f, i) =>
        fs
          .readFileSync(f, "latin1")
          .split("\n")
          .filter(Boolean)
          .map((l) => `${i}/${l}`)
          .join("\n"),
      )
      .join("\n")}\n`,
    "latin1",
  );
}

const now = () => performance.now();
const pct = (a, p) =>
  a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
/** runs a query to the end; run.top = ms until the top-K was final (settled snapshot or end) */
const run = (idx, q, sd = 0) => {
  const t = now();
  run.top = -1;
  const g = idx.search(q, sd);
  for (;;) {
    const r = g.next();
    if (r.done) {
      if (run.top < 0) {
        run.top = now() - t;
      }
      return r.value;
    }
    if (r.value?.now && run.top < 0) {
      run.top = now() - t;
    }
  }
};

function build(p) {
  const t = now();
  const idx = new Index(p);
  for (let i = 0; i < buf.length; i += 65536) {
    idx.push(buf.subarray(i, i + 65536));
  }
  idx.finish();
  return [idx, now() - t];
}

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
function latency(idx, label) {
  // cold: each query on its own (no refinement cache)
  const cold = [];
  const all = [];
  const per = {};
  const foc = {};
  for (let rep = 0; rep < 9; rep++) {
    for (const w of WORDS) {
      run(idx, "~reset~");
      const t = now();
      const r = run(idx, w);
      const ms = now() - t;
      if (!rep) {
        continue;
      }
      cold.push(run.top);
      all.push(ms);
      if (!foc[w]) {
        foc[w] = [];
      }
      foc[w].push(run.top);
      per[w] = Math.min(per[w] ?? 1e9, run.top);
      per[`${w} all`] = Math.min(per[`${w} all`] ?? 1e9, ms);
      per[`${w} #`] = r.total;
    }
  }
  // typing: every prefix of every query in sequence (what the UI sends while typing)
  const typing = [];
  for (let rep = 0; rep < 3; rep++) {
    for (const w of WORDS) {
      run(idx, "~reset~");
      for (let i = 1; i <= w.length; i++) {
        run(idx, w.slice(0, i));
        if (rep) {
          typing.push(run.top);
        }
      }
    }
  }
  console.log(
    `${label}: top-50 final: cold p50 ${pct(cold, 0.5).toFixed(2)} p95 ${pct(cold, 0.95).toFixed(2)} max ${Math.max(...cold).toFixed(1)} | typing p50 ${pct(typing, 0.5).toFixed(2)} p95 ${pct(typing, 0.95).toFixed(2)} max ${Math.max(...typing).toFixed(1)} ms | incl. exact count: p50 ${pct(all, 0.5).toFixed(2)} p95 ${pct(all, 0.95).toFixed(2)} ms`,
  );
  for (const w of FOCUS) {
    if (foc[w]) {
      console.log(
        `  focus ${w.padEnd(12)} top-50 p50 ${pct(foc[w], 0.5).toFixed(2)} p95 ${pct(foc[w], 0.95).toFixed(2)} ms`,
      );
    }
  }
  return per;
}

function sizes(idx) {
  return `index ${(idx.bytes() / 1048576).toFixed(1)} MB (sig ${(idx.signatures.byteLength / 1048576).toFixed(1)} MB)`;
}

const [idx, bt] = build(DEFAULT_PARAMS);
console.log(
  `lines ${idx.fileCount} dirs ${idx.dirCount} sorted ${idx.sorted} input ${(buf.length / 1048576).toFixed(1)} MB; build ${bt.toFixed(0)} ms; ${sizes(idx)}`,
);
const per = latency(idx, `default ${JSON.stringify(DEFAULT_PARAMS)}`);
for (const w of WORDS) {
  console.log(
    `  ${w.padEnd(18)} ${per[w].toFixed(2).padStart(7)} ms top-50, ${per[`${w} all`].toFixed(2).padStart(7)} ms counted  ${per[`${w} #`]} hits`,
  );
}

if (flag("--baseline")) {
  // linear baseline: one big lowercase string of names+dirs, native indexOf over all of it
  const s = buf.toString("latin1");
  const ts = [];
  for (let rep = 0; rep < 3; rep++) {
    for (const w of WORDS.filter((x) => !x.includes("*") && !x.includes(" "))) {
      const t = now();
      let _c = 0;
      for (let i = s.indexOf(w); i >= 0; i = s.indexOf(w, s.indexOf("\n", i) + 1)) {
        _c++;
      }
      ts.push(now() - t);
    }
  }
  console.log(
    `baseline String.indexOf over the raw ${(s.length / 1048576).toFixed(0)} MB text: p50 ${pct(ts, 0.5).toFixed(1)} p95 ${pct(ts, 0.95).toFixed(1)} ms (count only, no ranking)`,
  );
}

if (flag("--sweep")) {
  for (const p of [
    { bs: 5, tri: 12, ps: 8 },
    { bs: 6, tri: 0, ps: 7 },
    { bs: 6, tri: 11, ps: 7 },
    { bs: 6, tri: 13, ps: 7 },
    { bs: 7, tri: 12, ps: 6 },
    { bs: 8, tri: 12, ps: 5 },
    { bs: 7, tri: 13, ps: 6 },
  ]) {
    const [x, t] = build(p);
    latency(x, `${JSON.stringify(p)} build ${t.toFixed(0)} ms ${sizes(x)}`);
  }
}
