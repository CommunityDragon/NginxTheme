// The pass that a skin, a card or another thing is from.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { AgentsState } from "../state/agents";
import type { Listed } from "../state/files";
import { passName } from "../state/names";
import { LinkRows } from "./LinkRows";

/** FromPass' props */
export interface FromPassProps {
  t: Translate;
  state: AgentsState;
  listed: Listed;
}

/** nothing for what players get in another way */
export const FromPass: FunctionComponent<FromPassProps> = ({ t, state, listed }) => {
  const pass = state.passWith.value(listed.kind, listed.thing.id);
  return pass ? (
    <section class="numbers-group">
      <h3>{t("fromPass")}</h3>
      <LinkRows
        state={state}
        rows={[{ listed: { kind: "passes", thing: pass }, about: passName(t, state, pass.type) }]}
      />
    </section>
  ) : null;
};

if (import.meta.env.MODE === "development") {
  FromPass.displayName = "FromPass";
}
