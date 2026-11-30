// The main game's root and home: which blocks a page gets
import type { FunctionComponent } from "preact";
import type { Digest } from "../../state/digest";
import { Home } from "../home";
import { MainSidebar } from "../main-sidebar";
import { PatchPicker } from "../patch-picker";

/** Landing's props */
export interface Props {
  /** missing before a first digest: placeholders */
  digest?: Digest;
  CD: CDGlobal;
  /** the digest has no home data yet (still loading) */
  wait?: boolean;
  /** placeholders were on screen, so what replaces them fades in */
  fadeIn?: boolean;
}

/** the blocks of the main game's root, or home's */
export const Landing: FunctionComponent<Props> = ({ digest, CD, wait, fadeIn }) => {
  if (CD.pageType === "home") return <Home digest={digest} CD={CD} wait={wait} fadeIn={fadeIn} />;
  return (
    <div class={fadeIn ? "homegrid homegrid--root is-fading-in" : "homegrid homegrid--root"}>
      <PatchPicker digest={digest} CD={CD} />
      <MainSidebar digest={digest} CD={CD} />
    </div>
  );
};

if (import.meta.env.MODE === "development") Landing.displayName = "Landing";
