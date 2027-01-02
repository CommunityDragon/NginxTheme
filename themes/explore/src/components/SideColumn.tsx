// The side column of a view where you pick something: the lists to choose from, a filter, and the
// list, which shows the picked row. Its styles are in styles/side-views.css.
import type { ComponentChildren, FunctionComponent } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { Icon } from "./Icon";
import { NearestName } from "./NearestName";

/** SideColumn's props */
export interface SideColumnProps {
  /** the lists to choose from, when there is more than one */
  lists?: { name: string; title: string }[];
  /** the list that shows */
  shown: string;
  /** the picked row, which has the class "on": the list scrolls to it when it is out of sight */
  picked?: string;
  onShow?: (name: string) => void;
  filter: string;
  onFilter: (filter: string) => void;
  /** what the filter finds: "Find a champion" */
  find: string;
  /** a name that is nearly what was typed, when nothing is found; "" for none */
  nearest?: string;
  /** false while the rows are on their way */
  isListed: boolean;
  children: ComponentChildren;
}

/** rows that stand in until the list is there */
const PLACEHOLDERS = Array.from({ length: 20 }, (_, index) => index);

/** whether a row of the list is all there without scrolling */
const isInSight = ({ offsetTop, offsetHeight }: HTMLElement, list: HTMLElement) =>
  offsetTop >= list.scrollTop && offsetTop + offsetHeight <= list.scrollTop + list.clientHeight;

/** the choice between the lists, the filter and the list */
export const SideColumn: FunctionComponent<SideColumnProps> = (props) => {
  const { lists = [], shown, picked, onShow, filter, onFilter, find, isListed, children } = props;
  const { nearest } = props;
  const list = useRef<HTMLDivElement>(null);
  // the picked one may be far down the list, which stands there from its first frame on
  useLayoutEffect(() => {
    const row = list.current?.querySelector<HTMLElement>(".on");
    if (list.current) {
      list.current.scrollTop = row ? row.offsetTop - list.current.clientHeight / 2 : 0;
    }
  }, [isListed, shown]);
  useLayoutEffect(() => {
    const row = list.current?.querySelector<HTMLElement>(".on");
    if (list.current && row && !isInSight(row, list.current)) {
      list.current.scrollTop = row.offsetTop - list.current.clientHeight / 2;
    }
  }, [picked]);

  return (
    <div class="side-column">
      {lists.length > 0 && (
        <div class="tabs side-column__tabs" role="tablist">
          {lists.map(({ name, title }) => (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={name === shown}
              class={name === shown ? "on" : ""}
              onClick={() => onShow?.(name)}
            >
              {title}
            </button>
          ))}
        </div>
      )}
      <label class="view-frame__find">
        <Icon name="search" class="sm" />
        <input
          type="search"
          autocapitalize="off"
          autocorrect="off"
          value={filter}
          placeholder={find}
          aria-label={find}
          onInput={(e) => onFilter(e.currentTarget.value)}
        />
      </label>
      <div class="side-column__list" ref={list}>
        <NearestName
          name={nearest}
          onPick={onFilter}
          class="side-list__item side-column__nearest"
        />
        {isListed
          ? children
          : PLACEHOLDERS.map((row) => <div key={row} class="side-list__item side-column__blank" />)}
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  SideColumn.displayName = "SideColumn";
}
