import "./Results.css";
import type { ComponentChildren } from "preact";
import type { PaletteState } from "../state/usePalette.ts";
import { ResultRow } from "./ResultRow.tsx";

/** the result area: the list, or the one notice that fits (error, empty, loading) */
export function Results({ p }: { p: PaletteState }) {
  return (
    <div ref={p.list} class="cds-res">
      <Body p={p} />
    </div>
  );
}

function Body({ p }: { p: PaletteState }) {
  const { tr, body } = p;
  switch (body) {
    case "error":
      return (
        <div class="cds-e">
          <div>{tr(p.errK)}</div>
          {p.canRetry ? (
            <button class="cds-btn" type="button" onClick={p.retry}>
              {tr("palette.retry")}
            </button>
          ) : null}
        </div>
      );
    case "list":
      return <List p={p} />;
    case "wait":
      return loading(
        p,
        p.dl ? dlLine(p) : tr("palette.prep"),
        "palette.dlFolder",
      );
    case "none":
      return (
        <div class="cds-e">
          <div>{tr("palette.empty", { q: p.q.trim() })}</div>
          {p.folderFound ? (
            [
              <div class="cds-f" key="fh">
                {tr("palette.folderHint")}
              </div>,
              <button
                class="cds-btn"
                type="button"
                key="fb"
                onClick={() => p.pickScope("all")}
              >
                {tr("palette.patch")}
              </button>,
            ]
          ) : (
            <div class="cds-f">{tr("palette.emptyHint")}</div>
          )}
        </div>
      );
    case "dl":
      return loading(
        p,
        dlLine(p),
        p.scoped ? "palette.dlFolder" : "palette.dlHint",
      );
    case "hint":
      return (
        <div class="cds-e">
          <div class="cds-f">{tr("palette.emptyHint")}</div>
        </div>
      );
    case "prep":
      return loading(p, tr("palette.prep"));
    default:
      return null;
  }
}

function dlLine(p: PaletteState): ComponentChildren {
  // "0%" reads as stuck: the number joins once there is one to show
  if (p.pct < 0.01) return p.tr("palette.dl");
  const s = p.tr("palette.dlPct");
  const i = s.indexOf("{pct}");
  if (i < 0) return s;
  return [
    s.slice(0, i),
    <span class="cds-pc">{p.pf.format(p.pct)}</span>,
    s.slice(i + 5),
  ];
}

const loading = (p: PaletteState, txt: ComponentChildren, hint = "") => (
  <div class="cds-e cds-ld">
    <div>{txt}</div>
    {hint ? <div class="cds-f">{p.tr(hint)}</div> : null}
  </div>
);

function List({ p }: { p: PaletteState }) {
  const { tr, rows, empty } = p;
  const opts = rows.map((r, i) => <ResultRow key={r.key} p={p} r={r} i={i} />);
  // recents: two labelled groups of options inside the listbox
  const group = (id: string, label: string, kids: ComponentChildren[]) =>
    kids.length ? (
      <div role="group" key={id} aria-labelledby={id}>
        <div class="cds-h" id={id} role="presentation">
          {tr(label)}
        </div>
        {kids}
      </div>
    ) : null;
  return (
    <>
      {/* the folder is not in the list at all (it is complete, or already past it): whole patch */}
      {p.noFolder ? (
        <div class="cds-h cds-nt" key="nf">
          {tr("palette.noFolder")}
        </div>
      ) : null}
      {p.near ? (
        <div class="cds-h cds-nt" key="nr">
          {tr("palette.near", { q: p.eq })}
        </div>
      ) : null}
      <div
        id="cds-list"
        key="l"
        role="listbox"
        aria-label={tr("palette.label")}
      >
        {empty
          ? [
              group("cds-hq", "palette.recent", opts.slice(0, p.nRecentQ)),
              group("cds-hf", "palette.opened", opts.slice(p.nRecentQ)),
            ]
          : opts}
      </div>
      {p.canMore ? (
        <button class="cds-more" type="button" key="more" onClick={p.more}>
          {tr("palette.more")}
        </button>
      ) : empty ? (
        <button class="cds-more" type="button" key="clr" onClick={p.clear}>
          {tr("palette.clear")}
        </button>
      ) : null}
    </>
  );
}
