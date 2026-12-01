// The folders inside this one, for the Location list.

/** [name, href] of each child folder, straight from nginx's listing (a big listing is only
 *  scanned, never rendered here) */
export function childFolders(): [string, string][] {
  const folders: [string, string][] = [];
  const rows = (document.querySelector("#list tbody") as HTMLTableSectionElement | null)?.rows;
  if (!rows) {
    return folders;
  }
  for (const row of rows) {
    const link = row.cells[0]?.firstElementChild as HTMLAnchorElement | null;
    const href = link?.getAttribute("href") || "";
    // a sorted listing writes folders as "x/?C=M&O=A"
    const path = href.split("?")[0];
    if (!path.endsWith("/") || path === "../") {
      continue;
    }
    folders.push([(link?.title || link?.textContent || href).replace(/\/$/, ""), href]);
  }
  return folders;
}
