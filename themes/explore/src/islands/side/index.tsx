// Sidebar extras under the channel list: where you are (the patch, the last few ancestor folders,
// then the folders inside this one) and the folders you opened recently (cd.recent, written by core).
import { render } from "preact";
import { t, tn } from "../../core/i18n";
import type { IslandCtx } from "../../core/islands";
import { fit } from "../details/fit";

const Folder = () => (
  <svg class="i fo" aria-hidden="true">
    <use href="#i-folder" />
  </svg>
);

const KIDS = 7;
const ANC = 4;

// child folders straight from nginx's listing (a big listing is only scanned, never rendered here)
function kids(): [string, string][] {
  const out: [string, string][] = [];
  const rows = (
    document.querySelector("#list tbody") as HTMLTableSectionElement | null
  )?.rows;
  if (!rows) return out;
  for (const r of rows) {
    const a = r.cells[0]?.firstElementChild as HTMLAnchorElement | null;
    const h = a?.getAttribute("href") || "";
    // a sorted listing writes folders as "x/?C=M&O=A"
    const p = h.split("?")[0];
    if (!p.endsWith("/") || p === "../") continue;
    out.push([(a?.title || a?.textContent || h).replace(/\/$/, ""), h]);
  }
  return out;
}

function Side({ CD }: { CD: CDGlobal }) {
  const here = location.pathname;
  let href = "/";
  const all = CD.seg.map((s) => {
    href += `${encodeURIComponent(s)}/`;
    return [s, href] as const;
  });
  // the patch, then at most ANC ancestors (the first one prefixed "…/" when some are hidden)
  // under a game root (/val/latest/) the game and its channel both stay
  const keep = CD.r ? 1 : 0;
  const cut = Math.max(keep, all.length - 1 - ANC);
  const path = all.filter((_, i) => i <= keep || i > cut);
  const sub = kids();
  const indent = (depth: number) => ({
    paddingLeft: `${10 + Math.min(depth, 6) * 12}px`,
  });
  let rec: string[] = [];
  try {
    rec = (JSON.parse(CD.get("cd.recent") || "[]") as string[])
      .filter((p) => p !== here)
      .slice(0, 6);
  } catch {}
  // the last segment, or with i=2 the one above it
  const name = (p: string, i = 1) => {
    const a = p.replace(/\/$/, "").split("/");
    const s = a[a.length - i] || "";
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  };
  // two folders of one name are told apart by the nearest folder above that differs, dimmed:
  // /lor/latest/ and /2xko/latest/ read "lor/latest" and "2xko/latest"; when the parents match too,
  // the first folder up that differs leads: "pbe/…/global" beside "latest/…/global"
  const twin = (p: string) => {
    const o = rec.filter((q) => q !== p && name(q) === name(p));
    if (!o.length) return "";
    const n = p.replace(/\/$/, "").split("/").length;
    for (let k = 2; k < n; k++)
      if (o.every((q) => name(q, k) !== name(p, k)))
        return `${name(p, k)}/${k > 2 ? "…/" : ""}`;
    return `${name(p, 2)}/`;
  };
  return (
    <>
      {path.length > 0 && (
        <>
          <div class="sh">{t("side.location")}</div>
          {path.map(([s, u], i) => (
            <a
              class={`si${u === here ? " on cur" : ""}`}
              href={u}
              title={i ? decodeURIComponent(u) : undefined}
              style={indent(i)}
            >
              <Folder />
              <span class="t">
                {i === keep + 1 && cut > keep && <span class="fa">…/</span>}
                {s}
              </span>
            </a>
          ))}
          {sub.slice(0, KIDS).map(([s, u]) => (
            <a class="si" href={u} title={s} style={indent(path.length)}>
              <Folder />
              <span class="t">{s}</span>
            </a>
          ))}
          {sub.length > KIDS && (
            <button
              type="button"
              class="si more"
              style={{
                paddingLeft: `${10 + Math.min(path.length, 6) * 12 + 25}px`,
              }}
              onClick={() =>
                document
                  .getElementById("list")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
            >
              {tn("side.more", sub.length - KIDS)}
            </button>
          )}
        </>
      )}
      {rec.length > 0 && (
        <>
          <div class="sh">{t("side.recent")}</div>
          {rec.map((p) => (
            <a class="si" href={p} title={p}>
              <Folder />
              <span class="t">
                {twin(p) && <span class="fa">{twin(p)}</span>}
                {name(p) || "/"}
              </span>
            </a>
          ))}
        </>
      )}
    </>
  );
}

export default function mount({ CD }: IslandCtx) {
  // under a game root the channel links point into it (/val/latest/, All patches = /val/)
  if (CD.r)
    for (const a of document.querySelectorAll<HTMLAnchorElement>(
      "#side a[data-ch],#side a[data-all]",
    ))
      a.href = `/${CD.r}/${a.dataset.ch ? `${a.dataset.ch}/` : ""}`;
  const el = document.getElementById("sidex");
  if (el) render(<Side CD={CD} />, el);
  fit();
}
