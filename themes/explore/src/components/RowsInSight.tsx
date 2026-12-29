// A long list or grid of which only what is near the window is drawn: thousands of cards scroll as
// smoothly as twenty. Every row is as high as the others, so the whole has its height from the start.
import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";

/** RowsInSight's props */
export interface RowsInSightProps<T> {
  things: T[];
  /** of the thing at a place */
  keyOf: (thing: T, index: number) => string;
  /** how wide a column is at least; one column without it */
  columnWidth?: number;
  /** between the columns and the rows */
  gap?: number;
  /** for a column of that width, without the gap */
  rowHeight: (width: number) => number;
  /** only so many rows, of a list that has a page of its own */
  mostRows?: number;
  /** the place of a thing that is drawn wherever it is: a list scrolls to its picked row */
  picked?: number;
  children: (thing: T) => ComponentChildren;
}

/** this much above and below the window is drawn too, so that its pictures are there in time, and that a
 *  sheet has all of its rows while it slides in */
const AHEAD = 900;

/** what is in sight: the rows from `first` up to `last` */
interface Sight {
  width: number;
  first: number;
  last: number;
}

/** things in rows; it follows every scroll of the page or of a column around it */
export function RowsInSight<T>(props: RowsInSightProps<T>) {
  const { things, keyOf, columnWidth, gap = 0, rowHeight, mostRows, picked = -1, children } = props;
  const box = useRef<HTMLDivElement>(null);
  const [sight, setSight] = useState<Sight>({ width: 0, first: 0, last: 0 });

  const layoutFor = (width: number) => {
    const columns = columnWidth ? Math.max(1, Math.floor((width + gap) / (columnWidth + gap))) : 1;
    const step = rowHeight((width - gap * (columns - 1)) / columns) + gap;
    const rows = Math.ceil(things.length / columns);
    return { columns, step, rows: Math.min(rows, mostRows ?? rows) };
  };
  const { columns, step, rows } = layoutFor(sight.width);

  useLayoutEffect(() => {
    const look = () => {
      const { top = 0, width = 0 } = box.current?.getBoundingClientRect() ?? {};
      const layout = layoutFor(width);
      const rowAt = (y: number) => Math.min(layout.rows, Math.max(0, y / layout.step));
      const first = width ? Math.floor(rowAt(-top - AHEAD)) : 0;
      const last = width ? Math.ceil(rowAt(window.innerHeight - top + AHEAD)) : 0;
      setSight((now) =>
        now.width === width && now.first === first && now.last === last
          ? now
          : { width, first, last },
      );
    };
    look();

    const resizes = new ResizeObserver(look);
    if (box.current) {
      resizes.observe(box.current);
    }
    const options = { capture: true, passive: true };
    window.addEventListener("scroll", look, options);
    window.addEventListener("resize", look);
    // what slid in has its place now
    window.addEventListener("animationend", look, options);
    return () => {
      resizes.disconnect();
      window.removeEventListener("scroll", look, options);
      window.removeEventListener("resize", look);
      window.removeEventListener("animationend", look, options);
    };
  }, [things]);

  const pickedRow = Math.floor(picked / columns);
  const isPickedAside = picked >= 0 && (pickedRow < sight.first || pickedRow >= sight.last);
  const parts = [{ key: "sight", first: sight.first, last: sight.last }];
  if (isPickedAside) {
    parts.push({ key: "picked", first: pickedRow, last: pickedRow + 1 });
    parts.sort((a, b) => a.first - b.first);
  }

  return (
    <div class="rows-in-sight" ref={box} style={{ height: `${Math.max(0, rows * step - gap)}px` }}>
      {parts.map(({ key, first, last }, index) => (
        <div
          key={key}
          class="rows-in-sight__rows"
          style={{
            // the rows between two parts are left out, not their room
            marginTop: `${(first - (parts[index - 1]?.last ?? 0)) * step}px`,
            height: `${(last - first) * step}px`,
            gap: `${gap}px`,
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            gridAutoRows: `${step - gap}px`,
          }}
        >
          {things.slice(first * columns, last * columns).map((thing, place) => (
            <div key={keyOf(thing, first * columns + place)} class="rows-in-sight__cell">
              {children(thing)}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

if (import.meta.env.MODE === "development") {
  RowsInSight.displayName = "RowsInSight";
}
