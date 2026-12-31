// The "Download" button of a 3D view: everything one can take along of what is on the stage. What is in its menu, and
// all that makes the files, is loaded when somebody goes to the button (TakeRows). Its styles are in
// styles/model-views.css, and `t` has the view's own words for it.
import type { FunctionComponent } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { Order } from "../lib/snapshot/snapshot";
import { Icon } from "./Icon";
import type { TakeRowsProps } from "./TakeRows";

/** TakeMenu's props */
export type TakeMenuProps = Pick<TakeRowsProps, "t" | "player" | "names" | "models" | "toast">;

const loadRows = () => import("./TakeRows");

/** the menu opens at once when its rows are there before the button is pressed */
const prepare = () => {
  loadRows().catch(() => undefined);
};

/** the button and its menu. While something is made the button says how far it is, and stops it */
export const TakeMenu: FunctionComponent<TakeMenuProps> = (props) => {
  const { t, player, names, toast } = props;
  const button = useRef<HTMLButtonElement>(null);
  /** what is in the menu while it is open */
  const [Rows, setRows] = useState<FunctionComponent<TakeRowsProps>>();
  /** how much of a file is done, from 0 to 1, while one is made */
  const [share, setShare] = useState<number>();
  const running = useRef<AbortController>();
  const stop = () => running.current?.abort();
  // what the files are called says what the page shows
  useEffect(() => stop, [names.join()]);

  const open = () =>
    loadRows().then(
      ({ TakeRows }) => setRows(() => TakeRows),
      () => toast(t("saveFailed")),
    );
  const start = (): Order => {
    const own = new AbortController();
    const { signal: stopped } = own;
    running.current = own;
    player.stopped().addEventListener("abort", stop, { once: true, signal: stopped });
    setShare(0);
    return {
      player,
      stopped,
      onProgress(done) {
        if (!stopped.aborted) {
          setShare(done);
        }
      },
    };
  };

  const isFree = share === undefined;
  const press = () => {
    if (!isFree) {
      stop();
    } else if (Rows) {
      setRows(undefined);
    } else {
      open();
    }
  };
  const percent = String(Math.floor((share ?? 0) * 100)).padStart(2, "\u2007");
  return (
    <div class="take-menu">
      <button
        ref={button}
        type="button"
        class="btn primary take-menu__button num"
        disabled={player.status.value !== "ready"}
        aria-expanded={isFree ? Boolean(Rows) : undefined}
        onPointerEnter={prepare}
        onFocus={prepare}
        onClick={press}
      >
        <span class={isFree ? undefined : "is-away"}>
          <Icon name="download" class="sm" />
          {t("download")}
        </span>
        <span class={isFree ? "is-away" : undefined}>
          <Icon name="x" class="sm" />
          {t("cancelTaking", { percent })}
        </span>
      </button>
      {Rows && (
        <Rows
          {...props}
          onClose={() => setRows(undefined)}
          onStart={() => {
            button.current?.focus();
            return start();
          }}
          onEnd={() => {
            stop();
            setShare(undefined);
          }}
        />
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  TakeMenu.displayName = "TakeMenu";
}
