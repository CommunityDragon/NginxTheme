// An event: when it was, the act it started in, and what its pass gives.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { AgentsState } from "../state/agents";
import { daysText } from "../state/dates";
import type { GameEvent } from "../state/files";
import { passName } from "../state/names";
import { actOf, isNow, passesOf } from "../state/seasons";
import { type LinkRow, LinkRows } from "./LinkRows";
import { PageHeader } from "./PageHeader";
import { PassRewards } from "./PassRewards";

/** EventPage's props */
export interface EventPageProps {
  t: Translate;
  state: AgentsState;
  event: GameEvent;
}

/** the files of an event have no picture and no text */
export const EventPage: FunctionComponent<EventPageProps> = ({ t, state, event }) => {
  const passes = passesOf(state.lists.passes.value, "events", event.id);
  const act = actOf(event, state.lists.seasons.value);
  const rows: LinkRow[] = passes.map((pass) => ({
    listed: { kind: "passes", thing: pass },
    about: passName(t, state, pass.type),
  }));
  if (act) {
    rows.push({ listed: { kind: "seasons", thing: act }, about: daysText(act) });
  }

  return (
    <>
      <PageHeader t={t} state={state}>
        {daysText(event)}
        {isNow(event) && ` · ${t("now")}`}
      </PageHeader>
      <LinkRows state={state} rows={rows} />
      {passes.map((pass) => (
        <PassRewards key={pass.id} t={t} state={state} pass={pass} />
      ))}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  EventPage.displayName = "EventPage";
}
