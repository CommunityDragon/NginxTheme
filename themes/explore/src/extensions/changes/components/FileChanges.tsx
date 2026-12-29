// The files a patch added, changed, moved and removed, folder by folder. The list is long (a few
// megabytes), so it loads when the visitor comes near it.
import type { FunctionComponent } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { addressOf } from "../state/address";
import { createFileList, type FileList } from "../state/changed-files";
import { type Changes, TEST_SERVER } from "../state/changes";
import type { Fate, Folder } from "../state/file-tree";
import { changesFolder, type PatchChanges } from "../state/files";
import { FileRow } from "./FileRow";

/** FileChanges's props */
export interface FileChangesProps {
  t: Translate;
  changes: Changes;
  patch: PatchChanges;
}

const FATES: Fate[] = ["added", "changed", "moved", "removed"];
/** how far below the window it starts to load */
const NEAR = "600px";

/** the counts, a filter and the open folder */
export const FileChanges: FunctionComponent<FileChangesProps> = ({ t, changes, patch }) => {
  const list = useMemo(
    () =>
      createFileList(changes, changesFolder(changes.game, patch.patch, patch.build), changes.ended),
    [changes, patch],
  );
  const section = useRef<HTMLElement>(null);
  const { files: folder } = changes.picks.value;

  useEffect(() => {
    if (!section.current) {
      return;
    }
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && list.load(), {
      rootMargin: NEAR,
    });
    observer.observe(section.current);
    return () => observer.disconnect();
  }, [list]);

  // an address with a folder is about the files
  useEffect(() => {
    if (folder) {
      section.current?.scrollIntoView({ block: "start" });
    }
  }, []);

  if (!patch.files) {
    return null;
  }
  const { files: counts } = patch;
  return (
    <section class="changes-card changes-files" id="files-changed" ref={section}>
      <div class="changes-files__header">
        <h3>{t("files")}</h3>
        <FatePicker t={t} list={list} counts={counts} />
        <label class="view-frame__find">
          <Icon name="search" class="sm" />
          <input
            type="search"
            value={list.word.value}
            placeholder={t("findFile")}
            aria-label={t("findFile")}
            onInput={(e) => {
              list.word.value = e.currentTarget.value;
            }}
          />
        </label>
      </div>
      {patch.patch === TEST_SERVER && !patch.build && (
        <p class="changes-files__note">{t("testFiles")}</p>
      )}
      <Crumbs t={t} changes={changes} folder={folder} />
      <Rows
        key={`${folder}/${list.fate.value}/${list.word.value}`}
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

/** all files, or only the added, changed, moved or removed ones */
function FatePicker({
  t,
  list,
  counts,
}: {
  t: Translate;
  list: FileList;
  counts: Record<Fate, number>;
}) {
  return (
    <div class="changes-fates">
      {FATES.filter((fate) => counts[fate] > 0).map((fate) => (
        <button
          key={fate}
          type="button"
          class={`chip changes-fate is-${fate}`}
          aria-pressed={list.fate.value === fate}
          onClick={() => {
            list.fate.value = list.fate.value === fate ? undefined : fate;
          }}
        >
          {t(fate)} <span class="num">{counts[fate].toLocaleString(window.CD.lang)}</span>
        </button>
      ))}
    </div>
  );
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
  <a
    class={className}
    href={addressOf({ build: changes.picks.value.build, files: folder })}
    onClick={(e) => {
      if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
        e.preventDefault();
        changes.pick({ files: folder });
      }
    }}
  >
    {children}
  </a>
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
          isFullPath={list.word.value !== ""}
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
