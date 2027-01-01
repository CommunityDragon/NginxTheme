// The files a patch added, changed, moved and removed, folder by folder. The list is long (a few
// megabytes), so it loads when the visitor opens it.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import { InnerLink } from "../../../components/InnerLink";
import type { Translate } from "../../../lib/dict";
import type { FileList } from "../state/changed-files";
import type { Changes } from "../state/changes";
import type { Fate, Folder } from "../state/file-tree";
import type { PatchChanges } from "../state/files";
import { FileRow } from "./FileRow";

/** FileChanges's props */
export interface FileChangesProps {
  t: Translate;
  changes: Changes;
  patch: PatchChanges;
}

const FATES: Fate[] = ["added", "changed", "moved", "removed"];

/** the open folder, or the files that fit */
export const FileChanges: FunctionComponent<FileChangesProps> = ({ t, changes, patch }) => {
  const list = changes.files.value;
  const { files: folder } = changes.under.value;
  if (!patch.files || !list) {
    return <p class="changes-none">{t("noFiles")}</p>;
  }
  return (
    <section class="changes-card">
      <Crumbs t={t} changes={changes} folder={folder} />
      <Rows
        key={`${folder}/${list.fate.value}/${changes.text.value}`}
        t={t}
        changes={changes}
        patch={patch}
        list={list}
      />
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  FileChanges.displayName = "FileChanges";
}

/** the way to the open folder, each step a link */
function Crumbs({ t, changes, folder }: { t: Translate; changes: Changes; folder: string }) {
  const steps = folder ? folder.split("/") : [];
  return (
    <nav class="changes-crumbs" aria-label={t("files")}>
      <FolderLink changes={changes} folder="">
        {t("allFiles")}
      </FolderLink>
      {steps.map((name, index) => {
        const path = steps.slice(0, index + 1).join("/");
        return (
          <span key={path}>
            {" / "}
            <FolderLink changes={changes} folder={path}>
              {name}
            </FolderLink>
          </span>
        );
      })}
    </nav>
  );
}

/** opens a folder without loading the page again */
const FolderLink: FunctionComponent<{ changes: Changes; folder: string; class?: string }> = ({
  changes,
  folder,
  class: className,
  children,
}) => (
  <InnerLink
    class={className}
    href={changes.addressHere({ build: changes.under.value.build, files: folder, list: "files" })}
    onPick={() => changes.openFolder(folder)}
  >
    {children}
  </InnerLink>
);

/** rows drawn at once */
const PAGE = 100;

/** Rows's props */
interface RowsProps extends FileChangesProps {
  list: FileList;
}

/** the folders and files in the open folder */
function Rows({ t, changes, patch, list }: RowsProps) {
  const [limit, setLimit] = useState(PAGE);
  if (!list.files.value) {
    return (
      <div class="changes-files__rows is-waiting" role="status">
        <p class="changes-files__note">{t(list.hasFailed.value ? "failed" : "loading")}</p>
        {list.hasFailed.value && (
          <button type="button" class="btn" onClick={list.load}>
            {t("again")}
          </button>
        )}
      </div>
    );
  }

  const { folders, files } = list.shown.value;
  const left = files.length - limit;

  return (
    <div class="changes-files__rows">
      {folders.map((folder) => (
        <FolderRow key={folder.path} t={t} changes={changes} folder={folder} />
      ))}
      {files.slice(0, limit).map((file) => (
        <FileRow
          key={file.path}
          t={t}
          patch={patch.patch}
          previous={patch.build ? "" : patch.previous}
          file={file}
          isFullPath={changes.text.value !== ""}
        />
      ))}
      {folders.length + files.length === 0 && <p class="changes-files__note">{t("noFiles")}</p>}
      {left > 0 && (
        <button type="button" class="btn changes-card__more" onClick={() => setLimit(limit + PAGE)}>
          {t("showMore", { n: Math.min(left, PAGE) })}
        </button>
      )}
    </div>
  );
}

/** a folder's name, and how many files in it were added, changed, moved and removed */
function FolderRow({ t, changes, folder }: { t: Translate; changes: Changes; folder: Folder }) {
  return (
    <FolderLink changes={changes} folder={folder.path} class="changes-file">
      <Icon name="folder" />
      <span class="changes-file__name">{folder.name}</span>
      <span class="changes-file__counts num">
        {FATES.filter((fate) => folder.counts[fate] > 0).map((fate) => (
          <span key={fate} class={`is-${fate}`} title={t(fate)}>
            {folder.counts[fate].toLocaleString(window.CD.lang)}
          </span>
        ))}
      </span>
    </FolderLink>
  );
}
