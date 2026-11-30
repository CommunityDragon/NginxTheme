// The sentences under the panel's title: a folder's contents and age, a file's type, size and age.
import { t, tn } from "../../../core/i18n";
import { bytesOf, type Row, sizeText, timestamp } from "../../../lib/rows";

// CD.formatDate inside a sentence ("Updated {t}."): relative times ("Vor 9 Stunden") lowercased, dates
// ("Jan 12") kept; a date that already ends in a period ("19. Nov.") ends the sentence with it
function when(CD: CDGlobal, key: string, date: string) {
  let s = CD.formatDate(date);
  const ago = Date.now() - timestamp(date);
  if (ago >= 0 && ago < 864e5) s = s.charAt(0).toLowerCase() + s.slice(1);
  return t(key, { t: s }).replace(/\.\.$/, ".");
}

/** "12 folders and 3 files, 1.2 MB. Updated 2 hours ago." for the rows of this folder */
export function folderSummary(CD: CDGlobal, all: Row[]) {
  let dirs = 0;
  let total = 0;
  let newest = "";
  let newestTime = 0;
  for (const r of all) {
    if (r.dir) dirs++;
    else total += bytesOf(r.size);
    const v = timestamp(r.date);
    if (v > newestTime) {
      newestTime = v;
      newest = r.date;
    }
  }
  const files = all.length - dirs;
  const parts = [dirs && tn("list.nFolders", dirs), files && tn("list.nFiles", files)].filter(
    Boolean,
  ) as string[];
  const items =
    parts.length === 2 ? t("details.and", { a: parts[0], b: parts[1] }) : parts[0] || "";
  let sub = items
    ? t(total ? "details.sumSize" : "details.sum", {
        items,
        size: CD.formatSize(sizeText(total)),
      })
    : "";
  if (newest) {
    // that short sentence moves to a new line as one, rather than leaving its date there alone
    const u = when(CD, "details.updated", newest).replace(/ /g, " ");
    sub = sub ? t("details.sentences", { a: sub, b: u }) : u;
  }
  return sub;
}

const typeOf = (name: string, kind: string) => {
  const x = (/\.(\w+)$/.exec(name)?.[1] || "").toUpperCase();
  if (x === "JSON") return "JSON";
  if (kind === "bin") return t("details.prop");
  if (kind === "image" || kind === "audio" || kind === "video" || kind === "font")
    return t(`details.${kind}`, { x: x === "JPG" ? "JPEG" : x });
  return x ? t("details.typed", { x }) : t("details.file");
};

/** "PNG image, 12 KB. Modified 3 days ago." for a file of that kind (lib/rows.ts kind) */
export const fileSummary = (CD: CDGlobal, r: Row, kind: string) =>
  t("details.sentences", {
    a: t("details.fileSum", { type: typeOf(r.name, kind), size: CD.formatSize(r.size) }),
    b: when(CD, "details.modified", r.date),
  });
