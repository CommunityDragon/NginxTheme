// The page of one thing with all of its links: the picked one large, and under it the others.
import type { FunctionComponent } from "preact";
import { useRef } from "preact/hooks";
import { PageLink } from "../../../components/PageLink";
import { SkinStrip } from "../../../components/SkinStrip";
import { ThingHeader } from "../../../components/ThingHeader";
import { TileShelf } from "../../../components/TileShelf";
import type { Translate } from "../../../lib/dict";
import { cdnDocs } from "../../../lib/short-links-url";
import { fileUrl } from "../../../lib/version-pictures";
import type { ShortLinksState } from "../state/short-links";
import { pathOf } from "../state/things";
import { LinkSets } from "./LinkSets";
import { PickedLink } from "./PickedLink";
import { ProgramLines } from "./ProgramLines";
import { iconOf, langOf, layoutOf, lookOf } from "./things";
import { kindName } from "./words";

/** ThingPage's props */
export interface ThingPageProps {
  t: Translate;
  state: ShortLinksState;
}

/** of its own things; the heading leads to all */
const MOST_ROWS = 2;

/** the head and the large link have their size before the thing's data is there */
export const ThingPage: FunctionComponent<ThingPageProps> = ({ t, state }) => {
  const large = useRef<HTMLDivElement>(null);
  const isReady = state.status.value === "done";
  const one = isReady ? state.current.value : undefined;
  const { kind } = state.picks.value;

  /** the large one is above the others, and may be out of sight */
  function show(key: string) {
    state.change({ link: key });
    const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    large.current?.scrollIntoView({ block: "nearest", behavior: isCalm ? "auto" : "smooth" });
  }

  return (
    <>
      <Head t={t} state={state} />
      <div ref={large} class="picked-link__place">
        <PickedLink t={t} state={state} one={one} />
        {state.facts.kinds[kind].variants && <Variants t={t} state={state} />}
      </div>
      {one && (
        <>
          <LinkSets t={t} state={state} onPick={show} />
          <ProgramLines t={t} state={state} one={one} />
          {(state.facts.kinds[kind].own ?? []).map((own) => (
            <TileShelf
              key={own}
              state={state}
              title={kindName(t, state.facts, own)}
              to={{ kind: own, key: "", text: state.shown.value?.thing.name }}
              things={state.ownOf(own)}
              layout={layoutOf(state, own)}
              mostRows={MOST_ROWS}
            />
          ))}
        </>
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ThingPage.displayName = "ThingPage";
}

function Head({ t, state }: ThingPageProps) {
  const { kind, key } = state.picks.value;
  const listed = state.shown.value;
  const page = state.facts.kinds[kind].page;
  const url = page && listed && state.facts.pageUrl(state.version, page, listed.thing.id);

  return (
    <ThingHeader
      icon={iconAbove(state)}
      look={lookOf(state, kind)}
      label={kindName(t, state.facts, kind)}
      name={listed?.thing.name}
      lang={langOf(state)}
      picked={key}
      onPick={() => undefined}
      subtitle={
        <>
          <PageLink state={state} to={{ kind, key: "" }} class="owner-link">
            {kindName(t, state.facts, kind)}
          </PageLink>
          {listed?.thing.about && ` · ${listed.thing.about}`}
        </>
      }
    >
      {url && (
        <a class="chip" href={url}>
          {t("own_page")}
        </a>
      )}
      <a class="chip" href={cdnDocs()}>
        {t("docs")}
      </a>
    </ThingHeader>
  );
}

/** what no list has a picture of is shown with the first of its links */
function iconAbove(state: ShortLinksState) {
  const listed = state.shown.value;
  if (!listed || listed.thing.icon) {
    return listed && iconOf(state, listed, 80);
  }
  const first = state.thingLinks.value.find(({ link }) => link.type === "picture");
  return first && state.status.value === "done" ? state.urlOfLink(first) : undefined;
}

/** the skins of a champion; the links are those of the picked one */
function Variants({ t, state }: ThingPageProps) {
  const variants = state.variants.value;
  const skins = variants.map(({ id, name, picture }) => {
    const path = pathOf(picture);
    return { number: Number(id), name, tile: path ? fileUrl(state.version, path) : "" };
  });
  const picked = Number(state.picked.value.variant || variants[0]?.id);
  return (
    <SkinStrip
      skins={skins}
      picked={skins.find(({ number }) => number === picked)}
      numbered={(number) => `${t("skin")} ${number}`}
      onPick={(number) => state.change({ variant: number ? String(number) : "" })}
    />
  );
}
