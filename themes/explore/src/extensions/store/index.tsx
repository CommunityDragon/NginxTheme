// Extensions other people made: the page where a visitor finds and adds them (#/extensions,
// page/, a chunk of its own), and the sandbox that runs the added ones (sandbox/), on every page of
// a game. How it all fits together, and why the code of strangers can do no harm:
// ARCHITECTURE.md, "Added extensions".
//
// The setup, in order:
//   1. what was added, kept in step with other tabs and with the registry (state/added.ts)
//   2. the sessions of the added extensions that are on, and their hidden frames (sandbox/)
//   3. what they draw, in the page's public places (components/)
// It waits until something was added, or until one of the two pages opens: the Extensions page, and
// #/ext/<id>, which an added extension draws.

import { defineExtension, definePage, type PageExt } from "../../api";
import { ADDED_FILE_ACTIONS_EVENT, DETAILS_PANEL, sendEvent } from "../../lib/events";
import { addressWords } from "../../lib/page-address";
import { ButtonRow, PathBarButtons } from "./components/ButtonRow";
import { DetailsBlock } from "./components/DetailsBlock";
import { Frames } from "./components/Frames";
import { OwnPage } from "./components/OwnPage";
import { OwnPageSide } from "./components/OwnPageSide";
import { SideBlocks } from "./components/SideBlocks";
import type manifest from "./manifest";
import { linkAddress } from "./sandbox/addresses";
import { mayRunHere, type PageFacts, pageFacts } from "./sandbox/page-facts";
import { keepRunning, ownPage, sessions } from "./sandbox/running";
import { bringUpToDate, followOtherTabs } from "./state/added";
import { followDevServer } from "./state/dev";
import { textIn } from "./state/entry";
import "../../styles/toggle-switch.css";
import "./added.css";

export default defineExtension<typeof manifest>(async (ext) => {
  const { page, signal } = ext;
  // what wakes it, once it is there
  ext.on(NEEDED, () => undefined);
  // a pulled version must not start: what is new comes first, unless the registry is out of reach
  await bringUpToDate();
  if (signal.aborted || !mayRunHere(ext.CD)) {
    return;
  }

  const facts = pageFacts(ext);
  followOtherTabs(signal);
  followDevServer(signal);
  keepRunning(ext, facts);
  page.render("overlay", <Frames />);
  await showPlaces(ext, facts);
});

/** one of the two pages is open (manifest: start) */
const NEEDED = "store:needed";

export const page = definePage<typeof manifest>(async (ext) => {
  ext.emit(NEEDED);
  if (ext.route.view === "extensions") {
    const { renderStorePage } = await import("./page/render");
    if (!ext.signal.aborted) {
      renderStorePage(ext);
    }
    return;
  }

  const id = addressWords().get("id") ?? "";
  ownPage.value = id;
  ext.signal.addEventListener("abort", () => {
    ownPage.value = "";
  });
  ext.page.render("view.side", <OwnPageSide openId={id} />);
  ext.page.render("view", <OwnPage ext={ext} id={id} />, { class: "own-page" });
});

/** the places of this page the added extensions draw in */
async function showPlaces(ext: PageExt, facts: PageFacts) {
  const { page } = ext;
  const places = facts.places;
  for (const place of ["nav.actions", "footer.actions"] as const) {
    page.render(place, <ButtonRow place={place} />, { class: "added-actions" });
  }
  if (places.includes("view.actions")) {
    page.render("view.actions", <PathBarButtons />, { class: "added-actions" });
  }
  // the notice is only on some pages
  if (places.includes("notice.actions") && document.querySelector(".notice__actions")) {
    page.render("notice.actions", <ButtonRow place="notice.actions" />, { class: "added-actions" });
  }
  if (places.includes("side")) {
    page.render("side", <SideBlocks ext={ext} />);
  }
  if (places.includes("details.top") && (await hasDetailsPanel(ext))) {
    page.render("details.top", <DetailsBlock ext={ext} facts={facts} />);
    offerFileActions(ext.signal);
  }
}

/** waits for the details panel, which the extension of that name draws; false when it is off */
async function hasDetailsPanel(ext: PageExt) {
  const [panel] = await ext.use(DETAILS_PANEL);
  return panel === true && !ext.signal.aborted;
}

/** the buttons the running extensions add for a file, for the details panel to draw */
function offerFileActions(signal: AbortSignal) {
  const stopFollowing = sessions.subscribe((running) => {
    const actions = running.flatMap(({ entry }) =>
      entry.fileActions
        // on our own hosts only, like every link of an extension
        .filter(({ href }) => linkAddress(href, location.href) !== null)
        .map(({ endings, label, icon, href }) => ({
          match: `(?:${endings.map(escapeForPattern).join("|")})$`,
          label: "",
          en: textIn(label),
          icon,
          href,
        })),
    );
    sendEvent(ADDED_FILE_ACTIONS_EVENT, actions);
  });
  signal.addEventListener("abort", stopFollowing);
}

const escapeForPattern = (text: string) => text.replace(/[^\w]/g, "\\$&");
