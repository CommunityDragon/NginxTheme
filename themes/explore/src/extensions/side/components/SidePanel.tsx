// Where you are (the patch, the last few ancestor folders, then the folders inside this one) and
// the folders you opened recently (cd.recent, written by core).
import type { FunctionComponent } from "preact";
import { t, tn } from "../../../core/i18n";
import { readList } from "../../../lib/lists";
import { childFolders } from "../state/child-folders";
import { segment, twin } from "../state/folder-names";
import { FolderIcon } from "./FolderIcon";

/** subfolders listed before the "n more" button */
const MAX_SUBFOLDERS = 7;
/** ancestors listed between the patch and this folder */
const MAX_ANCESTORS = 4;
/** recent folders listed */
const MAX_RECENT = 6;
/** a Location row's left padding (px): the row's own, then a step per level, for the first few
 *  levels only so a deep folder keeps room for its name */
const INDENT_BASE = 10;
const INDENT_STEP = 12;
const INDENT_MAX_DEPTH = 6;
/** the folder icon (16px) and its gap (9px): the "n more" button's text lines up with the names */
const ICON_AND_GAP = 25;

/** SidePanel's props */
export interface SidePanelProps {
  /** the page's window.CD */
  CD: CDGlobal;
}

/** a folder's name and href */
type Crumb = readonly [name: string, href: string];

/** the Location list (patch, ancestors, subfolders) and the Recent list */
export const SidePanel: FunctionComponent<SidePanelProps> = ({ CD }) => {
  const here = location.pathname;
  const trail = keptTrail(CD);
  const recent = readList("cd.recent")
    .filter((recentPath) => recentPath !== here)
    .slice(0, MAX_RECENT);
  return (
    <>
      {trail.path.length > 0 && <LocationList trail={trail} here={here} />}
      {recent.length > 0 && <RecentList recent={recent} />}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  SidePanel.displayName = "SidePanel";
}

/** the folders down to this one that the Location list shows */
interface Trail {
  /** the patch, the ancestors kept and this folder */
  path: Crumb[];
  /** the last folder always kept from the top: the patch, or under a game root its channel */
  lastKept: number;
  /** the ancestors after lastKept up to this index are hidden */
  hiddenUpTo: number;
}

/** the patch, then at most MAX_ANCESTORS ancestors (the first one prefixed "…/" when some are
 *  hidden); under a game root (/val/latest/) the game and its channel both stay */
function keptTrail(CD: CDGlobal): Trail {
  const crumbs = crumbsOf(CD.segments);
  const lastKept = CD.gameRoot ? 1 : 0;
  const hiddenUpTo = Math.max(lastKept, crumbs.length - 1 - MAX_ANCESTORS);
  const path = crumbs.filter((_, index) => index <= lastKept || index > hiddenUpTo);
  return { path, lastKept, hiddenUpTo };
}

/** each folder from the root down to this one */
function crumbsOf(segments: string[]) {
  const crumbs: Crumb[] = [];
  let href = "/";
  for (const folderName of segments) {
    href += `${encodeURIComponent(folderName)}/`;
    crumbs.push([folderName, href]);
  }
  return crumbs;
}

/** LocationList's props */
interface LocationListProps {
  trail: Trail;
  /** this page's path */
  here: string;
}

/** the Location heading, the trail down to this folder, then its subfolders and a button to the
 *  listing when there are more */
function LocationList({ trail, here }: LocationListProps) {
  const subfolders = childFolders();
  const depth = trail.path.length;
  return (
    <>
      <div class="side-list__heading">{t("side.location")}</div>
      {trail.path.map((_, index) => trailLink(trail, index, here))}
      {subfolders.slice(0, MAX_SUBFOLDERS).map(([name, url]) => (
        <a class="side-list__item" href={url} title={name} style={indent(depth)}>
          <FolderIcon />
          <span class="side-list__text">{name}</span>
        </a>
      ))}
      {subfolders.length > MAX_SUBFOLDERS && (
        <MoreButton depth={depth} hiddenCount={subfolders.length - MAX_SUBFOLDERS} />
      )}
    </>
  );
}

/** the trail's folder at index, marked when it is this page; the first one hidden ancestors
 *  went before is prefixed "…/" */
function trailLink({ path, lastKept, hiddenUpTo }: Trail, index: number, here: string) {
  const [name, url] = path[index];
  const followsHidden = index === lastKept + 1 && hiddenUpTo > lastKept;
  return (
    <a
      class={`side-list__item${url === here ? " on cur" : ""}`}
      href={url}
      title={index > 0 ? decodeURIComponent(url) : undefined}
      style={indent(index)}
    >
      <FolderIcon />
      <span class="side-list__text">
        {followsHidden && <span class="side-list__hint">…/</span>}
        {name}
      </span>
    </a>
  );
}

/** a Location row's padding at this depth */
function indent(depth: number) {
  return { paddingLeft: `${indentPx(depth)}px` };
}

/** a Location row's left padding (px) at this depth */
function indentPx(depth: number) {
  return INDENT_BASE + Math.min(depth, INDENT_MAX_DEPTH) * INDENT_STEP;
}

/** MoreButton's props */
interface MoreButtonProps {
  /** the subfolders' depth */
  depth: number;
  /** the subfolders not listed */
  hiddenCount: number;
}

/** "n more": scrolls down to the listing, which has them all */
function MoreButton({ depth, hiddenCount }: MoreButtonProps) {
  return (
    <button
      type="button"
      class="side-list__item more"
      style={{ paddingLeft: `${indentPx(depth) + ICON_AND_GAP}px` }}
      onClick={() => document.getElementById("list")?.scrollIntoView({ behavior: "smooth" })}
    >
      {tn("side.more", hiddenCount)}
    </button>
  );
}

/** the Recent heading and the folders opened recently, a name shared by two told apart by the
 *  folder above it */
function RecentList({ recent }: { recent: string[] }) {
  return (
    <>
      <div class="side-list__heading">{t("side.recent")}</div>
      {recent.map((folder) => recentLink(folder, recent))}
    </>
  );
}

/** a recent folder's link, its name after the folder above it when another has the same name */
function recentLink(folder: string, recent: string[]) {
  const parentHint = twin(folder, recent);
  return (
    <a class="side-list__item" href={folder} title={folder}>
      <FolderIcon />
      <span class="side-list__text">
        {parentHint && <span class="side-list__hint">{parentHint}</span>}
        {segment(folder) || "/"}
      </span>
    </a>
  );
}
