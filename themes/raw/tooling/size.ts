// Size report for a theme build: the raw, gzip (level 9) and brotli (quality 11) size of every
// file in the build, for reading, not for limits.
//
//   node tooling/size.ts <dist> [--json <out.json>] [--compare <base.json>]
//
// --json     writes the report (every file: raw, gz, br) to <out.json>.
// --compare  also prints the change in bytes from such a report. Files are matched by name
//            without their content hash, so a rebuilt chunk compares with its previous build.
//
// nginx sends a listing's header and footer in one response, so when the build has both, the
// report ends with their total as "listing page". Images and fonts are compressed already, so
// they are counted raw only.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { argv, exit } from "node:process";
import { brotliCompressSync, gzipSync } from "node:zlib";

type Encoding = "raw" | "gz" | "br";
type Size = { raw: number; gz?: number; br?: number };
type Report = { files: Record<string, Size>; listingPage?: Size };

const ENCODINGS: Encoding[] = ["raw", "gz", "br"];
const ENCODING_TITLE: Record<Encoding, string> = { raw: "raw", gz: "gzip", br: "brotli" };
const ALREADY_COMPRESSED = /\.(avif|webp|woff2?|jpe?g|png|gif|ico)$/;
const CONTENT_HASH = /\.[\w-]{8}(?=\.[a-z0-9]+$)/;
const LISTING_PAGE = ["nginx-before.html", "nginx-after.html"];

function printUsageAndExit(): never {
  console.error("usage: node tooling/size.ts <dist> [--json <out.json>] [--compare <base.json>]");
  exit(2);
}

function readOptions() {
  const [dist, ...flags] = argv.slice(2);
  if (!dist || dist.startsWith("--")) printUsageAndExit();

  const options: { dist: string; json?: string; compare?: string } = { dist };
  for (let index = 0; index < flags.length; index += 2) {
    const flag = flags[index];
    const value = flags[index + 1];
    if (value === undefined) printUsageAndExit();
    if (flag === "--json") options.json = value;
    else if (flag === "--compare") options.compare = value;
    else printUsageAndExit();
  }
  return options;
}

/** Every file under `directory`, as a path relative to `root` with forward slashes. */
function listFiles(root: string, directory = root): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) return listFiles(root, path);
    return [relative(root, path).split(sep).join("/")];
  });
}

function measure(bytes: Buffer, alreadyCompressed: boolean): Size {
  if (alreadyCompressed) return { raw: bytes.length };
  return {
    raw: bytes.length,
    gz: gzipSync(bytes, { level: 9 }).length,
    br: brotliCompressSync(bytes).length,
  };
}

const withoutHash = (file: string) => file.replace(CONTENT_HASH, "");

function formatKilobytes(bytes?: number) {
  const text = bytes === undefined ? "" : `${(bytes / 1024).toFixed(1)} KB`;
  return text.padStart(10);
}

/** A signed change in bytes: small changes are the point of a comparison. */
function formatChange(now?: number, before?: number) {
  if (now === undefined || before === undefined) return "".padStart(10);
  if (now === before) return "0 B".padStart(10);
  const sign = now > before ? "+" : "-";
  return `${sign}${Math.abs(now - before)} B`.padStart(10);
}

// The listing page's header and footer first, then other HTML, then scripts, then everything
// else; alphabetical within each group.
function fileGroup(file: string) {
  if (file === LISTING_PAGE[0]) return 0;
  if (file === LISTING_PAGE[1]) return 1;
  if (file.endsWith(".html")) return 2;
  if (file.endsWith(".js")) return 3;
  return 4;
}
function byGroupThenName(left: string, right: string) {
  const groupDifference = fileGroup(left) - fileGroup(right);
  if (groupDifference) return groupDifference;
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

const options = readOptions();
const baseline: Report | null = options.compare
  ? JSON.parse(readFileSync(options.compare, "utf8"))
  : null;
const readBuildFile = (file: string) => readFileSync(join(options.dist, file));

const report: Report = { files: {} };
const rows: { name: string; now: Size; before: Size | undefined }[] = [];

for (const file of listFiles(options.dist).sort(byGroupThenName)) {
  const now = measure(readBuildFile(file), ALREADY_COMPRESSED.test(file));
  report.files[withoutHash(file)] = now;
  rows.push({ name: file, now, before: baseline?.files[withoutHash(file)] });
}

// The listing page's total is computed from both files at once, because that is what gets
// compressed when nginx sends them together.
let listingPage: { name: string; now: Size; before: Size | undefined } | undefined;
if (LISTING_PAGE.every((file) => existsSync(join(options.dist, file)))) {
  report.listingPage = measure(Buffer.concat(LISTING_PAGE.map(readBuildFile)), false);
  listingPage = {
    name: `listing page (${LISTING_PAGE.join(" + ")})`,
    now: report.listingPage,
    before: baseline?.listingPage,
  };
}

const nameWidth = Math.max(
  20,
  ...rows.map((row) => row.name.length),
  listingPage?.name.length ?? 0,
);
const header = ENCODINGS.map((encoding) => ENCODING_TITLE[encoding].padStart(10)).join("");
console.log(`  ${"".padEnd(nameWidth)}${header}${baseline ? `   ${header}` : ""}`.trimEnd());

function printRow({ name, now, before }: { name: string; now: Size; before: Size | undefined }) {
  let line = `  ${name.padEnd(nameWidth)}${ENCODINGS.map((encoding) => formatKilobytes(now[encoding])).join("")}`;
  if (baseline) {
    const changes = before
      ? ENCODINGS.map((encoding) => formatChange(now[encoding], before[encoding])).join("")
      : "new".padStart(10);
    line += `   ${changes}`;
  }
  console.log(line.trimEnd());
}

for (const row of rows) printRow(row);
if (listingPage) {
  console.log("");
  printRow(listingPage);
}

if (baseline) {
  for (const file of Object.keys(baseline.files)) {
    if (!report.files[file]) console.log(`  ${file.padEnd(nameWidth)}  gone`);
  }
}

if (options.json) writeFileSync(options.json, `${JSON.stringify(report, null, 2)}\n`);
