// The files found: how many, the files, and more of them on demand.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { Search } from "../state/search";
import { FoundFileCard } from "./FoundFileCard";

/** FoundFiles's props */
export interface FoundFilesProps {
  /** the extension's strings */
  t: Translate;
  /** the page's search */
  search: Search;
}

/** the files that have the text; those of the search before stay, dimmed, until the next are in */
export const FoundFiles: FunctionComponent<FoundFilesProps> = ({ t, search }) => {
  const files = search.found.value?.files || [];
  const hasMore = search.found.value?.next !== undefined;
  const isWaiting = search.status.value === "waiting";
  const isLoadingMore = search.isLoadingMore.value;
  return (
    <div class={isWaiting ? "inside-found is-waiting" : "inside-found"} aria-busy={isWaiting}>
      <p class="inside-found__count num" role="status">
        {isWaiting ? t("searching") : t(hasMore ? "first" : "files", { n: files.length })}
      </p>
      {files.map((file) => (
        <FoundFileCard key={file.path} t={t} patch={search.patch} file={file} />
      ))}
      {hasMore ? (
        <button type="button" class="btn" disabled={isLoadingMore} onClick={search.more}>
          {t(isLoadingMore ? "searching" : "more")}
        </button>
      ) : null}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  FoundFiles.displayName = "FoundFiles";
}
