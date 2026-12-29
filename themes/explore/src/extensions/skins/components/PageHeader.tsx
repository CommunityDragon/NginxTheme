// What a page is about: the name, what it belongs to, the patch it came with, and its file.
import type { ComponentChildren, FunctionComponent } from "preact";
import { ListHeader } from "../../../components/ListHeader";
import type { Translate } from "../../../lib/dict";
import { fileOf } from "../../../lib/file-library";
import type { Listed } from "../state/files";
import { langOf } from "../state/library";
import type { SkinsState } from "../state/skins";

/** PageHeader's props */
export interface PageHeaderProps {
  t: Translate;
  state: SkinsState;
  /** links beside the file's */
  tools?: ComponentChildren;
  /** the line under the name */
  children?: ComponentChildren;
}

/** without a picture, which the page has right below, and as high before the lists are there */
export const PageHeader: FunctionComponent<PageHeaderProps> = (props) => {
  const { t, state, tools, children } = props;
  const { kind } = state.picks.value;
  return (
    <ListHeader
      state={state}
      label={t(kind)}
      isPlain
      headOf={({ thing: { name } }: Listed) => ({ name, lang: langOf(state, name) })}
      isLong
      file={{ href: fileOf(state.version, kind, state.locale.value), title: t("file") }}
      tools={tools}
    >
      {children}
    </ListHeader>
  );
};

if (import.meta.env.MODE === "development") {
  PageHeader.displayName = "PageHeader";
}
