// Every link of the game as a pattern, for people who write programs: each leads to a thing that has it.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import { PageLink } from "../../../components/PageLink";
import type { Translate } from "../../../lib/dict";
import { partOf, WHOLE } from "../state/address";
import { urlOf } from "../state/link-text";
import { type Link, listLinkOf } from "../state/service-links";
import type { ShortLinksState } from "../state/short-links";
import { fill, inOrder } from "../state/thing-links";
import { CopyLink } from "./CopyLink";
import { linkName, listName, namesOfKind } from "./words";

/** PatternList's props */
export interface PatternListProps {
  t: Translate;
  state: ShortLinksState;
}

const ICONS = { picture: "file", sound: "voice", model: "cube", data: "braces" } as const;

/** as the service sorts them, and those without a thing of its own at the end */
export const PatternList: FunctionComponent<PatternListProps> = ({ t, state }) => {
  const links = state.links.value;
  if (links.length === 0) {
    return <div class="numbers-card pattern-list__blank" aria-busy="true" />;
  }
  const ofThings = links.filter(({ kind }) => kind !== "");
  const kinds = [
    ...new Set([...Object.keys(state.facts.kinds), ...ofThings.map(({ kind }) => kind)]),
  ];
  const listed = new Set(kinds.map((kind) => listLinkOf(links, kind, listPathOf(state, kind))));
  const others = links.filter((link) => link.kind === "" && !listed.has(link));

  return (
    <>
      <p class="about-text">{t("patterns_about")}</p>
      {kinds.map((kind) => {
        const list = listLinkOf(links, kind, listPathOf(state, kind));
        const own = inOrder(
          ofThings.filter((link) => link.kind === kind),
          state.facts.kinds[kind] ?? { from: [] },
          kind,
        );
        return (
          own.length > 0 && (
            <Group
              key={kind}
              t={t}
              state={state}
              {...namesOfKind(t, state.facts, own)}
              links={own}
              list={list}
            />
          )
        );
      })}
      <Group
        t={t}
        state={state}
        title={t("others")}
        nameOf={(link) => linkName(t, link)}
        links={others}
      />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  PatternList.displayName = "PatternList";
}

const listPathOf = ({ facts }: ShortLinksState, kind: string) => facts.kinds[kind]?.list?.path;

interface GroupProps extends PatternListProps {
  title: string;
  nameOf: (link: Link) => string;
  links: Link[];
  /** the one with all things of the kind */
  list?: Link;
}

function Group({ title, nameOf, links, list, ...props }: GroupProps) {
  return (
    <section class="numbers-group">
      <h3>{title}</h3>
      <ul class="pattern-list">
        {links.map((link) => (
          <Row key={link.pattern} {...props} link={link} name={nameOf(link)} />
        ))}
        {list && <Row {...props} link={list} name={listName(props.t, list)} />}
      </ul>
    </section>
  );
}

function Row({ t, state, link, name }: PatternListProps & { link: Link; name: string }) {
  const url = urlOf(state.start.value, link, {});
  const inside = (
    <>
      <Icon name={ICONS[link.type]} class="sm" />
      <b>{name}</b>
      <code>
        {link.pattern
          .split(/(\{\w+\})/)
          .map((text, index) => (index % 2 ? <var key={text}>{text}</var> : text))}
      </code>
    </>
  );
  return (
    <li>
      {state.facts.kinds[link.kind] ? (
        <PageLink state={state} to={exampleOf(link)} class="pattern-list__link">
          {inside}
        </PageLink>
      ) : (
        <a class="pattern-list__link" href={exampleUrl(state, link)} target="_blank" rel="noopener">
          {inside}
        </a>
      )}
      <CopyLink t={t} text={url} class="chip" label={t("copy_named", { name: link.pattern })}>
        {t("copy")}
      </CopyLink>
    </li>
  );
}

const examplesIn = ({ parts }: Link) =>
  Object.fromEntries(parts.map(({ name, example }) => [name, String(example)]));

/** the page of the thing that the docs have as the example, with this link picked */
function exampleOf(link: Link) {
  const values = examplesIn(link);
  const [thing] = link.parts;
  const [, skin] = /^(.*)\/skin\/\{\w+\}$/.exec(link.rest) ?? [];
  return {
    kind: link.kind,
    key: values[thing.name],
    part: partOf({
      link: fill(skin ?? link.rest, values).toLowerCase() || WHOLE,
      variant: skin === undefined ? "" : values.skinId,
    }),
  };
}

const exampleUrl = (state: ShortLinksState, link: Link) =>
  urlOf(state.start.value, link, examplesIn(link));
