// What is different in a text file: the lines that changed, with a few around them.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import type { Hunk, Line } from "../../../workers/compare/protocol";

/** Hunks's props */
export interface HunksProps {
  t: Translate;
  hunks: Hunk[];
  /** what the visitor looks for */
  word: string;
}

/** parts drawn at once */
const PARTS = 40;
const MARKS = { same: " ", added: "+", removed: "−", changed: "~" };

/** a table a part: both line numbers, a mark and the line */
export const Hunks: FunctionComponent<HunksProps> = ({ t, hunks, word }) => {
  const [limit, setLimit] = useState(PARTS);
  const needle = word.trim().toLowerCase();
  const shown = hunks.filter(({ lines }) =>
    lines.some(({ text }) => text.toLowerCase().includes(needle)),
  );
  const left = shown.length - limit;

  return (
    <div class="compare-cards">
      {shown.slice(0, limit).map((hunk) => (
        <Lines key={`${hunk.lines[0].before}/${hunk.lines[0].after}`} hunk={hunk} />
      ))}
      {shown.length === 0 && <p class="compare-none">{t("noMatch", { word })}</p>}
      {left > 0 && (
        <button type="button" class="btn" onClick={() => setLimit(limit + PARTS)}>
          {t("more", { n: left })}
        </button>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  Hunks.displayName = "Hunks";
}

function Lines({ hunk }: { hunk: Hunk }) {
  return (
    <div class="compare-card compare-lines">
      <table>
        <tbody>
          {hunk.lines.map(({ fate, text, before, after, pieces }) => (
            <tr key={`${before}/${after}`} class={`is-${fate}`}>
              <td class="num">{before}</td>
              <td class="num">{after}</td>
              <td>{MARKS[fate]}</td>
              <td>{pieces ? <Pieces pieces={pieces} /> : text}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** a line with what is different in it marked */
function Pieces({ pieces }: { pieces: NonNullable<Line["pieces"]> }) {
  return (
    <>
      {pieces.map(({ text, isMarked }, index) =>
        isMarked ? <b key={`${index}${text}`}>{text}</b> : text,
      )}
    </>
  );
}
