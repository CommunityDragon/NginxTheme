// A row of tabs that reads as the section's heading; each tab can carry a count
import type { FunctionComponent } from "preact";

/** SectionTabs's props */
export interface SectionTabsProps {
  /** each tab's name and count (none shown when 0 or missing) */
  tabs: [string, number?][];
  /** the selected tab's index */
  selected: number;
  /** selects a tab by its index */
  onSelect: (index: number) => void;
  /** the tab list's accessible name */
  label: string;
}

/** a row of tabs that reads as a section's heading */
export const SectionTabs: FunctionComponent<SectionTabsProps> = ({
  tabs,
  selected,
  onSelect,
  label,
}) => (
  <div class="tabs" role="tablist" aria-label={label}>
    {tabs.map(([name, count], i) => (
      <button
        type="button"
        role="tab"
        aria-selected={i === selected}
        class={i === selected ? "on" : ""}
        onClick={() => onSelect(i)}
        key={name}
      >
        {name}
        {count ? <span class="tab-count num">{count}</span> : null}
      </button>
    ))}
  </div>
);

if (import.meta.env.MODE === "development") {
  SectionTabs.displayName = "SectionTabs";
}
