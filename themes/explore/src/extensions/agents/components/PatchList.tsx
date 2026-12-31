// All versions that changed numbers (?show=patches), the newest first: whom each of them changed.
import type { FunctionComponent } from "preact";
import { NoMatch } from "../../../components/NoMatch";
import { PageLink } from "../../../components/PageLink";
import type { Translate } from "../../../lib/dict";
import { changesIn, NEWEST } from "../../../lib/match-numbers";
import { nameList } from "../../../lib/name-list";
import { pictureOf } from "../../../lib/version-pictures";
import type { AgentsState } from "../state/agents";
import { thingOf } from "../state/library";
import type { ChangedThing, PatchNumbers } from "../state/number-files";
import { patchGroups, patchLabel } from "../state/patches";
import { nearestInPatches, patchesFound } from "./found-patches";
import { InNewest } from "./InNewest";

/** PatchList's props */
export interface PatchListProps {
  t: Translate;
  state: AgentsState;
}

/** as much as a page shows at first */
const BLANKS = ["a", "b", "c", "d", "e", "f", "g", "h"];

export const PatchList: FunctionComponent<PatchListProps> = ({ t, state }) => {
  if (state.version !== NEWEST) {
    return <InNewest t={t} />;
  }
  if (state.status.value !== "done") {
    return (
      <section class="numbers-group" aria-busy>
        <div class="patch-year-blank" />
        <div class="patch-rows">
          {BLANKS.map((row) => (
            <div key={row} class="patch-row" />
          ))}
        </div>
      </section>
    );
  }

  const groups = patchGroups(patchesFound(state));
  if (groups.length === 0) {
    return (
      <NoMatch
        text={t("noMatch")}
        nearest={nearestInPatches(state)}
        onNearest={state.type}
        clear={t("clear")}
        onClear={state.clearFilters}
      />
    );
  }
  return (
    <>
      {groups.map(({ id, patches }) => (
        <section key={id} class="numbers-group">
          <h3 class="num">{id}</h3>
          <div class="patch-rows">
            {patches.map((patch) => (
              <PatchRow key={patch.version} t={t} state={state} patch={patch} />
            ))}
          </div>
        </section>
      ))}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  PatchList.displayName = "PatchList";
}

/** pictures of so many: a phone has room for them beside the number */
const MOST_FACES = 5;

function PatchRow({ t, state, patch }: PatchListProps & { patch: PatchNumbers }) {
  const { version, agents, weapons, rules } = patch;
  const faces = [
    ...agents.map((thing) => ({ kind: "agents" as const, thing })),
    ...weapons.map((thing) => ({ kind: "weapons" as const, thing })),
  ];
  const names = [...agents, ...weapons].map(({ name }) => name);
  if (rules.length > 0) {
    names.push(t("rules"));
  }
  const more = faces.length - MOST_FACES;

  return (
    <PageLink state={state} to={{ kind: "patches", key: version }} class="patch-row">
      <b class="num">{patchLabel(version)}</b>
      <span class="patch-row__text">
        <span class="patch-row__names">{nameList(names)}</span>
        <small>{t("changeCount", { n: changesIn(patch) })}</small>
      </span>
      {state.hasPictures && (
        <span class="patch-row__faces" aria-hidden="true">
          {faces.slice(0, more > 1 ? MOST_FACES - 1 : MOST_FACES).map(({ kind, thing }) => (
            <Face key={thing.id} state={state} kind={kind} thing={thing} />
          ))}
          {more > 1 && <span class="num">+{more + 1}</span>}
        </span>
      )}
    </PageLink>
  );
}

/** Face's props */
interface FaceProps {
  state: AgentsState;
  kind: "agents" | "weapons";
  thing: ChangedThing;
}

function Face({ state, kind, thing: { id } }: FaceProps) {
  const path =
    kind === "agents"
      ? thingOf(state, kind, id)?.portraits.icon
      : thingOf(state, kind, id)?.picture;
  const source = pictureOf(state.version, path ?? null, 80);
  return source ? (
    <img src={source} alt="" class={kind === "weapons" ? "is-weapon" : ""} loading="lazy" />
  ) : (
    <i />
  );
}
