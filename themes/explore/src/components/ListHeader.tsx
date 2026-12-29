// What a page of a view with lists is about (lib/list-state): the picture, the name, which opens the list of
// all, a line about it, and its file.
import type { ComponentChildren } from "preact";
import type { ListedThing, ListView } from "../lib/list-state";
import { ThingHeader } from "./ThingHeader";

/** what the header shows of a thing */
export interface HeadThing {
  name: string;
  /** of the name, when it is not in the page's language */
  lang?: string;
  /** the small picture's address */
  source?: string;
}

/** ListHeader's props */
export interface ListHeaderProps<Listed extends ListedThing> {
  state: ListView<Listed>;
  /** what the list is of, read out */
  label: string;
  /** classes of the picture */
  look?: string;
  /** things of this kind have no picture */
  isPlain?: boolean;
  headOf: (listed: Listed) => HeadThing;
  /** the browser's own list gets slow with many names: the name is a plain title then */
  isLong: boolean;
  /** where all things of the kind are, and what the link says */
  file: { href: string; title: string };
  /** links beside the file's */
  tools?: ComponentChildren;
  /** a line under the name */
  children?: ComponentChildren;
}

/** as high before the lists are there; the names are those of the side column */
export function ListHeader<Listed extends ListedThing>(props: ListHeaderProps<Listed>) {
  const { state, label, look, isPlain, headOf, isLong, file, tools, children } = props;
  const { kind } = state.picks.value;
  const shown = state.shown.value;
  const head = shown && headOf(shown);

  const found = state.found.value.filter((listed) => listed.kind === kind);
  // a filter that leaves out the thing itself would leave the list without it
  const isFound = found.some(({ thing }) => thing === shown?.thing);
  const listed = shown && !isFound ? [shown, ...found] : found;

  return (
    <ThingHeader
      icon={head?.source}
      look={look}
      isPlain={isPlain}
      label={label}
      name={head?.name}
      lang={head?.lang}
      picked={shown?.thing.id ?? ""}
      rows={
        isLong ? undefined : listed.map((one) => ({ key: one.thing.id, name: headOf(one).name }))
      }
      onPick={(key) => state.pick({ kind, key })}
      subtitle={children}
    >
      <a class="chip" href={file.href} title={file.title}>
        JSON
      </a>
      {tools}
    </ThingHeader>
  );
}

if (import.meta.env.MODE === "development") {
  ListHeader.displayName = "ListHeader";
}
