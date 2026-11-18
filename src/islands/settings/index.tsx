// Settings sheet: theme, language, row density, header art. Everything is stored in localStorage
// (cd.theme, cd.lang, cd.prefs) and read by the inline boot script, so the next page load paints
// with it from the first frame. Changes apply live by toggling the same <html> classes.
import { render } from "preact";
import { useState } from "preact/hooks";
import { t } from "../../core/i18n";
import type { IslandCtx } from "../../core/islands";
import "./sheet.css";

const LANGS = ["en", "de", "es", "fr", "ko", "nl", "zh"];
type Prefs = { compact?: boolean; noart?: boolean };
const h = document.documentElement;

function readPrefs(CD: CDGlobal): Prefs {
  try {
    return JSON.parse(CD.get("cd.prefs") || "{}") || {};
  } catch {
    return {};
  }
}

function Seg<T extends string>({
  v,
  opts,
  label,
  set,
}: {
  v: T;
  opts: [T, string][];
  label: string;
  set: (v: T) => void;
}) {
  return (
    <div class="seg2" role="radiogroup" aria-label={label}>
      {opts.map(([k, l]) => (
        <button
          type="button"
          role="radio"
          aria-checked={v === k}
          class={v === k ? "on" : ""}
          onClick={() => set(k)}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

const Row = ({
  l,
  d,
  children,
}: {
  l: string;
  d?: string;
  children: preact.ComponentChildren;
}) => (
  <div class="srow">
    <div>
      <div class="sl">{l}</div>
      {d && <div class="sd">{d}</div>}
    </div>
    <div>{children}</div>
  </div>
);

function Sheet({ CD, close }: { CD: CDGlobal; close: () => void }) {
  const [theme, setTheme] = useState<"system" | "light" | "dark">(
    (CD.get("cd.theme") as "light" | "dark") || "system",
  );
  const [prefs, setPrefs] = useState<Prefs>(() => readPrefs(CD));
  const pick = (v: typeof theme) => {
    setTheme(v);
    CD.set("cd.theme", v === "system" ? null : v);
    h.classList.toggle(
      "dark",
      v === "dark" ||
        (v === "system" && matchMedia("(prefers-color-scheme: dark)").matches),
    );
  };
  const pref = (k: keyof Prefs, on: boolean) => {
    const p = { ...prefs, [k]: on || undefined };
    setPrefs(p);
    CD.set("cd.prefs", JSON.stringify(p));
    h.classList.toggle(k === "compact" ? "p-compact" : "p-noart", on);
    // art is set by the boot script; turning it back on needs the image it skipped
    if (k === "noart" && !on) {
      const img = document.getElementById("heroImg") as HTMLImageElement | null;
      if (img && !img.getAttribute("src")) location.reload();
    }
  };
  const lang = (l: string) => {
    CD.set("cd.lang", l);
    location.reload();
  };
  const reset = () => {
    for (const k of ["cd.theme", "cd.prefs", "cd.lang"]) CD.set(k, null);
    location.reload();
  };
  return (
    <>
      <div class="shd">
        <div>
          <h2 id="sheetT">{t("settings.title")}</h2>
          <p>{t("settings.saved")}</p>
        </div>
        <button
          type="button"
          class="iconbtn"
          aria-label={t("settings.close")}
          onClick={close}
        >
          <svg class="i" aria-hidden="true">
            <use href="#i-x" />
          </svg>
        </button>
      </div>
      <div id="sbody">
        <Row l={t("settings.theme")}>
          <Seg
            v={theme}
            label={t("settings.theme")}
            set={pick}
            opts={[
              ["system", t("theme.system")],
              ["light", t("theme.light")],
              ["dark", t("theme.dark")],
            ]}
          />
        </Row>
        <Row l={t("settings.language.title")} d={t("settings.reload")}>
          <select
            class="ssel"
            aria-label={t("settings.language.title")}
            value={CD.lang}
            onChange={(e) => lang((e.target as HTMLSelectElement).value)}
          >
            {LANGS.map((l) => (
              <option value={l}>{t(`settings.language.${l}`)}</option>
            ))}
          </select>
        </Row>
        <Row l={t("settings.density")}>
          <Seg
            v={prefs.compact ? "compact" : "comfortable"}
            label={t("settings.density")}
            set={(v) => pref("compact", v === "compact")}
            opts={[
              ["comfortable", t("settings.comfortable")],
              ["compact", t("settings.compact")],
            ]}
          />
        </Row>
        <Row l={t("settings.art")} d={t("settings.artDesc")}>
          <button
            type="button"
            class="sw"
            role="switch"
            aria-checked={!prefs.noart}
            aria-label={t("settings.art")}
            onClick={() => pref("noart", !prefs.noart)}
          />
        </Row>
        <div class="sfoot">
          <button type="button" class="btn" onClick={reset}>
            {t("settings.reset")}
          </button>
        </div>
      </div>
    </>
  );
}

export default function mount({ CD }: IslandCtx) {
  const dlg = document.createElement("dialog");
  dlg.id = "sheet";
  dlg.className = "glass";
  dlg.setAttribute("aria-labelledby", "sheetT");
  document.body.append(dlg);
  const close = () => dlg.close();
  // a click on the backdrop lands on the <dialog> itself
  dlg.addEventListener("click", (e) => e.target === dlg && close());
  render(<Sheet CD={CD} close={close} />, dlg);
  const open = () => dlg.open || dlg.showModal();
  for (const b of document.querySelectorAll("[data-set]"))
    b.addEventListener("click", open);
  open();
}
