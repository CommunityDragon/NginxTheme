// The buttons the added extensions put in one of the page's rows of buttons: the path bar, the top
// bar, the footer, the notice.
import type { FunctionComponent } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { Kit } from "../kit/Kit";
import type { PlaceName } from "../sandbox/protocol";
import { sessions } from "../sandbox/running";
import { roomOf, saveRoom } from "../state/reserved";
import { useWait } from "./use-wait";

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

/** the ones in the path bar: their room is kept from the first paint, or the crumbs beside them
 *  would fold again when they come */
export const PathBarButtons: FunctionComponent = () => {
  const { CD } = window;
  const row = useRef<HTMLDivElement>(null);
  const isWaiting = useWait("view.actions");

  useLayoutEffect(() => {
    if (!isWaiting && row.current) {
      saveRoom(CD, "actions", row.current.offsetWidth);
    }
  });

  return (
    <div
      ref={row}
      class="added-actions__row"
      style={{ minWidth: isWaiting ? `${roomOf(CD, "actions")}px` : undefined }}
    >
      <ButtonRow place="view.actions" />
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  ButtonRow.displayName = "ButtonRow";
  PathBarButtons.displayName = "PathBarButtons";
}
