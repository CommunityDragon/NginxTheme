// Landing blocks under the hero, drawn from the digest in state/digest.ts:
//   home (/)          every game's recent updates and next patch estimates (components/home)
//   the main game's   this season's patches as tiles and earlier seasons folded; beside them the
//   root (/lol/)      channel cards, your pins and recent folders, an index of popular files
//   another game's    the export folders as tiles; beside them the live card, your pins and
//   root (/tft/, ...) recent folders, an index of popular files for that game
// (components/landing, components/game-versions). What differs between games comes from their
// manifests (virtual:cd-games-land, tooling/extensions/games.ts)
import "./land.css";
import "./home.css";
import GAMES, { MAIN, OTHER } from "virtual:cd-games-land";
import { render } from "preact";
import type { Ctx } from "../../core/ext/api";
import { GameSidebar } from "./components/game-sidebar";
import { GameVersions } from "./components/game-versions";
import { Home } from "./components/home";
import { Landing } from "./components/landing";
import { PopularSection } from "./components/popular-section";
import { type Digest, fetchDigest, KEY, read, TTL } from "./state/digest";
import { fetchGame, type Game, gkey, readGame } from "./state/game";
import { d } from "./state/util";
import { isFew, shape, shapeGuess } from "./state/version-shape";

// the game tiles above: their versions while cd.ver has none yet
function fill(g: Digest) {
  const v: Record<string, string | undefined> = {
    [`${MAIN}/latest`]: g.lv || g.p[0]?.[0],
    [`${MAIN}/pbe`]: g.pv,
  };
  for (const k of OTHER) v[`${k}/latest`] = g.x[k]?.[0];
  for (const [k, x] of Object.entries(v))
    for (const e of d.querySelectorAll<HTMLElement>(`[data-ver="${k}"]`))
      if (x && !e.textContent) e.textContent = x;
}

export default async function mount({ CD }: Ctx) {
  const box = d.getElementById("land");
  if (!box) return;
  // the root of a game other than the main one
  const gm = CD.otherGameRoot;
  if (gm) {
    // nothing cached: the landing with bars at once (A2-n7), what arrives fading in over them
    // (.is-fading-in)
    let fin = false;
    // a short left column: the popular folders go under it (isFew). Before a fetch, as the skeleton
    // draws it, so the arrival moves nothing
    const draw = (x?: Game) => {
      const s = x && shape(x);
      const few = isFew(s ? [s.tiles.length, s.by.size] : shapeGuess(CD, gm));
      render(
        <div class={`homegrid root${few ? " few" : ""}${fin ? " is-fading-in" : ""}`}>
          <GameVersions data={x} game={gm} CD={CD} />
          <GameSidebar data={x} game={gm} CD={CD} few={few} />
          {few && (
            <PopularSection data={x} game={gm} CD={CD} class="homegrid__below homegrid__section" />
          )}
        </div>,
        box,
      );
    };
    const x = readGame(CD, gm);
    fin = !x;
    draw(x || undefined);
    if (x && Date.now() - x.at < TTL) return;
    try {
      const next = await fetchGame(gm);
      if (!next.p.length) throw new Error("no export folders");
      CD.setStored(gkey(gm), JSON.stringify(next));
      draw(next);
    } catch (e) {
      console.warn("[cd] land", e);
      if (x) return;
      // a game before its first export (version.empty): its landing anyway, the Live card waiting
      if (GAMES[gm].empty) return draw({ v: 1, at: 0, p: [], f: [] });
      // nothing to show: drop the empty block and bring the plain listing back
      box.remove();
      d.documentElement.classList.remove("lroot");
    }
    return;
  }
  const onHome = CD.pageType === "home";
  // without a usable cached digest: placeholders shaped like what comes right away (home: the feed
  // and the next-patch card, exd-06; League's pages: their blocks with bars, A2-n7), then what
  // arrives fades in over them
  let fin = false;
  const draw = (g: Digest, wait = false) => {
    render(<Landing digest={g} CD={CD} wait={wait} fadeIn={fin} />, box);
    fill(g);
  };
  // a digest cached on a main game page has no home data: home fetches its own
  const g = read(CD);
  const ok = g && (!onHome || g.hm);
  if (ok) draw(g);
  else {
    fin = true;
    render(onHome ? <Home CD={CD} /> : <Landing CD={CD} fadeIn />, box);
  }
  if (ok && Date.now() - g.at < TTL) return;
  try {
    const next = await fetchDigest(onHome, (b) => {
      if (!ok && b.p.length) draw(b, true);
    });
    if (!next.p.length) throw new Error("no patch folders");
    CD.setStored(KEY, JSON.stringify(next));
    draw(next);
  } catch (e) {
    console.warn("[cd] land", e);
    // a League page's digest still fills home's feed; with nothing cached and nothing fetched, drop
    // the block (and its placeholders) and bring the plain listing back
    if (g) {
      if (!ok) draw(g);
    } else {
      box.remove();
      d.documentElement.classList.remove("lroot");
    }
  }
}
