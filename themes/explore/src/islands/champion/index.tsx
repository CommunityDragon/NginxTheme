// Champion view on .../global/<locale>/v1/champions/: a picker from ../champion-summary.json and,
// for the champion in the hash (#103, #103/103009 for a skin), the mock's champion card from
// <id>.json: skins strip (sets the hero art), abilities, playstyle, voice lines and file links.
import { render } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { t, tn } from "../../core/i18n";
import type { IslandCtx } from "../../core/islands";
import { scroller, sy } from "../../core/scroll";
import {
  Fail,
  Frame,
  GD,
  getLoc,
  heroArt,
  heroName,
  Ic,
  langOf,
  lgd,
  P,
  root,
  txt,
  Wait,
  words,
} from "./kit";
import "./champion.css";

interface Sum {
  id: number;
  name: string;
  alias: string;
  description: string;
  squarePortraitPath: string;
  roles: string[];
}
interface Skin {
  id: number;
  name: string;
  isBase: boolean;
  rarity: string;
  splashPath: string;
  tilePath: string;
}
interface Ab {
  name: string;
  abilityIconPath: string;
  description: string;
  spellKey?: string;
}
interface Champ extends Sum {
  title: string;
  tacticalInfo?: { difficulty: number };
  playstyleInfo?: Record<string, number>;
  chooseVoPath?: string;
  banVoPath?: string;
  stingerSfxPath?: string;
  skins: Skin[];
  passive: Ab;
  spells: Ab[];
}

const dir = location.pathname;
const parse = () => {
  const [c = "", s = ""] = location.hash.slice(1).split("/");
  return { c: +c || 0, s: +s || 0 };
};
const cap = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);
// roles are ids ("mage") in every locale: the names come from the UI strings, joined per language
const roles = (r: string[]) =>
  new Intl.ListFormat(window.CD.lang, { type: "conjunction" }).format(
    r.map((x) => t(`champion.role.${x}`).replace(/^champion\.role\./, x)),
  );

// one Audio for every play button
/** a tile's name, set to fit its 60-68px tile: as small as 10px so a long word holds one line
 *  (--w: the longest word's width in letters, a CJK one about two), and long words take a hyphen
 *  between two consonants (Fiddles-ticks, Heimer-dinger) where the browser has no hyphenation for
 *  the language, instead of breaking at any letter with none */
const V = /[aeiouyàáâãäåæèéêëìíîïòóôõöøùúûüýÿœаеёиоуыэюяіїєαεηιουωάέήίόύώ]/i;
const C = /\p{L}/u;
const shy = (n: string) =>
  n
    .split(" ")
    .map((w) =>
      w.length < 8
        ? w
        : [...w]
            .map((c, i, a) =>
              i >= 3 &&
              i <= a.length - 3 &&
              C.test(c) &&
              C.test(a[i - 1]) &&
              !V.test(c) &&
              !V.test(a[i - 1])
                ? `\u00ad${c}`
                : c,
            )
            .join(""),
    )
    .join(" ");
const wide = (n: string) =>
  Math.max(
    ...n
      .split(" ")
      .map((w) =>
        [...w].reduce(
          (k, c) =>
            k +
            (/[\u1100-\u11ff\u2e80-\ua4cf\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/.test(
              c,
            )
              ? 1.7
              : 1),
          0,
        ),
      ),
  );
const AU = new Audio();
AU.preload = "none";

function Play({ u, label, file }: { u: string; label: string; file: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const f = () => setOn(AU.src.endsWith(u) && !AU.paused);
    const ev = ["play", "pause", "ended", "emptied"];
    for (const e of ev) AU.addEventListener(e, f);
    return () => {
      for (const e of ev) AU.removeEventListener(e, f);
    };
  }, [u]);
  const go = () => {
    if (on) return AU.pause();
    if (!AU.src.endsWith(u)) AU.src = u;
    AU.play().catch(() => {});
  };
  return (
    <div class="prow">
      <button
        type="button"
        class="aplay"
        aria-label={`${t("champion.play")}: ${label}`}
        aria-pressed={on}
        onClick={go}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d={on ? "M4 3h3v10H4zM9 3h3v10H9z" : "M5 3l8 5-8 5z"} />
        </svg>
      </button>
      <div class="tx">
        <b>{label}</b>
        <span class="num">{file}</span>
      </div>
    </div>
  );
}

