// The line under the name of a skin: its champion, how rare it is and the patch it came with.
import type { FunctionComponent } from "preact";
import { PageLink } from "../../../components/PageLink";
import { langOf } from "../state/library";
import { PatchLink } from "./PatchLink";
import type { SkinPageProps } from "./SkinPage";
import { rarityOf } from "./things";

/** the first and the last lead to the list with what they name */
export const SkinFacts: FunctionComponent<Omit<SkinPageProps, "whole">> = ({ t, state, skin }) => {
  const { champion, championName } = skin;
  const rarity = rarityOf(t, state, skin);
  return (
    <>
      <PageLink
        state={state}
        to={{ kind: "skins", key: "", filters: { of: [champion] } }}
        class="owner-link"
        lang={langOf(state, championName)}
      >
        {championName}
      </PageLink>
      {rarity && (
        <>
          {" · "}
          {rarity.gem && <img class={`rarity-gem ${rarity.look}`} src={rarity.gem} alt="" />}
          {rarity.name}
        </>
      )}
      {" · "}
      <PatchLink t={t} state={state} of={{ kind: "skins", thing: skin }} />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  SkinFacts.displayName = "SkinFacts";
}
