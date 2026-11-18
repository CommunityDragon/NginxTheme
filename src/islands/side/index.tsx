// Sidebar extras under the channel list: where you are (each ancestor folder, one click up) and
// the folders you opened recently (cd.recent, written by core).
import { render } from "preact";
import { t } from "../../core/i18n";
import type { IslandCtx } from "../../core/islands";

const Folder = () => (
  <svg class="i fo" aria-hidden="true">
    <use href="#i-folder" />
  </svg>
);

function Side({ CD }: { CD: CDGlobal }) {
  const here = location.pathname;
  let href = "/";
  const path = CD.seg.map((s) => {
    href += `${encodeURIComponent(s)}/`;
    return [s, href] as const;
  });
  let rec: string[] = [];
  try {
    rec = (JSON.parse(CD.get("cd.recent") || "[]") as string[])
      .filter((p) => p !== here)
      .slice(0, 6);
  } catch {}
  const name = (p: string) => {
    try {
      return decodeURIComponent(p.replace(/\/$/, "").split("/").pop() || "/");
    } catch {
      return p;
    }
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
              style={{ paddingLeft: `${10 + Math.min(i, 6) * 10}px` }}
            >
              <Folder />
              <span class="t">{s}</span>
            </a>
          ))}
        </>
      )}
      {rec.length > 0 && (
        <>
          <div class="sh">{t("side.recent")}</div>
          {rec.map((p) => (
            <a class="si" href={p} title={p}>
              <Folder />
              <span class="t">{name(p)}</span>
            </a>
          ))}
        </>
      )}
    </>
  );
}

export default function mount({ CD }: IslandCtx) {
  const el = document.getElementById("sidex");
  if (el) render(<Side CD={CD} />, el);
}
