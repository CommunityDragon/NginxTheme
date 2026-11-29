// A root's "yours": the visitor's own pins (the details panel's Pin, cd.pins) and recently opened
// folders (cd.recent)
import { useEffect, useState } from "preact/hooks";
import { t } from "../../../core/i18n";
import { icon } from "../../../lib/rows";
import { open } from "../ui";
import { d } from "../util";

const list = (CD: CDGlobal, k: string): string[] => {
  try {
    const l = JSON.parse(CD.get(k) || "[]");
    return Array.isArray(l) ? l : [];
  } catch {
    return [];
  }
};
const dec = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};
/** one of the visitor's own files: icon tile, name over its folder, and the patch it is in (the game's name too when it is not this page's game) */
function Own({ p, g }: { p: string; g: string }) {
  const dir = p.endsWith("/");
  const seg = dec(p)
    .replace(/^\/|\/$/g, "")
    .split("/");
  const [gm, ch] = seg;
  const n = seg.length > 1 ? seg[seg.length - 1] : seg[0] || "/";
  const at = seg.slice(2, -1).join("/");
  const k = dir ? "folder" : icon(n);
  const m = `var(--i-${k}) center/contain no-repeat`;
  const v = seg.length > 2 ? (gm === g ? ch : `${gm} ${ch}`) : "";
  return (
    <a class="own" href={open(p)} title={dec(p)}>
      <span class={dir ? "ot fo" : "ot"} aria-hidden="true">
        <span class="mk" style={`-webkit-mask:${m};mask:${m}`} />
      </span>
      <span class="oc">
        <span class="onm">{n}</span>
        <span class="op">{at || (seg.length > 1 ? gm : "")}</span>
      </span>
      {v && <span class={ch === "latest" ? "ov lt" : "ov"}>{v}</span>}
    </a>
  );
}
/** a row of tabs that reads as the section's heading; each tab can carry a count */
function Tabs({
  tabs,
  on,
  set,
  label,
}: {
  tabs: [string, number?][];
  on: number;
  set: (i: number) => void;
  label: string;
}) {
  return (
    <div class="tabs" role="tablist" aria-label={label}>
      {tabs.map(([name, n], i) => (
        <button
          type="button"
          role="tab"
          aria-selected={i === on}
          class={i === on ? "on" : ""}
          onClick={() => set(i)}
          key={name}
        >
          {name}
          {n ? <span class="ct num">{n}</span> : null}
        </button>
      ))}
    </div>
  );
}
export function Mine({ CD }: { CD: CDGlobal }) {
  const [, bump] = useState(0);
  const [tab, setTab] = useState(-1);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    const s = (e: StorageEvent) =>
      (e.key === "cd.pins" || e.key === "cd.recent") && f();
    d.addEventListener("cd:pins", f);
    addEventListener("storage", s);
    return () => {
      d.removeEventListener("cd:pins", f);
      removeEventListener("storage", s);
    };
  }, []);
  const pins = list(CD, "cd.pins");
  // this game's folders first, then the rest, newest first within each
  const top = (p: string) => p.split("/")[1] === CD.g;
  const rest = list(CD, "cd.recent").filter((p) => p !== location.pathname);
  const rec = [...rest.filter(top), ...rest.filter((p) => !top(p))].slice(0, 5);
  // until the visitor picks a tab: pins when there are any, otherwise what they opened
  const on = tab < 0 ? (pins.length || !rec.length ? 0 : 1) : tab;
  const l = on ? rec : pins;
  return (
    <section class="s2 mine">
      <h2>{t("land.yours")}</h2>
      <Tabs
        label={t("land.yours")}
        tabs={[
          [t("pins.title"), pins.length],
          [t("land.opened"), rec.length],
        ]}
        on={on}
        set={setTab}
      />
      {l.length ? (
        <div class="owns" role="tabpanel">
          {l.map((p) => (
            <Own p={p} g={CD.g} key={p} />
          ))}
        </div>
      ) : (
        <p class="none" role="tabpanel">
          {t(on ? "land.recentNone" : "land.pinsNone")}
        </p>
      )}
    </section>
  );
}
