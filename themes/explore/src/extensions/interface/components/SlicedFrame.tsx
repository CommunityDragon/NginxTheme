// A frame that can grow, at two sizes: its edges keep their size, and what is between them is stretched.
import type { FunctionComponent } from "preact";
import type { Edges, Slices } from "../state/files";

/** SlicedFrame's props */
export interface SlicedFrameProps {
  source: string;
  slices: Slices;
  /** of the picture */
  size: [number, number];
}

/** what is between the edges of the smaller one, and the least that it takes in all */
const BETWEEN = 36;
const LEAST = 72;
/** the larger one is so much higher; it is as wide as the page */
const TALLER = 72;

/** CSS starts at the top and goes round, the files start on the left */
const around = ([left, top, right, bottom]: Edges, unit = "") =>
  [top, right, bottom, left].map((edge) => `${edge}${unit}`).join(" ");

/** both are drawn by the browser out of the same picture */
export const SlicedFrame: FunctionComponent<SlicedFrameProps> = ({ source, slices, size }) => {
  const { cut, draw } = slices;
  const [left, top, right, bottom] = draw;
  const width = Math.max(LEAST, left + right + BETWEEN);
  const height = Math.max(
    Math.min(LEAST, size[1]),
    top + bottom + (top + bottom > 0 ? BETWEEN : 0),
  );
  const frame = {
    borderImage: `url("${source}") ${around(cut)} fill / ${around(draw, "px")} stretch`,
  };
  return (
    <div class="sliced-frames is-checked">
      <span style={{ ...frame, width: `${width}px`, height: `${height}px` }} />
      <span
        style={{ ...frame, flex: "1 1 0", height: `${height + (top + bottom > 0 ? TALLER : 0)}px` }}
      />
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  SlicedFrame.displayName = "SlicedFrame";
}
