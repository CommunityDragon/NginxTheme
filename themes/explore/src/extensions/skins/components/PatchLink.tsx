// The patch that a thing came with, in the line under its name: it leads to all that came with it.
import type { FunctionComponent } from "preact";
import { PageLink } from "../../../components/PageLink";
import type { Translate } from "../../../lib/dict";
import { FILTERS } from "../state/address";
import type { Listed } from "../state/files";
import { sinceOf } from "../state/lists";
import type { SkinsState } from "../state/skins";
import { patchSentence } from "./texts";

/** PatchLink's props */
export interface PatchLinkProps {
  t: Translate;
  state: SkinsState;
  of: Listed;
}

/** of some kinds there are so few that no filter is there for them */
export const PatchLink: FunctionComponent<PatchLinkProps> = ({ t, state, of }) => {
  const { kind, thing } = of;
  const since = sinceOf(thing);
  const text = patchSentence(t, state, { kind, since });
  if (!FILTERS[kind].includes("patch")) {
    return <span>{text}</span>;
  }
  return (
    <PageLink state={state} to={{ kind, key: "", filters: { patch: [since] } }} class="owner-link">
      {text}
    </PageLink>
  );
};

if (import.meta.env.MODE === "development") {
  PatchLink.displayName = "PatchLink";
}
