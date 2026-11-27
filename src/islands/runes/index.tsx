// Runes view (?view=runes): the mock's rune tree from perkstyles.json + perks.json. Read from the
// folder itself when it is a .../global/<locale>/v1/ folder, otherwise from default/v1/; default/
// stands for the UI language's Riot locale when it has one (getLoc). The selected path and rune
// live in the hash (#8100/8112) so a link opens on the same rune.
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { t } from "../../core/i18n";
import type { IslandCtx } from "../../core/islands";
import {
  Fail,
  Frame,
  GD,
  getLoc,
  Ic,
  langOf,
  lgd,
  root,
  txt,
  Wait,
  words,
} from "../champion/kit";
import "./runes.css";

interface Perk {
  id: number;
  name: string;
  iconPath: string;
  shortDesc: string;
  longDesc: string;
}
interface Slot {
  type: string;
  slotLabel: string;
  perks: number[];
}
interface Style {
  id: number;
  name: string;
  tooltip: string;
  iconPath: string;
  slots: Slot[];
}

const ORDER = [8000, 8100, 8200, 8400, 8300];
const TINT: Record<number, string> = {
  8000: "#c8aa6e",
  8100: "#d44242",
  8200: "#9faafc",
  8400: "#a1d586",
  8300: "#49aab9",
};
const parse = () => location.hash.slice(1).split("/").map(Number);

function View({ patch, src }: { patch: string; src: string }) {
  const [data, setData] = useState<[Style[], Map<number, Perk>, string] | null>(
    null,
  );
  const [err, setErr] = useState<unknown>(null);
  const [[hs = 0, hp = 0], setSel] = useState(parse);
  useEffect(() => {
    Promise.all([
      getLoc<{ styles: Style[] }>(`${src}perkstyles.json`),
      getLoc<Perk[]>(`${src}perks.json`),
    ])
      .then(([[s, loc], [p]]) => {
        const st = s.styles
          .filter((x) => x.slots?.length)
          .sort(
            (a, b) =>
              (ORDER.indexOf(a.id) + 1 || 99) - (ORDER.indexOf(b.id) + 1 || 99),
          );
        setData([st, new Map(p.map((x) => [x.id, x])), loc]);
      })
      .catch(setErr);
    const f = () => setSel(parse());
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  const go = (s: number, p = 0) => {
    history.replaceState(null, "", `#${s}${p ? `/${p}` : ""}`);
    setSel([s, p]);
  };
  if (err) return <Fail e={err} />;
  if (!data) return <Wait />;
  const [styles, perks, loc] = data;
  // the files actually read (the UI language's folder for default/), and their language
  const at = src.replace("/global/default/", `/global/${loc}/`);
  const lang = langOf(loc);
  const st = styles.find((s) => s.id === hs) || styles[0];
  if (!st) return <Fail e={null} />;
  const rows = st.slots.filter((s) => s.type !== "kStatMod");
  const all = rows.flatMap((r) => r.perks);
  const sel = all.includes(hp) ? hp : all[0];
  const pk = perks.get(sel);
  const label = rows.find((r) => r.perks.includes(sel))?.slotLabel;
  const rb = (id: number, key?: boolean) => {
    const p = perks.get(id);
    return (
      p && (
        <button
          type="button"
          class={`rn${key ? " key" : ""}${id === sel ? " on" : ""}`}
          title={p.name}
          aria-label={p.name}
          aria-pressed={id === sel}
          onClick={() => go(st.id, id)}
        >
          <img src={lgd(patch, p.iconPath)} alt="" />
        </button>
      )
    );
  };
  return (
    <div class="rv" lang={lang} style={{ "--sc": TINT[st.id] || "var(--g)" }}>
      <div class="rw">
        <div class="rst" role="tablist">
          {styles.map((s) => (
            <button
              type="button"
              role="tab"
              aria-selected={s === st}
              class={s === st ? "on" : ""}
              style={{ "--sc": TINT[s.id] || "var(--g)" }}
              title={s.name}
              onClick={() => go(s.id)}
            >
              <img src={lgd(patch, s.iconPath)} alt="" />
              <span>{s.name}</span>
            </button>
          ))}
        </div>
        <p class="rtip">{txt(st.tooltip).trim()}</p>
        {rows.map((r, i) => (
          <div class={`rrow${i ? "" : " keys"}`}>
            {r.perks.map((id) => rb(id, !i))}
          </div>
        ))}
      </div>
      {pk && (
        <div class="rsel">
          <div class="rh">
            <img src={lgd(patch, pk.iconPath)} alt="" />
            <div>
              <b>{pk.name}</b>
              {label && <span>{label}</span>}
            </div>
          </div>
          <p class="rsd">{txt(pk.shortDesc)}</p>
          <p class="rld">{txt(pk.longDesc)}</p>
          <div class="lk">
            <a class="chip" href={`${at}perks.json`}>
              <Ic i="json" />
              perks.json
            </a>
            <a class="chip" href={`${at}perkstyles.json`}>
              <Ic i="json" />
              perkstyles.json
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

export default async function mount({ route }: IslandCtx) {
  const el = root("runes");
  await words();
  const here = /^plugins\/rcp-be-lol-game-data\/global\/[^/]+\/v1\/$/.test(
    route.prefix,
  );
  const src = here ? location.pathname : `${GD(route.patch)}v1/`;
  render(
    <Frame name="runes" title={t("runes.title")} sub={t("runes.sub")}>
      <View patch={route.patch} src={src} />
    </Frame>,
    el,
  );
}
