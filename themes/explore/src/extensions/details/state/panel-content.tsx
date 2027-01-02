// What the panel shows, as [bar, body]: "This folder", or one file with its preview, links and
// facts

import type { PageExt, Route } from "../../../api";
import { t } from "../../../api";
import { pageUrl } from "../../../lib/page-url";
import { kindOf, playableOf, type Row } from "../../../lib/rows";
import { zipUrl } from "../../../lib/zip-url";
import { CdnLink } from "../components/CdnLink";
import { FileBody } from "../components/FileBody";
import { FilePreview } from "../components/FilePreview";
import { FolderBody } from "../components/FolderBody";
import { FolderDownload } from "../components/FolderDownload";
import { LinkBlock } from "../components/LinkBlock";
import { PanelBar } from "../components/PanelBar";
import type { CdnLinks } from "./cdn-link";
import type { FileActionLink, FileActions } from "./file-actions";
import type { Preview } from "./preview";
import { readPins } from "./storage";
import { fileSummary, folderSummary } from "./summary";

/** what the panel's content is drawn from */
export interface ContentOptions {
  CD: CDGlobal;
  route: Route;
  /** the folder's rows */
  rows: Row[];
  /** the folder's address (CD.pathname) */
  base: string;
  /** a row's href as a full URL */
  absoluteUrl: (href: string) => string;
  toast: PageExt["toast"];
  /** aborted when the extension turns off */
  signal: AbortSignal;
  /** other extensions' buttons (state/file-actions.ts) */
  actions: FileActions;
  /** the files' short links (state/cdn-link.ts) */
  cdn: CdnLinks;
  /** the version the route's patch is on now, "" when unknown */
  version: () => string;
  /** the link's tab: "latest", or "patch" while it is pinned to that version */
  tab: () => string;
  /** the selected text file's preview: undefined while it loads, null when it failed */
  loaded: () => Preview | null | undefined;
  /** while another extension has a preview above the panel's body: where that leads to now */
  previewed: () => string | undefined;
}

/** the panel's content: folder() and file() are [bar, body]; binJsonOf() finds a .bin's JSON */
export function panelContent({
  CD,
  route,
  rows,
  base,
  absoluteUrl,
  toast,
  signal,
  actions,
  cdn,
  version,
  tab,
  loaded,
  previewed,
}: ContentOptions) {
  const binJsonOf = (row: Row) =>
    kindOf(row.name) === "bin"
      ? rows.find((candidate) => candidate.name === `${row.name}.json`)
      : undefined;
  const linkBlock = (url: string) => (
    <LinkBlock url={url} patch={route.patch} version={version()} tab={tab()} />
  );

  /** the button of what has a preview leads to what was picked in it */
  const upToDate = <Link extends FileActionLink | undefined>(link: Link): Link =>
    link?.preview ? { ...link, href: previewed() ?? link.href } : link;

  // "This folder": [bar, body]
  const folder = () => [
    <PanelBar title={t("details.folder")} pinPath={base} pinned={readPins().includes(base)} />,
    <FolderBody
      name={CD.segments[CD.segments.length - 1] || "/"}
      summary={folderSummary(CD, rows)}
      url={location.origin + pageUrl(base)}
      action={upToDate(actions.forFolder(rows.map((row) => row.name)))}
      download={
        rows.length > 0 &&
        zipUrl(base) && <FolderDownload folder={base} toast={toast} signal={signal} />
      }
      link={linkBlock(location.origin + pageUrl(base))}
    />,
  ];
  // one file: [bar, body]
  const file = (row: Row) => {
    const url = absoluteUrl(row.href);
    const kind = kindOf(row.name);
    const action = upToDate(actions.forFile(row.name));
    const sound = kind === "audio" ? playableOf(row, rows) : undefined;
    const preview = previewed() === undefined && (
      <FilePreview
        kind={kind}
        url={url}
        sound={sound && absoluteUrl(sound.href)}
        icons={/icons/i.test(route.prefix)}
        text={kind === "text" || binJsonOf(row) !== undefined}
        loaded={loaded()}
        viewer={action}
        lang={CD.lang}
      />
    );

    return [
      <PanelBar
        title={t("details.file")}
        pinPath={base + row.href}
        pinned={readPins().includes(base + row.href)}
        open={url}
      />,
      <FileBody
        name={row.name}
        url={url}
        summary={fileSummary(CD, row, kind)}
        size={CD.formatSize(row.size)}
        modified={CD.formatDate(row.date, 1)}
        action={action}
        extras={actions.extrasForFile(row.name).map(upToDate)}
        preview={preview}
        link={linkBlock(url)}
        cdn={cdn.canHave(row.name, kind) && <CdnLink url={cdn.linkOf(row.name)} />}
      />,
    ];
  };
  return { folder, file, binJsonOf };
}
