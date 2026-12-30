// The link as a pattern: what its parts can be, and lines for a page, a text and a program that use it.
import type { ComponentChildren, FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import { piecesOf, snippetsOf, urlOf } from "../state/link-text";
import { type Link, listLinkOf } from "../state/service-links";
import type { ShortLinksState } from "../state/short-links";
import type { ThingLink } from "../state/thing-links";
import { CopyLink } from "./CopyLink";

/** ProgramLines' props */
export interface ProgramLinesProps {
  t: Translate;
  state: ShortLinksState;
  one: ThingLink;
}

/** the link that all things have: the one of a champion's first skin */
function linkForAll({ facts, links }: ShortLinksState, { link }: ThingLink) {
  const suffix = facts.kinds[link.kind]?.variants?.part;
  const pattern = suffix ? link.pattern.replace(suffix, "") : link.pattern;
  return links.value.find((other) => other.pattern === pattern) ?? link;
}

/** where a program finds the ids of all things of the kind */
function listOf(state: ShortLinksState, link: Link) {
  const { facts, links, start, words } = state;
  const { list, from = [] } = facts.kinds[link.kind] ?? {};
  const all = from.length > 0 ? listLinkOf(links.value, link.kind, list?.path) : undefined;
  return {
    url: all ? urlOf(start.value, all, {}) : "",
    field: list?.in ?? (facts.hasPlainLists ? "" : (all?.pattern ?? "")),
    isObject: list?.isObject ?? false,
    id: list?.id ?? "id",
    words: words.value,
  };
}

/** the pattern, its parts and the lines */
export const ProgramLines: FunctionComponent<ProgramLinesProps> = ({ t, state, one }) => {
  const [shown, setShown] = useState("html");
  const link = linkForAll(state, one);
  const list = listOf(state, link);
  const [thingPart] = link.parts;
  // biome-ignore lint/suspicious/noTemplateCurlyInString: it stands in the lines for the program
  const values = { ...state.valuesOf(one), [thingPart.name]: "${id}" };

  const snippets = snippetsOf({
    url: state.urlOfLink(one),
    urlForAll: urlOf(state.start.value, link, values),
    type: link.type,
    name: state.shown.value?.thing.name ?? "",
    list,
  });
  const snippet = snippets.find(({ id }) => id === shown) ?? snippets[0];
  const pattern = `${state.host}/${piecesOf(
    { ...state.start.value, version: "{version}" },
    one.link,
    {},
  )
    .map(({ text }) => text)
    .join("/")}`;

  return (
    <section class="numbers-group link-programs">
      <h3>{t("programs")}</h3>
      <div class="numbers-card">
        <div class="code-line">
          <code>
            {pattern
              .split(/(\{\w+\})/)
              .map((text, index) => (index % 2 ? <var key={text}>{text}</var> : text))}
          </code>
          <CopyLink t={t} text={pattern} class="chip" label={t("copy_pattern")}>
            {t("copy")}
          </CopyLink>
        </div>
        <dl class="link-parts">
          <Part name="version">
            {t("part_version", { version: state.versionInUse.value || "…" })}
          </Part>
          {one.link.parts.map(({ name, values: known }) => (
            <Part key={name} name={name}>
              {name === thingPart.name && one.link.kind === state.shown.value?.kind ? (
                <ThingPart t={t} state={state} list={list} />
              ) : (
                <Words words={known.length > 0 ? known : wordsHere(state, one.link, name)} />
              )}
            </Part>
          ))}
          {one.link.languages.length > 0 && (
            <Part name="?lang=">
              <Words words={one.link.languages} />
            </Part>
          )}
        </dl>
        <div class="tabs" role="tablist">
          {snippets.map(({ id, title }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={id === snippet.id}
              class={id === snippet.id ? "on" : ""}
              onClick={() => setShown(id)}
            >
              {title}
            </button>
          ))}
        </div>
        <div class="code-line is-lines">
          <pre>
            <code>{snippet.text}</code>
          </pre>
          <CopyLink t={t} text={snippet.text} class="chip" label={t("copy_lines")}>
            {t("copy")}
          </CopyLink>
        </div>
      </div>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  ProgramLines.displayName = "ProgramLines";
}

function Part({ name, children }: { name: string; children: ComponentChildren }) {
  return (
    <div>
      <dt>
        <code>{name}</code>
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

/** the ways to write the thing, and the list of all others */
function ThingPart({
  t,
  state,
  list,
}: Omit<ProgramLinesProps, "one"> & { list: { url: string; words: string[] } }) {
  if (list.words.length > 0) {
    return <Words words={list.words} />;
  }
  return (
    <>
      <Words words={state.names.value.map(({ text }) => text)} />
      {list.url && (
        <a href={list.url} target="_blank" rel="noopener">
          {t("all_ids")}
        </a>
      )}
    </>
  );
}

const Words = ({ words }: { words: string[] }) => (
  <>
    {words.map((word) => (
      <code key={word}>{word}</code>
    ))}
  </>
);

/** what the part is in the links of this thing */
const wordsHere = ({ thingLinks, variants }: ShortLinksState, link: Link, part: string) => {
  const here = thingLinks.value
    .filter((one) => one.link === link)
    .map(({ values }) => values[part]);
  return here.length > 1 ? here : variants.value.map(({ id }) => id);
};
