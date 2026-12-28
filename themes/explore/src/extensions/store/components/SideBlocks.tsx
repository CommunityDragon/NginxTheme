// What the added extensions show in the side column: a card each, under the page's own lists, with
// its name on it so nobody takes it for a part of the site.
import type { FunctionComponent } from "preact";
import type { PageExt } from "../../../api";
import { Kit } from "../kit/Kit";
import { sessions } from "../sandbox/running";
import { textIn } from "../state/entry";
import { ExtensionIcon } from "./ExtensionIcon";
import { SmoothHeight } from "./SmoothHeight";
import { TestMark } from "./TestMark";

export interface SideBlocksProps {
  ext: PageExt;
}

export const SideBlocks: FunctionComponent<SideBlocksProps> = ({ ext }) => (
  <SmoothHeight>
    {sessions.value.map((session) => {
      const nodes = session.treeOf("side").value;
      return nodes?.length ? (
        <section class="added-side" key={session.entry.id}>
          <h3>
            <ExtensionIcon entry={session.entry} host={session.host} size={16} />
            {textIn(session.entry.name)}
            <TestMark ext={ext} session={session} />
          </h3>
          <div class="kit">
            <Kit nodes={nodes} session={session} />
          </div>
        </section>
      ) : null;
    })}
  </SmoothHeight>
);

if (import.meta.env.MODE === "development") {
  SideBlocks.displayName = "SideBlocks";
}
