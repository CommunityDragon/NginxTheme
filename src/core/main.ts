// Core: the only module script on every page (a deferred module, so it runs after the whole
// listing is parsed). Everything visible was already decided by the inline boot script; this adds
// behaviour only: nav state, theme toggle, popover placement, filter, copy, notice, recents, the
// version cache and the island registry. Anything bigger is an island (src/islands/*), loaded with
// import() on interaction, route match or idle.
import "../styles/main.css";
import { start } from "./islands";
import { route } from "./route";

const CD = window.CD;
const d = document;
const h = d.documentElement;
const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  d.getElementById(id) as T | null;
const r = route(CD);
const filt = $<HTMLInputElement>("filt");

// ---- toast -------------------------------------------------------------------------------------
let tt = 0;
const toast = (msg: string) => {
  const el = $("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("on");
  clearTimeout(tt);
  tt = window.setTimeout(() => el.classList.remove("on"), 1800);
};

// ---- nav: solid once the hero has scrolled away (scrollY only; the hero is measured on resize) --
const nav = $("nav");
const hero = $("hero");
let edge = 0;
const measure = () => {
  edge = hero?.classList.contains("soon") ? 40 : (hero?.offsetHeight ?? 0) - 90;
};
let ticking = false;
const onScroll = () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    nav?.classList.toggle("solid", scrollY > edge);
  });
};
measure();
onScroll();
addEventListener("scroll", onScroll, { passive: true });
addEventListener(
  "resize",
  () => {
    measure();
    onScroll();
  },
  { passive: true },
);

// ---- theme: toggle stores an explicit choice; without one, follow the system ------------------
const mq = matchMedia("(prefers-color-scheme: dark)");
const setDark = (on: boolean) => h.classList.toggle("dark", on);
mq.addEventListener("change", (e) => {
  if (!CD.get("cd.theme")) setDark(e.matches);
});
$("themeBtn")?.addEventListener("click", () => {
  const dark = !h.classList.contains("dark");
  setDark(dark);
  CD.set("cd.theme", dark === mq.matches ? null : dark ? "dark" : "light");
});

// ---- popovers: native [popover] (they work without JS); here they open under their button ----
for (const p of d.querySelectorAll<HTMLElement>(".popv[popover]")) {
  p.addEventListener("beforetoggle", (e) => {
    if ((e as ToggleEvent).newState !== "open") return;
    const b = d.querySelector(`[popovertarget="${p.id}"]`);
    if (!b) return;
    const a = b.getBoundingClientRect();
    const w = Math.min(340, innerWidth - 16);
    p.style.top = `${a.bottom + 8}px`;
    p.style.left = `${Math.max(8, Math.min(a.left, innerWidth - w - 8))}px`;
  });
}

// ---- patch popover (the patch crumb): the same folder in another channel or a recent patch ----
const pp = $("patchpop");
pp?.addEventListener("beforetoggle", (e) => {
  if ((e as ToggleEvent).newState !== "open") return;
  const rest = CD.seg.slice(1).map(encodeURIComponent).join("/");
  const sub = rest ? `${rest}/` : "";
  const link = (a: HTMLAnchorElement, p: string) => {
    a.href = `/${p}/${sub}`;
    a.classList.toggle("on", p === CD.seg[0]);
  };
  for (const a of pp.querySelectorAll<HTMLAnchorElement>("[data-pc]"))
    link(a, a.dataset.pc as string);
  // recent patch folders and their release dates, cached by the feed island on the home page
  let rec: [string, number][] = [];
  try {
    rec = (JSON.parse(CD.get("cd.feed") || "{}").p || []).filter(
      (x: [string, number]) => /^\d+\.\d+$/.test(x[0]),
    );
  } catch {}
  const box = $("ppRecent");
  if (!box || !rec.length) return;
  const el = (tag: string, cls: string, txt = "") => {
    const n = d.createElement(tag);
    n.className = cls;
    n.textContent = txt;
    return n;
  };
  box.replaceChildren(
    el("div", "gap"),
    el("div", "lbl", CD.t("home.recent", "Recent updates")),
    ...rec.slice(0, 4).map(([p, t]) => {
      const a = el("a", "") as HTMLAnchorElement;
      link(a, p);
      a.append(
        el("span", "tx", p),
        el(
          "span",
          "v",
          new Date(t).toLocaleDateString(CD.lang === "en" ? "en-GB" : CD.lang, {
            day: "numeric",
            month: "short",
          }),
        ),
      );
      return a;
    }),
    el("div", "gap"),
  );
});

