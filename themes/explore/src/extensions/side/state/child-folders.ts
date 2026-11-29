// The folders inside this one, for the Location list

// child folders straight from nginx's listing (a big listing is only scanned, never rendered here)
export function childFolders(): [string, string][] {
  const out: [string, string][] = [];
  const rows = (document.querySelector("#list tbody") as HTMLTableSectionElement | null)?.rows;
  if (!rows) return out;
  for (const r of rows) {
    const a = r.cells[0]?.firstElementChild as HTMLAnchorElement | null;
    const h = a?.getAttribute("href") || "";
    // a sorted listing writes folders as "x/?C=M&O=A"
    const p = h.split("?")[0];
    if (!p.endsWith("/") || p === "../") continue;
    out.push([(a?.title || a?.textContent || h).replace(/\/$/, ""), h]);
  }
  return out;
}
