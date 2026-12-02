// Landing blocks under the hero, drawn from the digest in state/digest.ts:
//   home (/)          every game's recent updates and next patch estimates (components/Home.tsx)
//   the main game's   this season's patches as tiles and earlier seasons folded; beside them the
//   root (/lol/)      channel cards, your pins and recent folders, an index of popular files
//   another game's    the export folders as tiles; beside them the live card, your pins and
//   root (/tft/, ...) recent folders, an index of popular files for that game
// (components/Landing.tsx, components/GameVersions.tsx). What differs between games comes from their
// manifests (virtual:cd-games-land, tooling/extensions/games.ts)
//
// The setup does, in order:
// 1. on another game's root: its landing from the cached game (bars when none), then a fresh one
//    when the cache is old, or the plain listing back when there is nothing to show;
// 2. on home and the main game's root: the landing (or home) from the cached digest (placeholders
//    when none), then a fresh digest when it is old, and the game tiles' versions from it.
// Turned off, the tiles' versions it filled are emptied again and a dropped block is back in
// the page (the place gives core's own content back). What arrives after that is not drawn.
import "./land.css";
import "./home.css";
import GAMES, { MAIN, OTHER } from "virtual:cd-games-land";
import type { ComponentChildren } from "preact";
import { defineExtension, type PageExt } from "../../api";
import { GameSidebar } from "./components/GameSidebar";
import { GameVersions } from "./components/GameVersions";
import { Home } from "./components/Home";
import { Landing } from "./components/Landing";
import { PopularSection } from "./components/PopularSection";
import type manifest from "./manifest";
import { type Digest, fetchDigest, MAX_AGE_MS } from "./state/digest";
import { fetchGame, type Game, gameKey, readGame } from "./state/game";
import { doc } from "./state/page";
import { readDigest, saveDigest } from "./state/stored-digest";
import { isFew, shape, shapeGuess } from "./state/version-shape";

/** what the landing shows, rendered into the land place (#land): a new draw updates the last */
type Paint = (children: ComponentChildren) => void;

/** what the landing needs from the extension */
type LandExt = Pick<PageExt, "CD" | "signal">;

/** draws home's or a game root's landing from the digest, and refreshes it */
export default defineExtension<typeof manifest>(async (ext) => {
  const box = ext.page.claim("land");
  const paint: Paint = (children) => {
    if (!ext.signal.aborted) {
      ext.page.render(box, children);
    }
  };

  // a dropped block comes back, so the place can give core's own content back into it
  const parent = box.parentNode;
  const next = box.nextSibling;
  ext.signal.addEventListener(
    "abort",
    () => {
      if (!box.isConnected) {
        parent?.insertBefore(box, next);
      }
    },
    { once: true },
  );

  // the root of a game other than the main one
  const game = ext.CD.otherGameRoot;
  if (game) {
    await showGameRoot(ext, box, paint, game);
  } else {
    await showMainLanding(ext, box, paint);
  }
});

/** another game's root: its landing from the cached game (bars when none), then a fresh one when
 *  the cache is old, or the plain listing back when there is nothing to show */
async function showGameRoot({ CD, signal }: LandExt, box: HTMLElement, paint: Paint, game: string) {
  const cached = readGame(CD, game);
  // nothing cached: the landing with bars at once (A2-n7), what arrives fading in over them
  // (.is-fading-in)
  const fadeIn = !cached;
  const draw = (data?: Game) => {
    paint(<GameRoot data={data} game={game} CD={CD} fadeIn={fadeIn} />);
  };
  draw(cached || undefined);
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
    draw(next);
  } catch (e) {
    if (signal.aborted) {
      return;
    }
    console.warn("[cd] land", e);
    if (cached) {
      return;
    }
    // a game before its first export (version.empty): its landing anyway, the Live card waiting
    if (GAMES[game].empty) {
      draw({ v: 1, at: 0, p: [], f: [] });
      return;
    }
    // nothing to show: drop the empty block and bring the plain listing back
    dropLanding(box);
  }
}

/** GameRoot's props */
interface GameRootProps {
  /** the game's export folders; none yet: bars */
  data?: Game;
  game: string;
  CD: CDGlobal;
  /** what arrives fades in over the bars */
  fadeIn: boolean;
}

/** another game's landing: its folders as tiles, the sidebar, and the popular folders under a
 *  short left column */
function GameRoot({ data, game, CD, fadeIn }: GameRootProps) {
  // a short left column: the popular folders go under it (isFew). Before a fetch, as the skeleton
  // draws it, so the arrival moves nothing
  const layout = data && shape(data);
  const few = isFew(layout ? [layout.tiles.length, layout.folded.size] : shapeGuess(CD, game));
  return (
    <div
      class={`homegrid homegrid--root${few ? " homegrid--few" : ""}${fadeIn ? " is-fading-in" : ""}`}
    >
      <GameVersions data={data} game={game} CD={CD} />
      <GameSidebar data={data} game={game} CD={CD} few={few} />
      {few && (
        <PopularSection data={data} game={game} CD={CD} class="homegrid__below homegrid__section" />
      )}
    </div>
  );
}

/** home and the main game's root: the landing (or home) from the cached digest (placeholders when
 *  none), then a fresh digest when it is old, and the game tiles' versions from it */
async function showMainLanding({ CD, signal }: LandExt, box: HTMLElement, paint: Paint) {
  const onHome = CD.pageType === "home";
  // a digest cached on a main game page has no home data: home fetches its own
  const cached = readDigest(CD);
  const usable = cached && (!onHome || cached.home);
  // without a usable cached digest: placeholders shaped like what comes right away (home: the feed
  // and the next-patch card; League's pages: their blocks with bars), then what
  // arrives fades in over them
  const fadeIn = !usable;
  const draw = (digest: Digest, wait = false) => {
    paint(<Landing digest={digest} CD={CD} wait={wait} fadeIn={fadeIn} />);
    fillTileVersions(CD, digest, signal);
  };
  if (usable) {
    draw(cached);
  } else {
    paint(onHome ? <Home CD={CD} /> : <Landing CD={CD} fadeIn />);
  }
  if (usable && Date.now() - cached.fetchedAt < MAX_AGE_MS) {
    return;
  }

  try {
    const next = await fetchDigest(onHome, (partial) => {
      if (!usable && partial.patches.length) {
        draw(partial, true);
      }
    });
    if (signal.aborted) {
      return;
    }
    if (!next.patches.length) {
      throw new Error("no patch folders");
    }
    saveDigest(CD, next);
    draw(next);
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
      draw(cached);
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
