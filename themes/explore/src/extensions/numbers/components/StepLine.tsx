// A number through the patches as a line with steps: it holds until a patch changes it. A pointer, a
// finger or the arrow keys read it out patch by patch.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import {
  type Held,
  heightOf,
  heldAt,
  lineOf,
  nextChange,
  patchTicks,
  placeOf,
  valueTicks,
} from "../state/chart";

/** StepLine's props */
export interface StepLineProps {
  /** which number it is, read out */
  label: string;
  held: Held[];
  /** all patches along the line, the oldest first */
  patches: string[];
  unit: string;
  /** why the line begins later than the chart */
  start?: string;
  valueAt: (index: number) => string;
  patchAt: (index: number) => string;
}

/** a label stays within the plot: at the left edge it begins at its place, at the right it ends there */
const along = (place: number) => ({ left: `${place}%`, transform: `translateX(-${place}%)` });

/** the plot, the values beside it and the patches below it */
export const StepLine: FunctionComponent<StepLineProps> = (props) => {
  const { label, held, patches, unit, start, valueAt, patchAt } = props;
  const [read, setRead] = useState<number>();
  const count = patches.length;
  const ticks = valueTicks(held);
  const at = read === undefined ? undefined : Math.min(read, count - 1);
  const shown = at ?? held[held.length - 1].to;

  const follow = (e: PointerEvent & { currentTarget: HTMLElement }) => {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    const share = Math.min(Math.max((e.clientX - left) / width, 0), 1);
    setRead(Math.round(share * (count - 1)));
  };
  const step = (e: KeyboardEvent) => {
    const next = keyed(e.key, held, shown, count);
    if (next !== undefined) {
      e.preventDefault();
      setRead(next);
    }
  };

  return (
    <div class="step-line">
      <Values ticks={ticks} unit={unit} />
      <div
        class="step-line__plot"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={count - 1}
        aria-valuenow={shown}
        aria-valuetext={`${patchAt(shown)}: ${valueAt(shown)}`}
        onPointerMove={follow}
        onPointerDown={follow}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") {
            setRead(undefined);
          }
        }}
        onFocus={() => setRead((before) => before ?? shown)}
        onBlur={() => setRead(undefined)}
        onKeyDown={step}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d={lineOf(held, ticks, count)} />
        </svg>
        {start && <Start place={placeOf(held[0].from, count)} text={start} />}
        <Dot held={held} index={shown} ticks={ticks} count={count} />
        {at !== undefined && (
          <>
            <i class="step-line__now" style={{ left: `${placeOf(at, count)}%` }} />
            <p class="step-line__read" style={along(placeOf(at, count))}>
              <b>{valueAt(at)}</b> {patchAt(at)}
            </p>
          </>
        )}
      </div>
      <div class="step-line__patches" aria-hidden="true">
        {patchTicks(patches).map((index) => (
          <span key={index} class="num" style={along(placeOf(index, count))}>
            {patches[index]}
          </span>
        ))}
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  StepLine.displayName = "StepLine";
}

/** where a key leads from a patch: the arrows go from change to change */
function keyed(key: string, held: Held[], from: number, count: number) {
  switch (key) {
    case "ArrowLeft":
    case "ArrowDown":
      return nextChange(held, from, count, -1);
    case "ArrowRight":
    case "ArrowUp":
      return nextChange(held, from, count, 1);
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return undefined;
  }
}

/** a line across the plot at each round value */
function Values({ ticks, unit }: { ticks: number[]; unit: string }) {
  return (
    <div class="step-line__values" aria-hidden="true">
      {ticks.map((value) => (
        <span key={value} class="num" style={{ top: `${heightOf(value, ticks)}%` }}>
          {value}
          {unit}
        </span>
      ))}
    </div>
  );
}

/** what the line begins with; the words stand where there is no line */
function Start({ place, text }: { place: number; text: string }) {
  return (
    <span
      class={place > 30 ? "step-line__start" : "step-line__start is-after"}
      style={{ left: `${place}%` }}
    >
      <b>{text}</b>
    </span>
  );
}

type DotProps = { held: Held[]; index: number; ticks: number[]; count: number };

/** on the line at the patch that is read out, or at its end */
function Dot({ held, index, ticks, count }: DotProps) {
  const now = heldAt(held, index);
  if (!now) {
    return null;
  }
  const place = { left: `${placeOf(index, count)}%`, top: `${heightOf(now.value, ticks)}%` };
  return <i class="step-line__dot" style={place} />;
}
