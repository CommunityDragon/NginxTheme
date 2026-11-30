// The planner's colours: a unit's cost ring and a trait's tier, as the game shows them.

/** a unit's ring and cost dot, by its cost in gold (1-5) */
export const COST_COLORS: Record<number, string> = {
  1: "#9aa4af",
  2: "#1bc660",
  3: "#3c8bff",
  4: "#c440da",
  5: "#ffb93b",
};

/** an active trait's hexagon, by its breakpoint's style (tftplan.style.*: bronze ... prismatic) */
export const STYLE_COLORS: Record<number, string> = {
  1: "#a0715e",
  3: "#9fb4c0",
  4: "#e2605a",
  5: "#e6c15a",
  6: "linear-gradient(135deg,#7ef5e1,#c38aff 50%,#ffd27a)",
};
