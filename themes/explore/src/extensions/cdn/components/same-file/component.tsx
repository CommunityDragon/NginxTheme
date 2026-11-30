// The "Same file on RAW" link, shown while every value is the default.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../../components/icon";
import type { Translate } from "../../../../lib/dict";
import { breakAfter } from "../../../../lib/markup";

/** SameFile's props */
export interface Props {
  /** the extension's strings */
  t: Translate;
  /** the same file's path on raw, under /lol/ */
  path: string;
}

/** "Same file on RAW:" and its link, cut on the left past 64 characters */
export const SameFile: FunctionComponent<Props> = ({ t, path }) => (
  <div class="cdn-same-file">
    <Icon name="folder" class="sm" />
    <span>{t("same")}</span>
    <a href={`/lol/${path}`} title={path}>
      {breakAfter(path.length > 64 ? `…${path.slice(-63)}` : path, /\//g)}
    </a>
  </div>
);

if (import.meta.env.MODE === "development") SameFile.displayName = "SameFile";
