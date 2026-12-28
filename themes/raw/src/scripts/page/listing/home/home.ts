// The home page (the root listing, which lists the patches): the latest and PBE patches as cards
// above the table, this season's patches as tiles in the table, and the earlier seasons as a
// timeline below. Other folders at the root (hashes, for example) are not shown. Without JavaScript
// the page stays the full table. Called by initListing (page/listing/listing.ts), after the rows
// have been read.

import { $ } from "../../../shared/dom.ts";
import { base, t } from "../../../shared/edition.ts";
import { timeAgo } from "../../../shared/format.ts";
import { pathSegments } from "../../../shared/page.ts";
import { sortPatches } from "../../../shared/patches.ts";
import { escapeHtml } from "../../../shared/text.ts";
import { type Meta, shortVersion, versionOf } from "../../../shared/versions.ts";
import { listingTable } from "../table/listing-state.ts";
import { folderRows, keepOnlyRows, tableBody } from "../table/read-rows.ts";
import { urlHasSort } from "../table/sort-headers.ts";
import type { Row } from "../table/types.ts";

/** The arrow at the end of a card's title. */
const ARROW_ICON = '<svg viewBox="0 0 24 24"><path d="M7 17 17 7M8 7h9v9"/></svg>';
/** The chevron that opens an earlier season. */
const CHEVRON_ICON = '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>';

/**
 * On the home page, keeps this season's rows as the table's tiles and adds the cards and the
 * timeline around it. Does nothing in other folders.
 *
 * @param heading the crumbs' heading (initCrumbs), which the home page retitles with the season
 */
export function initHome(heading: HTMLElement) {
  if (pathSegments.length) {
    return;
  }

  // every row by its folder name, without the trailing slash: "latest", "pbe", "16.23", "hashes"
  const rowByName = new Map<string, Row>(folderRows().map((row) => [folderName(row), row]));
  // The patch numbers ("16.23"), newest first. The newest one gives the current season, its major
  // version ("16").
  const versionPatches = sortPatches([...rowByName.keys()].filter(isPatchNumber));
  const season = parseInt(versionPatches[0]);

  keepSeasonTiles(rowByName, versionPatches, season);
  heading.innerHTML =
    `<span class="crumbs__segment">${seasonYear(season)}</span>` +
    `<small>${t("Season {0}", season)}</small>`;
  addChannelCards(rowByName);
  addEarlierSeasons(versionPatches, season);
}

/** A row's folder name, without the trailing slash: "latest", "16.23". */
function folderName(row: Row) {
  return row.cells[0].firstChild.getAttribute("href")!.replace(/\/$/, "");
}

/** Whether a folder name is a patch number ("16.23"). */
function isPatchNumber(name: string) {
  return /^\d+\.\d+$/.test(name);
}

/** The year of a season: its number is the year minus 2010. */
function seasonYear(season: number) {
  return season + 2010;
}

/**
 * Keeps this season's rows as the table's tiles and removes the others. When the URL names a sort,
 * they stay in nginx's order; otherwise they go newest patch first.
 */
function keepSeasonTiles(rowByName: Map<string, Row>, versionPatches: string[], season: number) {
  const isInSeason = (name: string) => parseInt(name) === season && isPatchNumber(name);
  const seasonRows = urlHasSort()
    ? folderRows().filter((row) => isInSeason(folderName(row)))
    : versionPatches.filter(isInSeason).map((patch) => rowByName.get(patch)!);
  for (const row of folderRows()) {
    if (!seasonRows.includes(row)) {
      row.remove();
    }
  }
  tableBody().append(...seasonRows);
  // the newest patch gets the class "is-newest", which highlights its tile
  rowByName.get(versionPatches[0])?.classList.add("is-newest");

  // The state follows the table: only these rows are left, and their names are read again.
  keepOnlyRows(seasonRows);
  listingTable().classList.add("home-tiles");
}

/**
 * Adds the cards for latest (shown as "Live") and PBE above the table, when the listing has them.
 * Their version lines are filled in once the version each one points at is known (cached, see
 * shared/versions.ts).
 */
