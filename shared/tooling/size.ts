// Size report for a theme build: the raw, gzip (level 9) and brotli (quality 11) size of every
// file in it, for reading, not for limits. Each theme's tooling/size.ts runs it:
//
//   node tooling/size.ts <dist> [--json <out.json>] [--compare <base.json>]
//
// --json     writes the report (every file and total: raw, gz, br) to <out.json>.
// --compare  also prints the change in bytes from such a report. Files are matched by name
//            without their content hash, so a rebuilt chunk compares with its previous build;
//            files that share that name (each extension's de.js) are matched by their whole name.
//
// The report ends with totals: what a page costs, as the responses it takes. nginx sends a
// listing's header and footer in one response, so the listing page is measured as the two files
// together; a theme adds totals of its own. Images and fonts are compressed already, so they are
// counted raw only.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { argv, exit } from "node:process";
import { brotliCompressSync, gzipSync } from "node:zlib";

type Encoding = "raw" | "gz" | "br";
export type Size = { raw: number; gz?: number; br?: number };
export type Report = { files: Record<string, Size>; totals: Record<string, Size> };
/** A sum the report ends with. `responses` are what a page fetches, each the files sent as one. */
export type Total = { name: string; responses: string[][] };
type Row = { name: string; detail?: string; now: Size; before: Size | undefined };

/** the listing's header and footer, which nginx sends as one response */
export const LISTING_PAGE = ["nginx-before.html", "nginx-after.html"];

const ENCODINGS: Encoding[] = ["raw", "gz", "br"];
const ENCODING_TITLE: Record<Encoding, string> = { raw: "raw", gz: "gzip", br: "brotli" };
const ALREADY_COMPRESSED = /\.(avif|webp|woff2?|jpe?g|png|gif|ico)$/;
// explore hashes its assets with 6 characters and its chunks with 8, raw with 8
const CONTENT_HASH = /\.[\w-]{6,8}(?=\.[a-z0-9]+$)/;

function printUsageAndExit(): never {
  console.error("usage: node tooling/size.ts <dist> [--json <out.json>] [--compare <base.json>]");
  exit(2);
}

function readOptions() {
  const [dist, ...flags] = argv.slice(2);
  if (!dist || dist.startsWith("--")) {
    printUsageAndExit();
  }

  const options: { dist: string; json?: string; compare?: string } = { dist };
  for (let index = 0; index < flags.length; index += 2) {
    const flag = flags[index];
    const value = flags[index + 1];
    if (value === undefined) {
      printUsageAndExit();
    }
    if (flag === "--json") {
      options.json = value;
    } else if (flag === "--compare") {
      options.compare = value;
    } else {
      printUsageAndExit();
    }
  }
  return options;
}

/** Every file under `directory`, as a path relative to `root` with forward slashes. */
function listFiles(root: string, directory = root): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      return listFiles(root, path);
    }
    return [relative(root, path).split(sep).join("/")];
  });
}

function measure(bytes: Buffer, alreadyCompressed: boolean): Size {
  if (alreadyCompressed) {
    return { raw: bytes.length };
  }
  return {
    raw: bytes.length,
    gz: gzipSync(bytes, { level: 9 }).length,
    br: brotliCompressSync(bytes).length,
  };
}

const add = (sizes: Size[]): Size => ({
  raw: sizes.reduce((sum, size) => sum + size.raw, 0),
  gz: sizes.reduce((sum, size) => sum + (size.gz ?? size.raw), 0),
  br: sizes.reduce((sum, size) => sum + (size.br ?? size.raw), 0),
});

const withoutHash = (file: string) => file.replace(CONTENT_HASH, "");

function formatKilobytes(bytes?: number) {
  const text = bytes === undefined ? "" : `${(bytes / 1024).toFixed(1)} KB`;
  return text.padStart(10);
}

