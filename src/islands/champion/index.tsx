// Champion view on .../global/<locale>/v1/champions/: a picker from ../champion-summary.json and,
// for the champion in the hash (#103, #103/103009 for a skin), the mock's champion card from
// <id>.json: skins strip (sets the hero art), abilities, playstyle, voice lines and file links.
import { render } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { t } from "../../core/i18n";
import type { IslandCtx } from "../../core/islands";
import {
  Fail,
  Frame,
  GD,
  getJSON,
  heroArt,
  Ic,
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
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const roles = (r: string[]) =>
  r
    .map((x) => t(`champion.role.${x}`).replace(/^champion\.role\./, x))
    .join(", ");

// one Audio for every play button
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

function Card({ patch, c, skin }: { patch: string; c: Champ; skin: number }) {
  const [tab, setTab] = useState("abil");
  const abs: [string, Ab][] = [
    ["P", c.passive],
    ...c.spells.map((s, i): [string, Ab] => [
      (s.spellKey || "qwer"[i] || "").toUpperCase(),
      s,
    ]),
  ];
  const [ab, setAb] = useState(1);
  const a = abs[ab] || abs[0];
  const si = Math.max(
    0,
    c.skins.findIndex((s) => s.id === skin),
  );
  const sk = c.skins[si];
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    strip.current
      ?.querySelector(".on")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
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
        <div class="abd">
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
          <div class="nm">{c.name}</div>
          <div class="tt">
            {cap(c.title)}
            {c.roles?.length ? `. ${cap(roles(c.roles))}.` : ""}
          </div>
        </div>
      </div>
      <div class="skh">
        <span class="sk-n">{sk?.name}</span>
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
  const [cerr, setCerr] = useState<unknown>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    getJSON<Sum[]>(`${dir}../champion-summary.json`)
      .then((l) =>
        setList(
          l
            .filter((x) => x.id > 0 && !x.alias.includes("_"))
            .sort((a, b) => a.name.localeCompare(b.name)),
        ),
      )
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
    getJSON<Champ>(`${dir}${h.c}.json`)
      .then((c) => live && setChamp(c))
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
    });
  }, [champ, h.s]);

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

  return (
    <Frame
      name="champion"
      title={t("champion.title")}
      sub={list && t("champion.sub", { n: list.length })}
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
      ) : !list ? (
        <Wait />
      ) : (
        <div class={`cv${h.c ? " sel" : ""}`}>
          <div class="cside">
            {cerr ? (
              <Fail e={cerr} />
            ) : champ && champ.id === h.c ? (
              <Card patch={patch} c={champ} skin={h.s} />
            ) : h.c ? (
              <Wait />
            ) : (
              <p class="hint cpick">{t("champion.pick")}</p>
            )}
          </div>
          <div class="cgrid">
            {shown?.length ? (
              shown.map((c) => (
                <a
                  href={`#${c.id}`}
                  class={c.id === h.c ? "on" : ""}
                  aria-current={c.id === h.c ? "true" : undefined}
                  title={c.name}
                >
                  <img
                    loading="lazy"
                    src={lgd(patch, c.squarePortraitPath)}
                    alt=""
                  />
                  <span>{c.name}</span>
                </a>
              ))
            ) : (
              <p class="hint">{t("list.empty")}</p>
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
