// Settings sheet: theme, language, row density, header art, and the extension switches. Everything is
// stored in localStorage (cd.theme, cd.lang, cd.prefs, cd.ext) and read by the inline boot script, so
// the next page load paints with it from the first frame. Changes apply live by toggling the same
// <html> classes; an extension switch applies at once only if the extension can undo itself.
// @preact/signals: a component that reads a signal redraws when it changes (the extension list).
import "@preact/signals";
import { render } from "preact";
import { useState } from "preact/hooks";
import type { Ctx, ExtInfo } from "../../core/ext/api";
import { t } from "../../core/i18n";
import "./sheet.css";

// A language is a src/i18n/locales/<tag>.json file: dropping one in adds it here (and to the build
// and the boot matcher). Each shows under its own name; DisplayNames names a tag missing from NAMES.
// Same glob (and so the same chunks, never loaded here) as the view words in champion/kit.tsx.
const NAMES: Record<string, string> = {
  en: "English",
  de: "Deutsch",
  es: "Español",
  fr: "Français",
  it: "Italiano",
  pl: "Polski",
  "pt-BR": "Português (Brasil)",
  ru: "Русский",
  tr: "Türkçe",
  cs: "Čeština",
  el: "Ελληνικά",
  hu: "Magyar",
  ro: "Română",
  nl: "Nederlands",
  ja: "日本語",
  ko: "한국어",
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
  th: "ไทย",
  vi: "Tiếng Việt",
  id: "Bahasa Indonesia",
};
const name = (l: string) => {
  try {
    return (
      NAMES[l] || new Intl.DisplayNames([l], { type: "language" }).of(l) || l
    );
  } catch {
    return l;
  }
};
const LANGS = Object.keys(
  import.meta.glob("../../i18n/locales/*.json", {
    query: "?words",
    import: "default",
  }),
)
  .map((p) => p.slice(p.lastIndexOf("/") + 1, -5))
  .sort((a, b) => name(a).localeCompare(name(b), "en"));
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

// a switch row is a <label>: the whole row toggles it, not only the small switch
const Row = ({
  l,
  d,
  sw,
  children,
}: {
  l: string;
  d?: string;
  sw?: boolean;
  children: preact.ComponentChildren;
}) => {
  const R = sw ? "label" : "div";
  return (
    <R class={sw ? "srow sw-row" : "srow"}>
      <div>
        <div class="sl">{l}</div>
        {d && <div class="sd">{d}</div>}
      </div>
      <div>{children}</div>
    </R>
  );
};

/** dark on or off at once: no transition may run (the nav's colour fade would trail the page) */
const dark = (on: boolean) => {
  h.classList.add("notr");
  h.classList.toggle("dark", on);
  requestAnimationFrame(() =>
    requestAnimationFrame(() => h.classList.remove("notr")),
  );
};

/** the extension switches; every extension but this one (required) can be turned off */
function Exts({ ctx }: { ctx: Ctx }) {
  void ctx.extensions.version.value; // a toggle draws the list again
  const l = ctx.extensions
    .list()
    .filter((x) => !x.required)
    .sort((a, b) => a.name.localeCompare(b.name, ctx.CD.lang));
  // switched on or off for the next page (not live): the page still runs it as it loaded
  const next = l.some((x) => x.want !== x.on);
  const gs = l.filter((x) => x.game);
  // the games' description, when they share one, shows once under their heading
  const gd = gs.every((x) => x.description === gs[0].description)
    ? gs[0]?.description
    : "";
  const sw = (x: ExtInfo, d?: string) => (
    <Row l={x.name} d={d} sw>
      <button
        type="button"
        class="sw"
        role="switch"
        aria-checked={x.want}
        aria-label={x.name}
        onClick={() => ctx.extensions.set(x.id, !x.want)}
      />
    </Row>
  );
  return (
    <section class="sext" aria-labelledby="sextT">
      <h3 id="sextT">{t("settings.extensions")}</h3>
      <p class="sd">{t("settings.extensionsDesc")}</p>
      {l.filter((x) => !x.game).map((x) => sw(x, x.description))}
      {gs.length > 0 && (
        <>
          <h4>{t("games.label")}</h4>
          {gd && <p class="sd">{gd}</p>}
          {gs.map((x) => sw(x, gd ? undefined : x.description))}
        </>
      )}
      {next && (
        <div class="snext" role="status">
          <span>{t("settings.extNext")}</span>
          <button type="button" class="btn" onClick={() => location.reload()}>
            {t("settings.reloadNow")}
          </button>
        </div>
      )}
    </section>
  );
}