// ---- search: src/search/index.ts, loaded on first focus / pointerdown / "/" / Ctrl+K ----------
const searchMod = import.meta.glob<{
  mountSearch(el: HTMLElement, o: unknown): void;
}>("../search/index.ts");
const loadSearch = searchMod["../search/index.ts"];
let sBusy = false;
const openSearch = async (e?: Event) => {
  if (!loadSearch || sBusy) return;
  e?.preventDefault();
  sBusy = true;
  try {
    const { mountSearch } = await loadSearch();
    let el = $("searchRoot");
    if (!el) {
      el = d.createElement("div");
      el.id = "searchRoot";
      d.body.append(el);
    }
    mountSearch(el, {
      patch: r.patch || "latest",
      prefix: r.prefix,
      t: (k: string) => CD.L?.[k] || "",
    });
    // the chunk now owns "/" and Ctrl+K itself
    d.removeEventListener("keydown", onKey);
  } catch (err) {
    console.error("[cd] search", err);
  } finally {
    sBusy = false;
  }
};
const onKey = (e: KeyboardEvent) => {
  const typing = (e.target as Element).closest?.(
    "input,textarea,select,[contenteditable]",
  );
  const slash =
    e.key === "/" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey;
  // on a folder page "/" filters the folder (the hint in the filter says so); elsewhere it searches
  if (slash && CD.pt === "dir" && filt?.offsetParent) {
    e.preventDefault();
    filt.focus();
  } else if (slash || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k"))
    openSearch(e);
};
d.addEventListener("keydown", onKey);
for (const b of d.querySelectorAll("[data-search]")) {
  b.addEventListener("pointerdown", () => openSearch(), { passive: true });
  b.addEventListener("click", openSearch);
}

// ---- filter: hides rows in place; huge listings hand the query to the vlist island -----------
const empty = $("empty");
const cnt = $("cnt");
const total = cnt?.textContent || "";
if (filt) {
  let raf = 0;
  filt.addEventListener("input", () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const q = filt.value.trim().toLowerCase();
      if (CD.big) {
        d.dispatchEvent(new CustomEvent("cd:filter", { detail: q }));
        return;
      }
      const rows = (
        d.querySelector("#list tbody") as HTMLTableSectionElement | null
      )?.rows;
      if (!rows) return;
      let shown = 0;
      for (const row of rows) {
        if (row.className === "up") continue;
        const a = row.cells[0]?.firstElementChild as HTMLAnchorElement | null;
        const hit =
          !q || (a?.title || a?.textContent || "").toLowerCase().includes(q);
        if (row.hidden === hit) row.hidden = !hit;
        if (hit) shown++;
      }
      if (empty) empty.hidden = shown > 0;
      if (cnt)
        cnt.textContent = q
          ? CD.f(CD.t("list.of", "{n} of {total}"), {
              n: shown.toLocaleString(CD.lang),
              total: CD.n.toLocaleString(CD.lang),
            })
          : total;
    });
  });
}

// ---- copy URL ------------------------------------------------------------------------------------
$("copyBtn")?.addEventListener("click", () => {
  navigator.clipboard?.writeText(location.href).then(
    () => toast(CD.t("list.copied", "Copied")),
    () => {},
  );
});

// ---- donation notice: hidden for 14 days (the boot script reads cd.notice before paint) ---------
$("noticeX")?.addEventListener("click", () => {
  CD.set("cd.notice", String(Date.now()));
  h.classList.add("nn");
});

// ---- recents: the last folders visited, shown by the side island --------------------------------
if (CD.pt === "dir" && !CD.vw) {
  let rec: string[] = [];
  try {
    rec = JSON.parse(CD.get("cd.recent") || "[]");
  } catch {}
  const p = location.pathname;
  CD.set(
    "cd.recent",
    JSON.stringify([p, ...rec.filter((x) => x !== p)].slice(0, 8)),
  );
}

// ---- version cache: latest / pbe patch numbers for the pills, refreshed every 6 hours ------------
const ver = (() => {
  try {
    return JSON.parse(CD.get("cd.ver") || "{}") as Record<
      string,
      string | number
    >;
  } catch {
    return {};
  }
})();
if (Date.now() - Number(ver.at || 0) > 6 * 36e5) {
  const idle =
    window.requestIdleCallback || ((f: () => void) => setTimeout(f, 1500));
  idle(() => {
    Promise.all(
      ["latest", "pbe"].map((c) =>
        fetch(`/${c}/content-metadata.json`)
          .then((x) => x.json())
          .then(
            (j: { version?: string }) =>
              [c, /^\d+\.\d+/.exec(j.version || "")?.[0] || ""] as const,
          )
          .catch(() => [c, String(ver[c] || "")] as const),
      ),
    ).then((pairs) => {
      const next: Record<string, string | number> = { at: Date.now() };
      for (const [c, v] of pairs) if (v) next[c] = v;
      const changed = pairs.some(([c, v]) => v && v !== ver[c]);
      CD.set("cd.ver", JSON.stringify(next));
      if (changed) {
        CD.v();
        if ($("crumbs")) CD.c();
      }
    });
  });
}

// ---- islands -------------------------------------------------------------------------------------
start(CD, r, toast);
