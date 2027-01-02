// What an extension gives to a frame on somebody else's page (src/embed): its view with nothing but the stage. An
// extension that has a file embed.tsx can be embedded; that file gives back `open`, which makes one of these.
import type { ReadonlySignal } from "@preact/signals";
import type { FunctionComponent } from "preact";
import type { PageExt } from "../api/types";
import type { PageAddress } from "./page-address";

/** what a viewer needs of the page it is on, whether that is ours or not */
export type ViewHost = Pick<PageExt, "route" | "signal" | "t" | "toast">;

/** how a stage is different when it is alone. The page of the view leaves all of it out */
export interface StageOptions {
  /** what it reads and keeps up to date, in place of the page's own address */
  address?: PageAddress;
  /** what the page has behind the stage shows through */
  isClear?: boolean;
  /** no lists are beside it: what only those need is not loaded, and nothing leads to another page */
  isAlone?: boolean;
  /** it is one of the details panel, in small: a machine with a card does no more for it than one without */
  isSmall?: boolean;
}

/** what the frame has for a view */
export interface EmbedHost extends ViewHost {
  stage: StageOptions & Required<Pick<StageOptions, "address">>;
  /** what the address asks for has a page of another view: the frame goes there and stays a frame */
  leaveFor(url: string): void;
}

/** the clips of a model, one after the other */
export interface EmbedClips {
  /** what the one that plays is called, undefined while there is none */
  label: ReadonlySignal<string | undefined>;
  count: ReadonlySignal<number>;
  isPlaying: ReadonlySignal<boolean>;
  togglePlay(): void;
  step(places: 1 | -1): void;
}

/** what stands on the stage, or why nothing does */
export interface EmbedStatus {
  /** "noWebgl" is a browser that cannot draw it, which the frame has words for */
  kind: "loading" | "ready" | "trouble" | "noWebgl";
  /** what to say about it, in the visitor's language; "" where there is nothing to say */
  text: string;
  /** how far the files are, 0 to 1 */
  progress?: number;
  canRetry?: boolean;
}

export interface EmbedView {
  /** what shows, for the tab and for who cannot see it */
  name: ReadonlySignal<string>;
  status: ReadonlySignal<EmbedStatus>;
  /** The canvas and what lies over it. It goes away with its memory on the card when the frame is out of sight for
   *  long, and a new one shows the same */
  Stage: FunctionComponent;
  retry(): void;
  /** turns it by so many radians; false where it goes no further that way */
  turnBy(angle: number): boolean;
  /** what one finger may do while the page around it scrolls with it: "turn" a model sideways, or "nothing" */
  oneFinger: "turn" | "nothing";
  clips?: EmbedClips;
  /** `factor` is what happens to the distance; undefined for a view that has no buttons for it */
  zoomBy?(factor: number): void;
  /** false while there is no distance to change, for who walks */
  canZoom?: ReadonlySignal<boolean>;
}

/** what an extension's embed.tsx has */
export type OpenEmbed = (host: EmbedHost) => EmbedView | Promise<EmbedView>;
