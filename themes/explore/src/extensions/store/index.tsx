// Extensions other people made: the page where a visitor finds and adds them (?view=extensions,
// page/, a chunk of its own), and the sandbox that runs the added ones (sandbox/), on every page of
// a game. How it all fits together, and why the code of strangers can do no harm:
// ARCHITECTURE.md, "Added extensions".
//
// The setup, in order:
//   1. what was added, kept in step with other tabs and with the registry (state/added.ts)
//   2. the sessions of the added extensions that are on, and their hidden frames (sandbox/)
//   3. what they draw, in the page's public places (components/)
//   4. on its own two views, the page asked for
import { defineExtension, type PageExt } from "../../api";
import { ADDED_FILE_ACTIONS_EVENT, DETAILS_PANEL, sendEvent } from "../../lib/events";
import { ButtonRow, PathBarButtons } from "./components/ButtonRow";
import { DetailsBlock } from "./components/DetailsBlock";
import { Frames } from "./components/Frames";
import { OwnPage } from "./components/OwnPage";
import { OwnPageSide } from "./components/OwnPageSide";
import { SideBlocks } from "./components/SideBlocks";
import type manifest from "./manifest";
import { linkAddress } from "./sandbox/addresses";
import { mayRunHere, type PageFacts, pageFacts } from "./sandbox/page-facts";
import { keepRunning, sessions } from "./sandbox/running";
import { bringUpToDate, followOtherTabs } from "./state/added";
import { followDevServer } from "./state/dev";
import { textIn } from "./state/entry";
import "../../styles/toggle-switch.css";
import "./added.css";

export default defineExtension<typeof manifest>(async (ext) => {
  const { page, route, signal } = ext;
  if (route.view === "extensions") {
    const { renderStorePage } = await import("./page/render");
    renderStorePage(ext);
  } else {
    // a pulled version must not start: what is new comes first, unless the registry is out of reach
    await bringUpToDate();
  }
  if (signal.aborted || !mayRunHere(ext.CD)) {
    return;
  }

  const ownView =
    route.view === "ext" ? (new URLSearchParams(location.search).get("id") ?? "") : "";
  const facts = pageFacts(ext, ownView);
  followOtherTabs(signal);
  followDevServer(signal);
  keepRunning(ext, facts);
  page.render("overlay", <Frames />);
  if (route.view === "ext") {
    page.render("view.side", <OwnPageSide openId={ownView} />);
    page.render("view.center", <OwnPage ext={ext} id={ownView} />, { class: "own-page" });
  }
  await showPlaces(ext, facts);
});

/** the places of this page the added extensions draw in */
async function showPlaces(ext: PageExt, facts: PageFacts) {
  const { page } = ext;
  const places = facts.placesFor("");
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
