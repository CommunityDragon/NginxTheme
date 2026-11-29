// Home (/) under the game tiles: every game's recent updates on a timeline (the newest one as a
// spotlight on its game's art, ./feed.tsx) and, beside it, when each game should patch next
// (./model.ts)
import "./home.css";
import GAMES, { MAIN, OTHER } from "virtual:cd-games-land";
import { t, tn } from "../../../core/i18n";
import { type Digest, patchOf } from "../digest";
import { cmp } from "../util";
import { Feed } from "./feed";
import { KEEP, type M, model } from "./model";
import { Row } from "./row";
import { FeedSk, NextSk } from "./sk";

// the sticky column takes the card's height (--ch, home.css: before any scroll, a card taller than
// the window sticks by its bottom). Scrolling then moves its top with the page, held between
// 76px (below the nav) and its bottom 16px above the window's, so scrolling down shows the bottom
// and scrolling up the top: the card never stays stuck with its top under the nav
let card: HTMLElement | undefined;
let cardH = 0;
let lastY = 0;
let cardTop = Number.NaN;
const move = () => {
  const s = card?.parentElement;
  if (!s) return;
  if (Number.isNaN(cardTop))
    cardTop = Number.parseFloat(getComputedStyle(s).top) || 76;
  const n = Math.min(
    76,
    Math.max(innerHeight - cardH - 16, cardTop + lastY - scrollY),
  );
  lastY = scrollY;
  if (n === cardTop) return;
  cardTop = n;
  s.style.top = `${n}px`;
};
const stick = (e: HTMLElement | null) => {
  const c = e?.parentElement;
  if (!e || !c || e === card) return;
  if (!card) {
    lastY = scrollY;
    addEventListener("scroll", move, { passive: true });
    addEventListener("resize", move);
  }
  card = e;
  cardTop = Number.NaN;
  new ResizeObserver(() => {
    if (e !== card) return;
    cardH = e.offsetHeight;
    c.style.setProperty("--ch", `${cardH}px`);
    move();
  }).observe(e);
};

/** a game's patches whose dates are when they shipped (version.dated) */
const dated = <T extends [string, ...unknown[]]>(k: string, ps: T[]) => {
  const d = GAMES[k].d;
  return d ? ps.filter(([v]) => cmp(v, d) >= 0) : ps;
};

function Next({ g, l, wait }: { g?: Digest; l: string; wait?: boolean }) {
  const hm = g?.hm;
  // home's data comes after the patch lists (fetchDigest's early draw): placeholders until then
  if (!g || !hm) return !g || wait ? <NextSk l={l} /> : <div class="np" />;
  const ms = [
    model(MAIN, dated(MAIN, g.p), g.pv && patchOf(MAIN, g.pv)),
    ...OTHER.map((k) => {
      const y = g.y?.[k];
      return model(
        k,
        dated(k, y?.h || []),
        y?.pb && patchOf(k, y.pb[0]),
        !!y?.u.length,
      );
    }),
  ];
  const rank = (m: M) => m.next || (m.n ? 9e15 : 9e16);
  return (
    <div class="np" ref={stick}>
      {ms
        .sort((a, b) => rank(a) - rank(b))
        .map((m) => (
          <Row m={m} l={l} key={m.k} />
        ))}
      <p class="how">{tn("land.npHow", KEEP)}</p>
    </div>
  );
}

/** g missing: all placeholders; wait: g has no home data yet (still loading); fin: placeholders
 *  were on screen, so what replaces them fades in */
export function Home({
  g,
  CD,
  wait,
  fin,
}: {
  g?: Digest;
  CD: CDGlobal;
  wait?: boolean;
  fin?: boolean;
}) {
  const l = CD.lang;
  return (
    <section class={fin ? "ru fin" : "ru"} aria-busy={!g || !!wait}>
      <div>
        <div class="hd">
          <h2>{t("land.recent")}</h2>
          <p class="lead">{t("land.recentLead")}</p>
        </div>
        {g ? <Feed g={g} l={l} wait={wait} /> : <FeedSk />}
      </div>
      <aside>
        <div class="hd">
          <h2>{t("land.next")}</h2>
          <p class="lead">{t("land.nextLead")}</p>
        </div>
        <div>
          <Next g={g} l={l} wait={wait} />
        </div>
      </aside>
    </section>
  );
}
