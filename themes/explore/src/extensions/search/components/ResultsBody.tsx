// What the result area holds: the list, or the one notice that fits (error, empty, loading).
import type { ComponentChildren, FunctionComponent } from "preact";
import type { PaletteState } from "../state/use-palette";
import { InsideLink } from "./InsideLink";
import { ResultList } from "./ResultList";

/** ResultsBody's props */
export interface ResultsBodyProps {
  /** the palette's state and handlers (../../state/use-palette.ts) */
  palette: PaletteState;
}

/** the list, or the one notice that fits */
export const ResultsBody: FunctionComponent<ResultsBodyProps> = ({ palette }) => {
  const { tr: translate, body } = palette;
  switch (body) {
    case "error":
      return errorNotice(palette);
    case "list":
      return <ResultList palette={palette} />;
    case "wait":
      return loading(
        palette,
        palette.downloading ? downloadLine(palette) : translate("palette.prep"),
        "palette.dlFolder",
      );
    case "none":
      return emptyNotice(palette);
    case "dl":
      return loading(
        palette,
        downloadLine(palette),
        palette.scoped ? "palette.dlFolder" : "palette.dlHint",
      );
    case "hint":
      return (
        <div class="search-results__message">
          <div class="search-results__hint">{translate("palette.emptyHint")}</div>
        </div>
      );
    case "prep":
      return loading(palette, translate("palette.prep"));
    default:
      return null;
  }
};

if (import.meta.env.MODE === "development") {
  ResultsBody.displayName = "ResultsBody";
}

// plain functions, not components: the notices stay the same elements across updates

function errorNotice(palette: PaletteState) {
  return (
    <div class="search-results__message">
      <div>{palette.tr(palette.errorKey)}</div>
      {palette.canRetry ? (
        <button class="search-results__button" type="button" onClick={palette.retry}>
          {palette.tr("palette.retry")}
        </button>
      ) : null}
    </div>
  );
}

function emptyNotice(palette: PaletteState) {
  const translate = palette.tr;
  return (
    <div class="search-results__message">
      <div>{translate("palette.empty", { q: palette.query.trim() })}</div>
      {nearestButton(palette)}
      {palette.folderFound
        ? [
            <div class="search-results__hint" key="fh">
              {translate("palette.folderHint")}
            </div>,
            <button
              class="search-results__button"
              type="button"
              key="fb"
              onClick={() => palette.pickScope("all")}
            >
              {translate("palette.patch")}
            </button>,
          ]
        : [
            <div class="search-results__hint" key="eh">
              {translate("palette.emptyHint")}
            </div>,
            <InsideLink key="il" palette={palette} class="search-results__button" />,
          ]}
    </div>
  );
}

function downloadLine(palette: PaletteState): ComponentChildren {
  // "0%" reads as stuck: the number joins once there is one to show
  if (palette.progress < 0.01) {
    return palette.tr("palette.dl");
  }
  const text = palette.tr("palette.dlPct");
  const placeholderAt = text.indexOf("{pct}");
  if (placeholderAt < 0) {
    return text;
  }
  return [
    text.slice(0, placeholderAt),
    <span class="search-results__percent">{palette.percentFormat.format(palette.progress)}</span>,
    text.slice(placeholderAt + 5),
  ];
}

const loading = (palette: PaletteState, text: ComponentChildren, hint = "") => (
  <div class="search-results__message search-results__message--loading">
    <div>{text}</div>
    {nearestButton(palette)}
    {hint ? <div class="search-results__hint">{palette.tr(hint)}</div> : null}
  </div>
);

function nearestButton({ nearest, onType, tr: translate }: PaletteState) {
  return nearest ? (
    <button class="search-results__button" type="button" onClick={() => onType(nearest)}>
      {translate("list.nearest", { name: nearest })}
    </button>
  ) : null;
}