/** A signed change in bytes: small changes are the point of a comparison. */
function formatChange(now?: number, before?: number) {
  if (now === undefined || before === undefined) {
    return "".padStart(10);
  }
  if (now === before) {
    return "0 B".padStart(10);
  }
  const sign = now > before ? "+" : "-";
  return `${sign}${Math.abs(now - before)} B`.padStart(10);
}

// The listing page's header and footer first, then other HTML, the stylesheets, the scripts and
// everything else; alphabetical within each group.
function fileGroup(file: string) {
  const listing = LISTING_PAGE.indexOf(file);
  if (listing >= 0) {
    return listing;
  }
  if (file.endsWith(".html")) {
    return 2;
  }
  if (file.endsWith(".css")) {
    return 3;
  }
  if (file.endsWith(".js")) {
    return 4;
  }
  return 5;
}
function byGroupThenName(left: string, right: string) {
  const groupDifference = fileGroup(left) - fileGroup(right);
  if (groupDifference) {
    return groupDifference;
  }
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}

/** Prints the report for the build the command line names and returns it. `totals` gives the
 *  theme's own, after the listing page's; one naming a file the build lacks is left out. */
export function runSizeReport(totals: (dist: string) => Total[] = () => []): Report {
  const options = readOptions();
  const baseline: Report | null = options.compare
    ? JSON.parse(readFileSync(options.compare, "utf8"))
    : null;
  const readBuildFile = (file: string) => readFileSync(join(options.dist, file));

  const files = listFiles(options.dist).sort(byGroupThenName);
  const shared = new Set(files.map(withoutHash).filter((key, i, keys) => keys.indexOf(key) !== i));
  const key = (file: string) => (shared.has(withoutHash(file)) ? file : withoutHash(file));

  const report: Report = { files: {}, totals: {} };
  const rows: Row[] = [];
  for (const file of files) {
    const now = measure(readBuildFile(file), ALREADY_COMPRESSED.test(file));
    report.files[key(file)] = now;
    rows.push({ name: file, now, before: baseline?.files[key(file)] });
  }

  // A response is measured as its files at once, because that is what gets compressed.
  const totalRows: Row[] = [];
  for (const total of [
    { name: "listing page", responses: [LISTING_PAGE] },
    ...totals(options.dist),
  ]) {
    if (!total.responses.flat().every((file) => existsSync(join(options.dist, file)))) {
      continue;
    }
    report.totals[total.name] = add(
      total.responses.map((response) => measure(Buffer.concat(response.map(readBuildFile)), false)),
    );
    totalRows.push({
      name: total.name,
      detail: total.responses.map((response) => response.join(" + ")).join(", "),
      now: report.totals[total.name],
      before: baseline?.totals?.[total.name],
    });
  }

  const nameWidth = Math.max(20, ...[...rows, ...totalRows].map((row) => row.name.length));
  const header = ENCODINGS.map((encoding) => ENCODING_TITLE[encoding].padStart(10)).join("");
  console.log(`  ${"".padEnd(nameWidth)}${header}${baseline ? `   ${header}` : ""}`.trimEnd());

  const printRow = ({ name, detail, now, before }: Row) => {
    const sizes = ENCODINGS.map((encoding) => formatKilobytes(now[encoding])).join("");
    let line = `  ${name.padEnd(nameWidth)}${sizes}`;
    if (baseline) {
      const changes = before
        ? ENCODINGS.map((encoding) => formatChange(now[encoding], before[encoding])).join("")
        : "new".padStart(10);
      line += `   ${changes}`;
    }
    console.log(line.trimEnd());
    if (detail) {
      console.log(`    ${detail}`);
    }
  };

  for (const row of rows) {
    printRow(row);
  }
  if (totalRows.length) {
    console.log("");
  }
  for (const row of totalRows) {
    printRow(row);
  }

  if (baseline) {
    for (const file of Object.keys(baseline.files)) {
      if (!report.files[file]) {
        console.log(`  ${file.padEnd(nameWidth)}  gone`);
      }
    }
  }

  if (options.json) {
    writeFileSync(options.json, `${JSON.stringify(report, null, 2)}\n`);
  }
  return report;
}