const Seg = ({ v }: { v: number }) => (
  <span class="seg3">
    {[1, 2, 3].map((i) => (
      <i class={i <= v ? "on" : ""} />
    ))}
  </span>
);

function Card({
  patch,
  c,
  skin,
  lang,
}: {
  patch: string;
  c: Champ;
  skin: number;
  // the data's language when it is not the page's (no Riot locale for the UI language)
  lang?: string;
}) {
  const [tab, setTab] = useState("abil");
  const abs: [string, Ab][] = [
    ["P", c.passive],
    ...c.spells.map((s, i): [string, Ab] => [
      (s.spellKey || "qwer"[i] || "").toUpperCase(),
      s,
    ]),
  ];
  const [ab, setAb] = useState(1);
  // "{title}. {roles}." with the title (game data) in its own span for its lang
  const [s0, s1] = t("champion.summary", {
    title: "\u0001",
    roles: cap(roles(c.roles || [])),
  }).split("\u0001");
  const a = abs[ab] || abs[0];
  const si = Math.max(
    0,
    c.skins.findIndex((s) => s.id === skin),
  );
  const sk = c.skins[si];
  const strip = useRef<HTMLDivElement>(null);
  // the picked skin scrolls into the strip sideways only: scrollIntoView also moved the page to it
  useEffect(() => {
    const s = strip.current;
    const o = s?.querySelector(".on")?.getBoundingClientRect();
    const b = s?.getBoundingClientRect();
    if (s && o && b && (o.left < b.left || o.right > b.right))
      s.scrollLeft += o.left - b.left - (b.width - o.width) / 2;
  }, [si]);
  const rar = sk?.rarity?.replace(/^k/, "").toLowerCase();
  const gem =
    rar && rar !== "norarity"
      ? `${GD(patch)}v1/rarity-gem-icons/${rar}.png`
      : "";
  const ps = c.playstyleInfo || {};
  const alias = c.alias.toLowerCase();
  const body =
    tab === "stats" ? (
      <>
        <div class="pmeters">
          {(
            [
              ["damage", "dmg"],
              ["durability", "tough"],
              ["crowdControl", "cc"],
              ["mobility", "mob"],
              ["utility", "util"],
            ] as const
          ).map(([k, l]) => (
            <div>
              <Seg v={ps[k] || 0} />
              {t(`champion.${l}`)}
            </div>
          ))}
        </div>
        {c.tacticalInfo && (
          <div class="pmeters">
            <div>
              <Seg v={c.tacticalInfo.difficulty} />
              {t("champion.diff")}
            </div>
          </div>
        )}
      </>
    ) : tab === "voice" ? (
      <div class="vo">
        {(
          [
            [c.chooseVoPath, "vPick"],
            [c.banVoPath, "vBan"],
            [c.stingerSfxPath, "vSfx"],
          ] as const
        )
          .filter(([u]) => u)
          .map(([u, l]) => (
            <Play
              u={lgd(patch, u)}
              label={t(`champion.${l}`)}
              file={(u || "").split("/").slice(-2).join("/")}
            />
          ))}
      </div>
    ) : (
      <>
        <div class="abil" role="tablist">
          {abs.map(([k, x], i) => (
            <button
              type="button"
              role="tab"
              class={i === ab ? "on" : ""}
              aria-selected={i === ab}
              aria-label={x.name}
              title={x.name}
              onClick={() => setAb(i)}
            >
              <img src={lgd(patch, x.abilityIconPath)} alt="" />
              <kbd>{k}</kbd>
            </button>
          ))}
        </div>
        <div class="abd" lang={lang}>
          <b>{a[1].name}</b>
          <p>{txt(a[1].description)}</p>
        </div>
      </>
    );
  return (
    <div class="champ">
      <div class="top">
        <img src={lgd(patch, c.squarePortraitPath)} alt="" />
        <div>
          <div class="nm" lang={lang}>
            {c.name}
          </div>
          <div class="tt">
            {c.roles?.length ? (
              <>
                {s0}
                <span lang={lang}>{cap(c.title)}</span>
                {s1}
              </>
            ) : (
              <span lang={lang}>{cap(c.title)}</span>
            )}
          </div>
        </div>
      </div>
      <div class="skh">
        <span class="sk-n" lang={lang}>
          {sk?.name}
        </span>
        {gem && (
          <img
            src={gem}
            alt=""
            onError={(e) => {
              (e.currentTarget as HTMLElement).hidden = true;
            }}
          />
        )}
        <span class="sk-c num">
          {t("champion.skins", { n: si + 1, total: c.skins.length })}
        </span>
      </div>
      <div class="skstrip" role="listbox" ref={strip}>
        {c.skins.map((s) => (
          <button
            type="button"
            role="option"
            aria-selected={s === sk}
            class={s === sk ? "on" : ""}
            title={s.name}
            aria-label={s.name}
            onClick={() => {
              history.replaceState(null, "", `#${c.id}/${s.id}`);
              dispatchEvent(new HashChangeEvent("hashchange"));
            }}
          >
            <img loading="lazy" src={lgd(patch, s.tilePath)} alt="" />
          </button>
        ))}
      </div>
      <div class="tabs ctabs" role="tablist">
        {(["abil", "stats", "voice"] as const).map((k) => (
          <button
            type="button"
            role="tab"
            aria-selected={tab === k}
            class={tab === k ? "on" : ""}
            onClick={() => setTab(k)}
          >
            {t(`champion.${k}`)}
          </button>
        ))}
      </div>
      {body}
      <div class="lk">
        <a class="chip" href={`${GD(patch)}assets/characters/${alias}/skins/`}>
          <Ic i="folder" />
          {t("champion.skinsDir")}
        </a>
        <a class="chip" href={`${dir}${c.id}.json`}>
          <Ic i="json" />
          {c.id}.json
        </a>
        <a
          class="chip"
          href={`/${P(patch)}/game/data/characters/${alias}/?bin=${alias}.bin`}
        >
          <Ic i="bin" />
          {alias}.bin
        </a>
      </div>
    </div>
  );
}

