// The buttons the added extensions put in one of the page's rows of buttons: the path bar, the top
// bar, the footer, the notice.
import type { FunctionComponent } from "preact";
import { Kit } from "../kit/Kit";
import type { PlaceName } from "../sandbox/protocol";
import { sessions } from "../sandbox/running";

export interface ButtonRowProps {
  place: PlaceName;
}

export const ButtonRow: FunctionComponent<ButtonRowProps> = ({ place }) => (
  <>
    {sessions.value.map((session) => (
      <Kit
        key={session.entry.id}
        nodes={session.treeOf(place).value ?? []}
        session={session}
        look="toolbar"
      />
    ))}
  </>
);

if (import.meta.env.MODE === "development") {
  ButtonRow.displayName = "ButtonRow";
}
