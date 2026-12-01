// The sentences under the panel's title: a folder's contents and age, a file's type, size and age.
import { t, tn } from "../../../core/i18n";
import { bytesOf, type Row, sizeText, timestamp } from "../../../lib/rows";

// CD.formatDate inside a sentence ("Updated {t}."): relative times ("Vor 9 Stunden") lowercased,
// dates ("Jan 12") kept; a date that already ends in a period ("19. Nov.") ends the sentence with
// it
function when(CD: CDGlobal, key: string, date: string) {
  let text = CD.formatDate(date);
  const ago = Date.now() - timestamp(date);
  if (ago >= 0 && ago < 864e5) {
    text = text.charAt(0).toLowerCase() + text.slice(1);
  }
  return t(key, { t: text }).replace(/\.\.$/, ".");
}

/** "12 folders and 3 files, 1.2 MB. Updated 2 hours ago." for the rows of this folder */
export function folderSummary(CD: CDGlobal, rows: Row[]) {
  let folders = 0;
  let total = 0;
  let newest = "";
  let newestTime = 0;

  for (const row of rows) {
    if (row.dir) {
      folders++;
    } else {
      total += bytesOf(row.size);
    }
    const time = timestamp(row.date);
    if (time > newestTime) {
      newestTime = time;
      newest = row.date;
    }
  }

  const files = rows.length - folders;
  const parts = [folders && tn("list.nFolders", folders), files && tn("list.nFiles", files)].filter(
    Boolean,
  ) as string[];
  const items =
    parts.length === 2 ? t("details.and", { a: parts[0], b: parts[1] }) : parts[0] || "";
  let sentence = items
    ? t(total ? "details.sumSize" : "details.sum", {
        items,
        size: CD.formatSize(sizeText(total)),
      })
    : "";

  if (newest) {
    // that short sentence moves to a new line as one, rather than leaving its date there alone
    const updated = when(CD, "details.updated", newest).replace(/ /g, " ");
    sentence = sentence ? t("details.sentences", { a: sentence, b: updated }) : updated;
  }
  return sentence;
}

const typeOf = (name: string, kind: string) => {
  const extension = (/\.(\w+)$/.exec(name)?.[1] || "").toUpperCase();
  if (extension === "JSON") {
    return "JSON";
  }
  if (kind === "bin") {
    return t("details.prop");
  }
  if (kind === "image" || kind === "audio" || kind === "video" || kind === "font") {
    return t(`details.${kind}`, { x: extension === "JPG" ? "JPEG" : extension });
  }
  return extension ? t("details.typed", { x: extension }) : t("details.file");
};

/** "PNG image, 12 KB. Modified 3 days ago." for a file of that kind (lib/rows.ts kind) */
export const fileSummary = (CD: CDGlobal, row: Row, kind: string) =>
  t("details.sentences", {
    a: t("details.fileSum", { type: typeOf(row.name, kind), size: CD.formatSize(row.size) }),
    b: when(CD, "details.modified", row.date),
  });