function View({ patch }: { patch: string }) {
  const [list, setList] = useState<Sum[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [h, setH] = useState(parse);
  const [champ, setChamp] = useState<Champ | null>(null);
  // Riot locale the data came from (the UI language's, else default/ = English)
  const [loc, setLoc] = useState("");
  const lang = loc ? langOf(loc) : undefined;
  const [cerr, setCerr] = useState<unknown>(null);
  const [q, setQ] = useState("");
  const side = useRef<HTMLDivElement>(null);
  const tap = useRef(false);
  // a deep link holds the grid until its card is in, so the card does not push the grid down as it lands (CLS)
  const boot = useRef(!!h.c);
  if (champ || cerr || !h.c) boot.current = false;
  const held = boot.current;

  useEffect(() => {
    getLoc<Sum[]>(`${dir}../champion-summary.json`)
      .then(([l, at]) => {
        setLoc(at);
        setList(
          l
            .filter((x) => x.id > 0 && !x.alias.includes("_"))
            .sort((a, b) =>
              a.name.localeCompare(b.name, langOf(at) || window.CD.lang),
            ),
        );
      })
      .catch(setErr);
    const f = () => setH(parse());
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);

  useEffect(() => {
    setCerr(null);
    if (!h.c) {
      setChamp(null);
      return;
    }
    if (champ?.id === h.c) return;
    let live = true;
    getLoc<Champ>(`${dir}${h.c}.json`)
      .then(([c]) => live && setChamp(c))
      .catch((e) => {
        if (!live) return;
        setChamp(null);
        setCerr(e);
      });
    return () => {
      live = false;
    };
  }, [h.c]);

  // hero: splash of the selected skin, champion name and title
  useEffect(() => {
    if (!champ) return heroArt(null);
    const s = champ.skins.find((x) => x.id === h.s) || champ.skins[0];
    heroArt({
      src: lgd(patch, s?.splashPath),
      h: champ.name,
      p: champ.title,
      lang,
    });
    // lang: the champion can load before the summary that tells which locale the data is in
  }, [champ, h.s, lang]);

  // phones: the picker is part of the page, so a pick far down glides up to the card's place at
  // once, while the champion loads. A name opens the hero (main.css: 150px under the site's
  // headline, 300px under a name), which moves everything below it. Out of sight above, the hero
  // takes the picked name at the tap, in one step, and the scroll takes that growth up in the same
  // frame, so the glide is aimed once and nothing has to move it later: Safari drops a programmatic
  // scroll made while one glides (and applies an instant scrollBy twice, hence scrollTo throughout).
  // Scroll anchoring stays off until the glide is over, else
  // Chromium follows the card's growth with the grid in view and carries the glide past the card.
  // A hero in view slides open with the champion instead, and a second look puts the card right.
  const bring = () => {
    const r = side.current?.getBoundingClientRect();
    if (!r || (r.top >= 56 && r.top <= innerHeight / 2)) return;
    scroller().scrollTo({
      top: sy() + r.top - 72,
      behavior: matchMedia("(prefers-reduced-motion:reduce)").matches
        ? "instant"
        : "smooth",
    });
  };
  const pick = (c: Sum) => {
    tap.current = true;
    const s = side.current;
    const hero = document.getElementById("hero");
    const y = s?.getBoundingClientRect().top ?? 0;
    if (innerWidth > 860 || !s || !hero || (y >= 56 && y <= innerHeight / 2))
      return;
    const sc = scroller();
    const se = sc instanceof HTMLElement ? sc : document.documentElement;
    se.style.overflowAnchor = "none";
    if (hero.getBoundingClientRect().bottom <= 0) {
      tap.current = false;
      hero.style.transition = "none";
      heroName(c.name, lang);
      const moved = s.getBoundingClientRect().top - y;
      if (moved) sc.scrollTo({ top: sy() + moved, behavior: "instant" });
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          hero.style.transition = "";
        }),
      );
    }
    const goal = sy() + s.getBoundingClientRect().top - 72;
    // from far down the picker most of the way is skipped and the last screen glides: a glide
    // over thousands of px shows bare page on a phone wherever it has not painted yet
    if (sy() - goal > 2 * innerHeight)
      sc.scrollTo({ top: goal + innerHeight, behavior: "instant" });
    bring();
    const over = (e?: Event) => {
      if (e && Math.abs(sy() - goal) > 2) return;
      sc.removeEventListener("scrollend", over);
      se.style.overflowAnchor = "";
    };
    sc.addEventListener("scrollend", over);
    setTimeout(over, 3000);
  };
  useEffect(() => {
    if (!tap.current || !champ || innerWidth > 860) return;
    tap.current = false;
    const hero = document.getElementById("hero");
    const frame = () => new Promise((f) => requestAnimationFrame(f));
    Promise.all((hero?.getAnimations?.() || []).map((x) => x.finished))
      .catch(() => {})
      .then(frame)
      .then(frame)
      .then(bring);
  }, [champ?.id]);

  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return !list || !n
      ? list
      : list.filter(
          (c) =>
            c.name.toLowerCase().includes(n) ||
            c.alias.toLowerCase().includes(n),
        );
  }, [list, q]);

  // portraits load well ahead of the scroll and fade in over their placeholder once decoded: native
  // lazy loading starts late on iPhone (and only once content-visibility lays a tile out), so a
  // fast fling met empty tiles. The tiles are watched, not the images: a skipped tile's image has
  // no layout to intersect. Root: the picker where it scrolls itself (desktop), else the page's
  // scroller (#sc on iPhone Safari 26, whose clip would cut the margin short), else the viewport.
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const g = grid.current;
    if (!g) return;
    const sc = scroller();
    const load = (a: Element) => {
      const im = a.querySelector("img");
      const u = (a as HTMLElement).dataset.src;
      if (!im || !u || im.src) return;
      im.src = u;
      im.decode().then(
        () => im.classList.add("ok"),
        () => {},
      );
    };
    const root =
      getComputedStyle(g).overflowY !== "visible"
        ? g
        : sc instanceof HTMLElement
          ? sc
          : null;
    const io = new IntersectionObserver(
      (es) => {
        for (const e of es)
          if (e.isIntersecting) {
            io.unobserve(e.target);
            load(e.target);
          }
      },
      { root, rootMargin: "1500px 0px" },
    );
    for (const a of g.querySelectorAll<HTMLElement>("a[data-src]"))
      if (!a.querySelector("img[src]")) io.observe(a);
    // a fling outruns that margin where the network is slow (an iPhone on the move): the first
    // scroll with the picker on screen asks for the rest at once
    const on = root || window;
    const all = () => {
      const r = g.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      on.removeEventListener("scroll", all);
      io.disconnect();
      for (const a of g.querySelectorAll("a[data-src]")) load(a);
    };
    on.addEventListener("scroll", all, { passive: true });
    return () => {
      io.disconnect();
      on.removeEventListener("scroll", all);
    };
    // held: the grid mounts only once a deep link's card is in
  }, [shown, held]);

  return (
    <Frame
      name="champion"
      title={t("champion.title")}
      sub={list && tn("champion.sub", list.length)}
      tools={
        list && (
          <label class="vfind">
            <Ic i="search" />
            <input
              type="search"
              value={q}
              placeholder={t("champion.filter")}
              aria-label={t("champion.filter")}
              onInput={(e) => setQ((e.currentTarget as HTMLInputElement).value)}
            />
          </label>
        )
      }
    >
      {err ? (
        <Fail e={err} />
      ) : !list || held ? (
        <Wait />
      ) : (
        <div class={`cv${h.c ? " sel" : ""}`}>
          <div class="cside" ref={side}>
            {cerr ? (
              <Fail e={cerr} />
            ) : champ && champ.id === h.c ? (
              <Card patch={patch} c={champ} skin={h.s} lang={lang} />
            ) : h.c ? (
              <Wait />
            ) : (
              <p class="hint cpick">{t("champion.pick")}</p>
            )}
          </div>
          <div class="cgrid" lang={lang} ref={grid}>
            {shown?.length ? (
              shown.map((c) => (
                // keyed: a tile keeps its portrait (set by the loader above, not rendered) through filtering
                <a
                  key={c.id}
                  href={`#${c.id}`}
                  class={c.id === h.c ? "on" : ""}
                  aria-current={c.id === h.c ? "true" : undefined}
                  title={c.name}
                  data-src={lgd(patch, c.squarePortraitPath)}
                  onClick={() => pick(c)}
                >
                  <img alt="" decoding="async" />
                  <span style={`--w:${wide(c.name)}`}>{shy(c.name)}</span>
                </a>
              ))
            ) : (
              <p class="hint">{t("champion.none")}</p>
            )}
          </div>
        </div>
      )}
    </Frame>
  );
}

export default async function mount({ route }: IslandCtx) {
  const el = root("champion");
  await words();
  render(<View patch={route.patch} />, el);
}
