// A battle pass, the pass of an event or the gear of an agent: when it was there, and everything it gives.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { AgentsState } from "../state/agents";
import { daysText } from "../state/dates";
import type { Listed, ListedPass } from "../state/files";
import { langOf, thingOf } from "../state/library";
import { passName } from "../state/names";
import { isFree } from "../state/passes";
import { type LinkRow, LinkRows } from "./LinkRows";
import { PageHeader } from "./PageHeader";
import { PassRewards } from "./PassRewards";

/** PassPage's props */
export interface PassPageProps {
  t: Translate;
  state: AgentsState;
  pass: ListedPass;
}

/** the rewards of a battle pass that everybody gets say so, a pass that is free says it once */
export const PassPage: FunctionComponent<PassPageProps> = ({ t, state, pass }) => {
  const owner = ownerRow(state, pass);
  return (
    <>
      <PageHeader t={t} state={state}>
        {passName(t, state, pass.type)}
        {isFree(pass) && ` · ${t("free")}`}
      </PageHeader>
      <LinkRows state={state} rows={owner ? [owner] : []} />
      <PassRewards t={t} state={state} pass={pass} />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  PassPage.displayName = "PassPage";
}

/** the act or the event with its dates, or the agent */
function ownerRow(state: AgentsState, { of }: ListedPass): LinkRow | undefined {
  const thing = of ? thingOf(state, of.kind, of.id) : undefined;
  if (!of || !thing) {
    return undefined;
  }
  const listed = { kind: of.kind, thing } as Listed;
  if ("start" in thing) {
    return { listed, about: daysText(thing) };
  }
  const role = "role" in thing ? thing.role.name : "";
  return { listed, about: <span lang={langOf(state, role)}>{role}</span> };
}