function Sheet({ ctx, close }: { ctx: Ctx; close: () => void }) {
  const { CD } = ctx;
  // read on every open (the sheet is drawn afresh): the nav's toggle or the system may have changed it
  const [theme, setTheme] = useState<"system" | "light" | "dark">(
    (CD.get("cd.theme") as "light" | "dark") || "system",
  );
  const [prefs, setPrefs] = useState<Prefs>(() => readPrefs(CD));
  const pick = (v: typeof theme) => {
    setTheme(v);
    CD.set("cd.theme", v === "system" ? null : v);
    dark(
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
    for (const k of ["cd.theme", "cd.prefs", "cd.lang", "cd.ext"])
      CD.set(k, null);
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
              <option value={l} lang={l}>
                {name(l)}
              </option>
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
        <Row l={t("settings.art")} d={t("settings.artDesc")} sw>
          <button
            type="button"
            class="sw"
            role="switch"
            aria-checked={!prefs.noart}
            aria-label={t("settings.art")}
            onClick={() => pref("noart", !prefs.noart)}
          />
        </Row>
        <Exts ctx={ctx} />
        <div class="sfoot">
          <button type="button" class="btn" onClick={reset}>
            {t("settings.reset")}
          </button>
        </div>
      </div>
    </>
  );
}

// The slide is a class (.in) rather than @starting-style: Safari has no `overlay` transition, so there
// would be no slide out. A modal dialog opening or closing costs WebKit a repaint of the whole page (it
// goes inert under a new top layer): a few hundred ms on a slow iPhone, during which no frame reaches
// the screen while a transition's clock keeps running. So no slide starts inside such a stall: the
// sheet opens off screen and slides in once frames flow again, and it slides out fully before
// close(). Opening again mid-slide just turns it around.
export default function mount(ctx: Ctx) {
  const d = document;
  const dlg = d.createElement("dialog");
  dlg.id = "sheet";
  dlg.className = "glass";
  // focus lands on the sheet itself, not on its X (which would show a ring after a tap)
  dlg.tabIndex = -1;
  dlg.setAttribute("aria-labelledby", "sheetT");
  d.body.append(dlg);
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  // was the last input a key? A close by pointer must not leave the gear with a ring (and its tip)
  // when the dialog hands focus back to it: WebKit counts that scripted focus as keyboard focus.
  let key = false;
  d.addEventListener("keydown", () => (key = true), true);
  d.addEventListener("pointerdown", () => (key = false), true);
  let slide = 0; // counts opens and closes, so a stale one's callback can tell
  let leaving = 0; // while sliding out: that close's number
  const shut = () => {
    leaving = 0;
    dlg.close();
    const a = d.activeElement as HTMLElement | null;
    if (!key && a && a !== d.body && a.matches(":focus-visible")) {
      a.blur();
      a.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
      if (a.matches(":focus-visible")) a.blur();
    }
  };
  dlg.addEventListener("close", () => {
    leaving = 0;
    dlg.style.translate = "";
    dlg.style.transition = "";
    dlg.classList.remove("in");
  });
  // drag: let go of the sheet past a quarter of its height, or flicked down, and it slides on from
  // where the finger left it (frames are flowing already, so no nudge, and it eases out, not in)
  const leave = (drag: boolean) => {
    if (!dlg.open || leaving) return;
    const k = ++slide;
    leaving = k;
    dlg.style.transition = "";
    if (still.matches) return shut();
    const out = () => {
      if (leaving !== k) return;
      if (drag)
        dlg.style.transition = "transform .24s cubic-bezier(.2,.6,.35,1)";
      else dlg.style.translate = "";
      dlg.classList.remove("in");
      // the transition this starts (getAnimations flushes style): its end, not a late transitionend
      // from the slide in, closes the dialog
      const tr = dlg
        .getAnimations?.()
        .find((a) => (a as CSSTransition).transitionProperty === "transform");
      const end = () => leaving === k && shut();
      if (tr) tr.finished.then(end, () => {});
      else setTimeout(end, 260);
    };
    if (drag) return out();
    // A sheet that has sat still pays that stall again on its first change. So the first change is
    // a 1px nudge, and the slide starts once frames flow again
    dlg.style.translate = "0 1px";
    flowing(out);
  };
  const close = () => leave(false);
  dlg.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  // a click on the backdrop lands on the <dialog> itself
  dlg.addEventListener("click", (e) => e.target === dlg && close());
  // phones (bottom sheet): the header, grabber included, drags the sheet down. It follows the finger
  // (translate, which nothing transitions while dragging); let go short of closing, it springs back.
  // The header captures the pointer, so the click that ends a drag never lands on the dialog (close)
  const phone = matchMedia("(max-width: 640px)");
  let drag: {
    id: number;
    y0: number;
    h: number;
    dy: number;
    on: boolean;
    v: number;
    y: number;
    t: number;
  } | null = null;
  dlg.addEventListener("pointerdown", (e) => {
    const el = e.target as Element;
    const hd = el.closest?.(".shd");
    if (drag || !hd || el.closest("button,a,input,select") || !phone.matches)
      return;
    if (leaving || !dlg.classList.contains("in") || !e.isPrimary || e.button)
      return;
    try {
      hd.setPointerCapture(e.pointerId);
    } catch {} // a pointer that is already gone: the drag ends on its own pointerup anyway
    drag = {
      id: e.pointerId,
      y0: e.clientY,
      h: dlg.offsetHeight,
      dy: 0,
      on: false,
      v: 0,
      y: e.clientY,
      t: e.timeStamp,
    };
  });
  dlg.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = Math.max(0, e.clientY - drag.y0);
    // a few px of slop, so a tap on the title stays a tap
    if (!drag.on && dy < 5) return;
    drag.on = true;
    const dt = e.timeStamp - drag.t;
    if (dt > 0) drag.v = 0.6 * ((e.clientY - drag.y) / dt) + 0.4 * drag.v;
    drag.y = e.clientY;
    drag.t = e.timeStamp;
    drag.dy = dy;
    dlg.style.transition = "none";
    dlg.style.translate = `0 ${dy}px`;
  });
  const drop = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { on, dy, h, v, t } = drag;
    drag = null;
    if (!on) return;
    // a flick: still moving down fast when let go (a pause before letting go is no flick)
    const flick =
      e.type === "pointerup" && v > 0.5 && e.timeStamp - t < 80 && dy > 12;
    if (dy > h / 4 || flick) return leave(true);
    // back up: quickly, eased out; at once with reduced motion
    dlg.style.transition = still.matches
      ? "none"
      : "translate .2s ease-out, transform .3s cubic-bezier(.32,.72,0,1)";
    dlg.style.translate = "";
    const back = slide;
    setTimeout(() => {
      if (back === slide && !leaving) dlg.style.transition = "";
    }, 240);
  };
  dlg.addEventListener("pointerup", drop);
  dlg.addEventListener("pointercancel", drop);
  let n = 0;
  // run go once two frames in a row arrive on time (or after 600ms whatever happens)
  const flowing = (go: () => void) => {
    let last = 0;
    let first = 0;
    const f = (now: number) => {
      first ||= now;
      if ((last && now - last < 40) || now - first > 600) return go();
      last = now;
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  };
  const open = () => {
    if (leaving) {
      leaving = 0;
      dlg.style.translate = "";
      dlg.style.transition = "";
      dlg.classList.add("in");
      return;
    }
    if (dlg.open) return;
    // drawn afresh each time, from what is stored now
    render(<Sheet key={++n} ctx={ctx} close={close} />, dlg);
    dlg.showModal();
    dlg.focus({ preventScroll: true });
    const s = ++slide;
    flowing(() => {
      if (s !== slide || !dlg.open) return;
      dlg.classList.add("in");
      // a first open runs inside the gear's pointerdown, and WebKit's mousedown that follows drops
      // focus to <body>: put it back on the sheet
      if (!dlg.contains(d.activeElement)) dlg.focus({ preventScroll: true });
    });
  };
  // the press that activated this is replayed on its button (core/ext/host.ts) and opens it
  for (const b of d.querySelectorAll('[data-set=""]'))
    b.addEventListener("click", open);
}
