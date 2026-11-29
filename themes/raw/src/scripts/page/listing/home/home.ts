// The home page (the root listing, which lists the patches): the latest and PBE patches as cards
// above the table, this season's patches as tiles in the table, and the earlier seasons as a
// timeline below. Other folders at the root (hashes, for example) are not shown. Without JavaScript
// the page stays the full table. Called by initListing (page/listing/listing.ts), after the rows
// have been read.

import { $ } from "../../../shared/dom.ts";
import { timeAgo } from "../../../shared/format.ts";
import { pathSegments } from "../../../shared/page.ts";
import { sortPatches } from "../../../shared/patches.ts";
import { escapeHtml } from "../../../shared/text.ts";
import { shortVersion, versionOf } from "../../../shared/versions.ts";
import { listingState } from "../table/listing-state.ts";
import { rowNames, tableBody } from "../table/read-rows.ts";
import { pageQuery } from "../table/sort-headers.ts";
import type { Row } from "../table/types.ts";

/**
 * On the home page, keeps this season's rows as the table's tiles and adds the cards and the
 * timeline around it. Does nothing in other folders.
 *
 * @param h1 the crumbs' heading (initCrumbs), which the home page retitles with the season
 */
export function initHome(h1: HTMLElement) {
  if (pathSegments.length) return;

  const hrefOf = (row: Row) => row.cells[0].firstChild.getAttribute("href")!;
  // every row by its folder name, without the trailing slash: "latest", "pbe", "16.23", "hashes"
  const rowByName = new Map<string, Row>(
    listingState.rows.map((row) => [hrefOf(row).replace(/\/$/, ""), row]),
  );

  // The patch numbers ("16.23"), newest first. The newest one gives the current season, its major
  // version ("16"), which is also the year minus 2010.
  const versionPatches = sortPatches(
    [...rowByName.keys()].filter((name) => /^\d+\.\d+$/.test(name)),
  );
  const season = parseInt(versionPatches[0]);
  const isInSeason = (name: string) => parseInt(name) === season && /^\d+\.\d+$/.test(name);

  // The rows to keep as tiles. When the URL names a sort, they stay in nginx's order; otherwise
  // they go newest patch first.
  const seasonRows = pageQuery.has("C")
    ? listingState.rows.filter((row) => isInSeason(hrefOf(row).replace(/\/$/, "")))
    : versionPatches.filter(isInSeason).map((patch) => rowByName.get(patch)!);
  for (const row of listingState.rows) if (!seasonRows.includes(row)) row.remove();
  tableBody.append(...seasonRows);
  // the newest patch gets the class "is-newest", which highlights its tile
  rowByName.get(versionPatches[0])?.classList.add("is-newest");

  // The state follows the table: only these rows are left, and their names are read again.
  listingState.rows = seasonRows;
  rowNames.length = 0;
  for (const row of listingState.rows)
    rowNames.push(row.cells[0].firstChild.textContent.toLowerCase());
  listingState.table.classList.add("home-tiles");
  h1.innerHTML =
    `<span class="crumbs__segment">${season + 2010}</span>` + `<small>Season ${season}</small>`;

  // The cards for latest (shown as "Live") and PBE, when the listing has them. A card is a link
  // with its name and an arrow, and two lines (the version and when it was updated) that are
  // filled in below once the version is known; &nbsp; holds their place until then.
  const arrowIcon = '<svg viewBox="0 0 24 24"><path d="M7 17 17 7M8 7h9v9"/></svg>';
  const cards = document.createElement("div");
  cards.id = "home-channels";
  cards.innerHTML = ["latest", "pbe"]
    .filter((patch) => rowByName.has(patch))
    .map((patch) => {
      const pbeClass = patch === "pbe" ? " is-pbe" : "";
      const label = patch === "latest" ? "Live" : "PBE";
      return (
        `<a class="channel-card${pbeClass}" href="/${patch}/">` +
        '<span class="channel-card__title">' +
        `<i class="channel-dot${pbeClass}"></i>` +
        `<b>${label}</b>` +
        `<span>${patch}</span>` +
        arrowIcon +
        "</span>" +
        '<span class="channel-card__version">&nbsp;</span>' +
        '<span class="channel-card__meta">&nbsp;</span>' +
        "</a>"
      );
    })
    .join("");
  $("#listing-card").before(cards);

  // Look up the version each card points at (cached, see shared/versions.ts) and fill in its lines.
  for (const card of cards.children as HTMLCollectionOf<HTMLAnchorElement>) {
    versionOf(card.pathname.slice(1, -1)).then((meta) => {
      if (!meta) return;
      // "16.23.8418428+branch.releases-16-23..." gives the version, the build and the branch;
      // anything else shows its short version alone.
      const [, version, build, branch] =
        /^(\d+\.\d+)\.(\d+)\+branch\.([^.+]+)/.exec(meta.v) ||
        ([undefined, shortVersion(meta.v)] as string[]);
      const buildHtml = build ? `<small>.${build}</small>` : "";
      card.children[1].innerHTML = `${escapeHtml(version)}${buildHtml}`;

      // The second line holds whichever of "Updated …" and the branch are known.
      const metaParts: string[] = [];
      if (meta.t) metaParts.push(`Updated ${timeAgo(meta.t)}`);
      if (branch) metaParts.push(`<code>${escapeHtml(branch)}</code>`);
      card.children[2].innerHTML = metaParts.join(" · ") || "&nbsp;";
    });
  }

  // The earlier seasons, each a collapsible entry: the patches of every other season, by major
  // version. versionPatches is newest first, so each season's list is too.
  const patchesBySeason = new Map<number, string[]>();
  for (const patch of versionPatches) {
    const patchSeason = parseInt(patch);
    if (patchSeason === season) continue;
    patchesBySeason.set(patchSeason, [...(patchesBySeason.get(patchSeason) || []), patch]);
  }
  const chevronIcon = '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>';
  const earlierSeasons = document.createElement("section");
  earlierSeasons.id = "home-earlier-seasons";
  // Each entry shows the year, the season, the range of its patches (oldest – newest) and how
  // many there are; opened, it lists the patches as links, numbered by --patch-index (for the CSS).
  earlierSeasons.innerHTML =
    '<h3>Earlier seasons</h3><ol class="season-timeline">' +
    [...patchesBySeason]
      .map(([earlierSeason, patches]) => {
        const patchLinks = patches
          .map((patch, index) => `<a href="${patch}/" style="--patch-index:${index}">${patch}</a>`)
          .join("");
        return (
          "<li><details><summary>" +
          `<b>${earlierSeason + 2010}</b>` +
          `<span class="season-timeline__name">Season ${earlierSeason}</span>` +
          `<span class="season-timeline__range">${patches.at(-1)} – ${patches[0]}</span>` +
          `<span class="season-timeline__count">${patches.length} patches</span>` +
          chevronIcon +
          "</summary>" +
          `<div class="season-timeline__patch-grid">${patchLinks}</div>` +
          "</details></li>"
        );
      })
      .join("") +
    "</ol>";
  $("#listing-card").after(earlierSeasons);
}
