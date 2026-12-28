// The "Download .glb" button, with the choice between the animation that plays and all of them.
import type { FunctionComponent } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import type { Viewer } from "../state/viewer";

/** DownloadMenu's props */
export interface DownloadMenuProps {
  t: Translate;
  viewer: Viewer;
}

/** the button; a model without animations is saved right away */
export const DownloadMenu: FunctionComponent<DownloadMenuProps> = ({ t, viewer }) => {
  const [isOpen, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => (isOpen ? closeOutside(box.current, () => setOpen(false)) : undefined), [isOpen]);

  const saving = viewer.saving.value;
  const clip = viewer.clip.value;
  const count = viewer.model.value?.clips.clips.length ?? 0;
  const save = (which: "one" | "all") => {
    setOpen(false);
    viewer.save(which);
  };

  return (
    <div class="model-download" ref={box}>
      <button
        type="button"
        class="btn primary model-download__button num"
        disabled={viewer.status.value !== "ready" || saving !== undefined}
        aria-expanded={count > 0 ? isOpen : undefined}
        onClick={() => (count > 0 ? setOpen(!isOpen) : save("one"))}
      >
        <Icon name="download" class="sm" />
        {saving ? t("saving", { ...saving }) : t("download")}
      </button>
      {isOpen && (
        <div class="model-download__menu">
          {clip && (
            <button type="button" onClick={() => save("one")}>
              {t("downloadOne")}
              <small>{clip.label}</small>
            </button>
          )}
          <button type="button" onClick={() => save("all")}>
            {t("downloadAll", { n: count })}
            <small>{t("downloadAllNote")}</small>
          </button>
        </div>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  DownloadMenu.displayName = "DownloadMenu";
}

/** runs `close` on Escape and on a press outside the box, until the function it returns is called */
function closeOutside(box: HTMLElement | null, close: () => void) {
  const gone = new AbortController();
  const { signal } = gone;

  document.addEventListener(
    "pointerdown",
    (e) => {
      if (!box?.contains(e.target as Node)) {
        close();
      }
    },
    { signal },
  );
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape") {
        close();
        box?.querySelector("button")?.focus();
      }
    },
    { signal },
  );
  return () => gone.abort();
}