function addChannelCards(rowByName: Map<string, Row>) {
  const cards = document.createElement("div");
  cards.id = "home-channels";
  cards.innerHTML = ["latest", "pbe"]
    .filter((patch) => rowByName.has(patch))
    .map(channelCardHtml)
    .join("");
  $("#listing-card").before(cards);

  for (const card of cards.children as HTMLCollectionOf<HTMLAnchorElement>) {
    versionOf(card.dataset.patch!).then((meta) => fillCardLines(card, meta));
  }
}

/**
 * A card: a link with its name and an arrow, and two lines (the version and when it was updated)
 * that fillCardLines() fills in; &nbsp; holds their place until then.
 */
function channelCardHtml(patch: string) {
  const pbeClass = patch === "pbe" ? " is-pbe" : "";
  const label = patch === "latest" ? t("Live") : "PBE";
  return (
    `<a class="channel-card${pbeClass}" href="${base}/${patch}/" data-patch="${patch}">` +
    '<span class="channel-card__title">' +
    `<i class="channel-dot${pbeClass}"></i>` +
    `<b>${label}</b>` +
    `<span>${patch}</span>` +
    ARROW_ICON +
    "</span>" +
    '<span class="channel-card__version">&nbsp;</span>' +
    '<span class="channel-card__meta">&nbsp;</span>' +
    "</a>"
  );
}

/** Fills in a card's lines from the version it points at, when that is known. */
function fillCardLines(card: HTMLAnchorElement, meta: Meta | null) {
  if (!meta) {
    return;
  }
  // "16.23.8418428+branch.releases-16-23..." gives the version, the build and the branch;
  // anything else shows its short version alone.
  const [, version, build, branch] =
    /^(\d+\.\d+)\.(\d+)\+branch\.([^.+]+)/.exec(meta.v) ||
    ([undefined, shortVersion(meta.v)] as string[]);
  const buildHtml = build ? `<small>.${build}</small>` : "";
  card.children[1].innerHTML = `${escapeHtml(version)}${buildHtml}`;

  // The second line holds whichever of "Updated …" and the branch are known.
  const metaParts: string[] = [];
  if (meta.t) {
    metaParts.push(t("Updated {0}", timeAgo(meta.t)));
  }
  if (branch) {
    metaParts.push(`<code>${escapeHtml(branch)}</code>`);
  }
  card.children[2].innerHTML = metaParts.join(" · ") || "&nbsp;";
}

/** Adds the timeline of the earlier seasons below the table, each a collapsible entry. */
function addEarlierSeasons(versionPatches: string[], season: number) {
  const bySeason = patchesBySeason(versionPatches, season);
  const earlierSeasons = document.createElement("section");
  earlierSeasons.id = "home-earlier-seasons";
  earlierSeasons.innerHTML =
    `<h3>${t("Earlier seasons")}</h3><ol class="season-timeline">` +
    [...bySeason]
      .map(([earlierSeason, patches]) => seasonEntryHtml(earlierSeason, patches))
      .join("") +
    "</ol>";
  $("#listing-card").after(earlierSeasons);
}

/**
 * The patches of every season but `season`, by major version. versionPatches is newest first, so
 * each season's list is too.
 */
function patchesBySeason(versionPatches: string[], season: number) {
  const bySeason = new Map<number, string[]>();
  for (const patch of versionPatches) {
    const patchSeason = parseInt(patch);
    if (patchSeason === season) {
      continue;
    }
    bySeason.set(patchSeason, [...(bySeason.get(patchSeason) || []), patch]);
  }
  return bySeason;
}

/**
 * An earlier season's entry: the year, the season, the range of its patches (oldest – newest) and
 * how many there are. Opened, it lists the patches as links, numbered by --patch-index (for the
 * CSS).
 */
function seasonEntryHtml(earlierSeason: number, patches: string[]) {
  const patchLinks = patches
    .map((patch, index) => `<a href="${patch}/" style="--patch-index:${index}">${patch}</a>`)
    .join("");
  return (
    "<li><details><summary>" +
    `<b>${seasonYear(earlierSeason)}</b>` +
    `<span class="season-timeline__name">${t("Season {0}", earlierSeason)}</span>` +
    `<span class="season-timeline__range">${patches.at(-1)} – ${patches[0]}</span>` +
    `<span class="season-timeline__count">${t("{0} patches", patches.length)}</span>` +
    CHEVRON_ICON +
    "</summary>" +
    `<div class="season-timeline__patch-grid">${patchLinks}</div>` +
    "</details></li>"
  );
}
