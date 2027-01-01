// The blocks under the hero:
//   home (/)                every game's recent updates and next patch estimates (components/Home.tsx)
//   a game's home (/tft/)   what is live, everything there is to see of the game in groups, and sheets with all its
//                           versions and its popular files (components/GameHome.tsx)
// The main game's versions and home's blocks are in one digest (state/digest.ts), another game's in its own
// (state/game.ts). What differs between games comes from their manifests (virtual:cd-games-land,
// tooling/extensions/games.ts).
//
// Both are drawn from what is stored (bars when nothing is), then again once a fresh one is there, which is asked
// for when the stored one is old. Turned off, the tiles' versions it filled are emptied again and a dropped block is
// back in the page (the place gives core's own content back). What arrives after that is not drawn.
import "../../styles/library.css";
import "../../styles/tearsheet.css";
import "../../styles/tabs.css";
import "./land.css";
import "./home.css";
import GAMES, { MAIN, OTHER } from "virtual:cd-games-land";
import type { ComponentChildren } from "preact";
import { defineExtension, type PageExt } from "../../api";
import { createSheetSwitch } from "../../lib/sheet-switch";
import { GameHome } from "./components/GameHome";
import { Home } from "./components/Home";
import type manifest from "./manifest";
import { type Digest, fetchDigest, MAX_AGE_MS } from "./state/digest";
import { fetchGame, gameKey, readGame } from "./state/game";
import { doc } from "./state/page";
import { type Releases, releasesOf, releasesOfMain } from "./state/releases";
import { readDigest, saveDigest } from "./state/stored-digest";

/** what the landing shows, rendered into the land place (#land): a new draw updates the last */
type Paint = (children: ComponentChildren) => void;

/** what the landing needs from the extension */
type LandExt = Pick<PageExt, "CD" | "signal">;

/** draws home's blocks or a game's home page, and keeps them fresh */
export default defineExtension<typeof manifest>(async (ext) => {
  const { CD, signal } = ext;
  const box = ext.page.claim("land");
  const paint: Paint = (children) => {
    if (!signal.aborted) {
      ext.page.render(box, children);
    }
  };

  // a dropped block comes back, so the place can give core's own content back into it
  const parent = box.parentNode;
  const next = box.nextSibling;
  signal.addEventListener(
    "abort",
    () => {
      if (!box.isConnected) {
        parent?.insertBefore(box, next);
      }
    },
    { once: true },
  );

  if (CD.pageType === "home") {
    await showDigest(ext, box, (digest, wait, isFadingIn) => {
      paint(<Home digest={digest} CD={CD} wait={wait} fadeIn={isFadingIn} />);
    });
    return;
  }

  const game = CD.otherGameRoot || MAIN;
  const versions = createSheetSwitch("versions", signal);
  const popular = createSheetSwitch("popular", signal);
  const draw = (releases: Releases | undefined, isFadingIn: boolean) => {
    paint(
      <GameHome
        game={game}
        CD={CD}
        releases={releases}
        isFadingIn={isFadingIn}
        versions={versions}
        popular={popular}
      />,
    );
  };
  if (game === MAIN) {
    await showDigest(ext, box, (digest, _wait, isFadingIn) => {
      draw(digest && releasesOfMain(digest), isFadingIn);
    });
  } else {
    await showOtherGame(ext, box, game, draw);
  }
});

/** the home page of a game other than the main one */
async function showOtherGame(
  { CD, signal }: LandExt,
  box: HTMLElement,
  game: string,
  draw: (releases: Releases | undefined, isFadingIn: boolean) => void,
) {
  const cached = readGame(CD, game);
  const isFadingIn = !cached;
  draw(cached ? releasesOf(game, cached) : undefined, isFadingIn);
  if (cached && Date.now() - cached.at < MAX_AGE_MS) {
    return;
  }

  try {
    const next = await fetchGame(game);
    if (signal.aborted) {
      return;
    }
    if (!next.p.length) {
      throw new Error("no export folders");
    }
    CD.setStored(gameKey(game), JSON.stringify(next));
    draw(releasesOf(game, next), isFadingIn);
  } catch (e) {
    if (signal.aborted) {
      return;
    }
    console.warn("[cd] land", e);
    if (cached) {
      return;
    }
    // a game before its first export (version.empty): its page anyway, the Live card waiting
    if (GAMES[game].empty) {
      draw(releasesOf(game, { v: 1, at: 0, p: [], f: [] }), isFadingIn);
      return;
    }
    dropLanding(box);
  }
}

/** home, or the main game's home page: both are drawn from the digest. `wait` says that home's part of it is still
 *  to come */
async function showDigest(
  { CD, signal }: LandExt,
  box: HTMLElement,
  draw: (digest: Digest | undefined, wait: boolean, isFadingIn: boolean) => void,
) {
  const onHome = CD.pageType === "home";
  // a digest cached on a main game page has no home data: home fetches its own
  const cached = readDigest(CD);
  const usable = cached && (!onHome || cached.home);
  const isFadingIn = !usable;
  const show = (digest: Digest, wait = false) => {
    draw(digest, wait, isFadingIn);
    fillTileVersions(CD, digest, signal);
  };
  if (usable) {
    show(cached);
  } else {
    draw(undefined, false, false);
  }
  if (usable && Date.now() - cached.fetchedAt < MAX_AGE_MS) {
    return;
  }

  try {
    const next = await fetchDigest(onHome, (partial) => {
      if (!usable && partial.patches.length) {
        show(partial, true);
      }
    });
    if (signal.aborted) {
      return;
    }
    if (!next.patches.length) {
      throw new Error("no patch folders");
    }
    saveDigest(CD, next);
    show(next);
  } catch (e) {
    if (signal.aborted) {
      return;
    }
    console.warn("[cd] land", e);
    // a League page's digest still fills home's feed; with nothing cached and nothing fetched, drop
    // the block (and its placeholders) and bring the plain listing back
    if (!cached) {
      dropLanding(box);
    } else if (!usable) {
      show(cached);
    }
  }
}

/** the game tiles above: their versions while cd.ver has none yet */
function fillTileVersions(CD: LandExt["CD"], digest: Digest, signal: AbortSignal) {
  if (signal.aborted) {
    return;
  }
  const versions: Record<string, string | undefined> = {
    [`${MAIN}/latest`]: digest.live.version || digest.patches[0]?.[0],
    [`${MAIN}/pbe`]: digest.pbe.version,
  };
  for (const game of OTHER) {
    versions[`${game}/latest`] = digest.liveFolders[game]?.[0];
  }

  // only the empty ones: a version cd.ver already gave stays
  let filled = false;
  for (const [key, version] of Object.entries(versions)) {
    for (const element of doc.querySelectorAll<HTMLElement>(`[data-ver="${key}"]`)) {
      if (version && !element.textContent) {
        element.textContent = version;
        filled = true;
      }
    }
  }
  // turned off: the tiles show what core fills from cd.ver, as on a page loaded with this off
  if (filled) {
    signal.addEventListener("abort", () => CD.fillVersions(), { once: true });
  }
}

/** nothing to show: drops the block (and its placeholders) and brings the plain listing back */
function dropLanding(box: HTMLElement) {
  box.remove();
  doc.documentElement.classList.remove("lroot");
}
