// One changed file: its picture before and after, its name, and links to both versions.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import { compareUrl } from "../../../lib/compare-url";
import type { Translate } from "../../../lib/dict";
import { smallPicture } from "../../../lib/small-picture";
import type { ChangedFile } from "../state/file-tree";

/** FileRow's props */
export interface FileRowProps {
  t: Translate;
  patch: string;
  /** "" for a build of the test server: raw has no files of the build before */
  previous: string;
  file: ChangedFile;
  /** search results come from every folder */
  isFullPath: boolean;
}

/** a changed file leads to its comparison; a moved one says where it was */
export const FileRow: FunctionComponent<FileRowProps> = (props) => {
  const { t, patch, previous, file, isFullPath } = props;
  const { path, fate, from } = file;
  const before = fate === "added" || !previous ? "" : `/lol/${previous}/${from ?? path}`;
  const now = fate === "removed" ? "" : `/lol/${patch}/${path}`;
  const nameStart = path.lastIndexOf("/") + 1;
  const name = path.slice(nameStart);
  const comparison =
    fate === "changed" &&
    previous &&
    compareUrl(`/lol/${patch}/${path.slice(0, nameStart)}`, { file: name, before: previous });

  return (
    <div class="changes-file">
      <Icon name="file" />
      <a class="changes-file__name" href={comparison || now || before || undefined} title={path}>
        {isFullPath ? path : name}
        {from && <span class="changes-file__from">{t("from", { path: from })}</span>}
      </a>
      <span class="changes-file__pictures">
        {comparison && <Picture url={before} title={t("before")} />}
        {(now || before) && <Picture url={now || before} title={t(now ? "now" : "before")} />}
      </span>
      {comparison && (
        <a class="text-link" href={before}>
          {t("before")}
        </a>
      )}
      {comparison && (
        <a class="text-link" href={now}>
          {t("now")}
        </a>
      )}
      <span class={`changes-file__fate is-${fate}`}>{t(fate)}</span>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  FileRow.displayName = "FileRow";
}

/** a small version of a picture, nothing for other files */
function Picture({ url, title }: { url: string; title: string }) {
  const small = smallPicture(url, 80);
  return small ? (
    <img src={small} alt={title} title={title} loading="lazy" decoding="async" />
  ) : null;
}
