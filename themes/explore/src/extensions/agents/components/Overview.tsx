// All things of a list that the filters leave, under their headings.
import type { FunctionComponent } from "preact";
import { type Shelf, Shelves } from "../../../components/Shelves";
import type { Translate } from "../../../lib/dict";
import { partOf } from "../../../lib/list-address";
import { isOverview, isSheet, kindsUnder, type ThingKind } from "../state/address";
import type { AgentsState } from "../state/agents";
import type { Listed } from "../state/files";
import { abilityNamed } from "../state/lists";
import { headingName } from "../state/names";
import { classesIn, countIn, rolesIn } from "../state/versions";
import { layoutOf } from "./things";

/** Overview's props */
export interface OverviewProps {
  t: Translate;
  state: AgentsState;
}

const blank = (id: string, kind: ThingKind, count: number): Shelf<Listed> => ({
  id,
  kind,
  things: Array.from({ length: count }, () => undefined),
});

/** what stands in the place of a list until it is there, as high as the list */
function blankShelves(
  { version, hasKind }: AgentsState,
  kind: ThingKind | "collection" | "world",
): Shelf<Listed>[] {
  switch (kind) {
    case "agents":
      return rolesIn(version).map(({ id, count }) => blank(`role_${id}`, kind, count));
    case "weapons":
      return classesIn(version).map(({ id, count }) => blank(`class_${id}`, kind, count));
    case "collection":
    case "world":
      return kindsUnder(kind)
        .filter(hasKind)
        .map((id) => blank(id, id, countIn(version, id)));
    default:
      // the first weapon's name is not known yet
      return [blank(kind === "skins" ? "" : kind, kind, 60)];
  }
}

/** on a page with some of each kind there are only so many rows */
const MOST_ROWS = 2;

/** the headings of the weapons lead to them, those of the kinds to their lists */
export const Overview: FunctionComponent<OverviewProps> = ({ t, state }) => {
  const { kind: list } = state.picks.value;
  if (isSheet(list)) {
    return null;
  }
  const isShort = isOverview(list);
  return (
    <Shelves
      state={state}
      shelves={state.groups.value}
      blanks={() => blankShelves(state, list)}
      layoutOf={(kind) => layoutOf(state, kind)}
      nameOf={(shelf) => (shelf.id === "" ? "" : headingName(t, state, shelf))}
      headingTo={({ id, kind }) => {
        if (isShort) {
          return { kind, key: "" };
        }
        return list === "skins" && id !== list ? { kind: "weapons", key: id } : undefined;
      }}
      partOf={(listed) => abilityPart(state, listed)}
      mostRows={isShort ? MOST_ROWS : undefined}
      none={t("noMatch")}
      clear={t("clear")}
    />
  );
};

if (import.meta.env.MODE === "development") {
  Overview.displayName = "Overview";
}

/** the ability that was typed, on the page of its agent */
function abilityPart(state: AgentsState, { kind, thing }: Listed) {
  const ability = kind === "agents" ? abilityNamed(thing, state.text.value) : undefined;
  return ability && partOf("ability", ability.slot);
}
