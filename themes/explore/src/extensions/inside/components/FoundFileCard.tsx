// One file with the text in it: its path, how often it has it, and the first places.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { inFolderUrl } from "../../../lib/file-url";
import { breakAfter } from "../../../lib/markup";
import { lineLink } from "../state/links";
import type { FoundFile } from "../state/service";

/** FoundFileCard's props */
export interface FoundFileCardProps {
  /** the extension's strings */
  t: Translate;
  /** the patch searched: "lol/latest" */
  patch: string;
  /** the file */
  file: FoundFile;
}

/** a file; its name opens its folder with the file picked, a place opens the file there */
export const FoundFileCard: FunctionComponent<FoundFileCardProps> = ({ t, patch, file }) => {
  const nameAt = file.path.lastIndexOf("/") + 1;
  return (
    <article class="inside-file">
      <h3>
        <Icon name={/\.json$/.test(file.path) ? "json" : "bin"} class="sm" />
        <a href={inFolderUrl(patch, file.path)} title={t("folder")}>
          <span class="inside-file__folder">{breakAfter(file.path.slice(0, nameAt), /\//g)}</span>
          <span class="inside-file__name">{file.path.slice(nameAt)}</span>
        </a>
        <small class="num">{t("places", { n: file.count })}</small>
      </h3>
      {file.lines.map((line) => (
        <a class="inside-file__place" href={lineLink(patch, file, line)}>
          {line.keys?.length || line.line ? (
            <span class="inside-file__keys">
              {line.line ? <span class="num">{line.line}</span> : null}
              {line.keys?.filter(Boolean).map((key) => (
                <span>{key}</span>
              ))}
            </span>
          ) : null}
          <code>
            {breakAfter(line.before, /\//g)}
            <wbr />
            <mark>{line.match}</mark>
            <wbr />
            {breakAfter(line.after, /\//g)}
          </code>
        </a>
      ))}
    </article>
  );
};

if (import.meta.env.MODE === "development") {
  FoundFileCard.displayName = "FoundFileCard";
}
