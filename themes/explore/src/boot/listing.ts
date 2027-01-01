// CD.enhanceListing, once nginx has streamed the whole listing: counts it, settles grid or list and
// labels the columns. What its rows look like is in rows.ts.
import { $, doc, getStored, html, setStored } from "./dom";
import { pathname } from "./edition";
import { autoGrid, disabledExtensions, hasNoList, searchParams } from "./route";
import { formatFirstRows, formatLater, rowLink, tableBody } from "./rows";
import { format, t, tn } from "./text";

/** a folder over this many rows is windowed by the vlist extension, which formats its rows itself */
const BIG_LISTING = 3000;
const IMAGE_NAME = /\.(png|jpe?g|webp|gif|svg)$/i;
/** the folders whose all-images verdict is kept (cd.gv) */
const GRID_KEY = "cd.gv";
const GRID_MEMORY = 60;

/** what a listing holds, without the parent folder */
interface Count {
  rows: number;
  folders: number;
  images: number;
}

/** CD.enhanceListing: marks the rows, splits extensions and counts, then settles grid or list.
 *  Inline as the first thing in nginx-after.html. */
export function enhanceListing() {
  window.CD.observeTranslations?.();
  const tbody = tableBody();
  if (!tbody) {
    return;
  }
  if (hasNoList) {
    tbody.replaceChildren();
    return;
  }

  formatFirstRows();
  const isBig = tbody.rows.length > BIG_LISTING;
  const count = countRows(tbody);
  window.CD.rowCount = count.rows;
  window.CD.isBigListing = isBig;
  if (isBig) {
    html.classList.add("big");
  }
  if (!isBig || disabledExtensions.vlist) {
    formatLater(tbody);
  }

  const fileCount = count.rows - count.folders;
  // folders alone: phones show their dates in the one value column, not their (blank) sizes
  if (count.folders > 0 && fileCount === 0) {
    html.classList.add("has-only-folders");
  }
  if (autoGrid) {
    settleGrid(fileCount > 0 && count.images === fileCount);
  }
  fillCounter(count.folders, fileCount);
  labelColumnHeads();
}

function countRows({ rows }: HTMLTableSectionElement) {
  const count: Count = { rows: rows.length, folders: 0, images: 0 };
  for (const row of rows) {
    const { href } = rowLink(row);
    if (href === "../") {
      count.rows -= 1;
    } else if (href.endsWith("/")) {
      count.folders += 1;
    } else if (IMAGE_NAME.test(href)) {
      count.images += 1;
    }
  }
  return count;
}

/** the all-images verdict is kept per folder (cd.gv, the last 60) so that boot starts the next
 *  visit as a grid, rather than switching after the list has painted */
function settleGrid(isGrid: boolean) {
  const gridFolders = (getStored(GRID_KEY) || "").split("\n");
  const wasGrid = gridFolders.includes(pathname);
  if (isGrid) {
    html.classList.add("is-grid-view");
  } else if (wasGrid) {
    html.classList.remove("is-grid-view");
  }
  if (isGrid === wasGrid) {
    return;
  }
  const remembered = isGrid
    ? [pathname, ...gridFolders]
    : gridFolders.filter((folder) => folder !== pathname);
  setStored(GRID_KEY, remembered.slice(0, GRID_MEMORY).join("\n") || null);
}

/** "3 folders, 12 files" */
function fillCounter(folderCount: number, fileCount: number) {
  const counter = $("cnt");
  if (!counter) {
    return;
  }
  const parts: string[] = [];
  if (folderCount > 0) {
    parts.push(tn("list.nFolders", folderCount, "{n} folder", "{n} folders"));
  }
  if (fileCount > 0) {
    parts.push(tn("list.nFiles", fileCount, "{n} file", "{n} files"));
  }
  if (parts.length === 2) {
    counter.textContent = format(t("list.both", "{a}, {b}"), { a: parts[0], b: parts[1] });
  } else {
    counter.textContent = parts[0] ?? "";
  }
}

/** column heads (nginx: label = ascending, arrow = descending; labels shown through CSS --t-*).
 *  The active column is marked and its label flips the order (the sort extension sorts in
 *  place). */
function labelColumnHeads() {
  // nginx only reads an address with the order alone: beside ?view= the sort extension orders the rows
  html.classList.toggle("is-unordered", searchParams.has("C") && searchParams.size > 2);
  const isDescending = searchParams.get("O") === "D";
  const sortedBy = `C=${searchParams.get("C") || "N"}`;
  doc.querySelectorAll<HTMLElement>("#list th").forEach((headCell, i) => {
    const [labelLink, arrowLink] = headCell.querySelectorAll("a");
    if (!arrowLink) {
      return;
    }

    const label = t(
      `fileExplorer.${["name", "size", "modified"][i]}`,
      ["Name", "Size", "Modified"][i],
    );
    labelLink.ariaLabel = label;
    labelLink.textContent = label;
    arrowLink.ariaHidden = "true";
    arrowLink.tabIndex = -1;

    if (!labelLink.search.includes(sortedBy)) {
      return;
    }
    headCell.ariaSort = isDescending ? "descending" : "ascending";
    headCell.className = isDescending ? "on is-descending" : "on";
    if (isDescending) {
      arrowLink.href = labelLink.href;
    } else {
      labelLink.href = arrowLink.href;
    }
  });
}
