// A font's preview: its letters of every script it has, and whose it is. As high before it is there.
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { t } from "../../../api";
import type { LoadedFont } from "../state/font";

/** FontSample's props */
export interface FontSampleProps {
  /** the font's raw URL */
  url: string;
}

/** loads the font once it shows, and lets go of it with the preview */
export const FontSample: FunctionComponent<FontSampleProps> = ({ url }) => {
  // null: it could not be loaded, or is no font that browsers take
  const [font, setFont] = useState<LoadedFont | null>();
  useEffect(() => {
    const gone = new AbortController();
    let loaded: LoadedFont | undefined;
    const load = async () => {
      const { loadFont } = await import("../state/font");
      loaded = await loadFont(url, gone.signal);
      if (gone.signal.aborted) {
        loaded.forget();
      } else {
        setFont(loaded);
      }
    };
    setFont(undefined);
    load().catch(() => gone.signal.aborted || setFont(null));
    return () => {
      gone.abort();
      loaded?.forget();
    };
  }, [url]);

  if (font === null) {
    return <div class="box tall">{t("details.nopv")}</div>;
  }
  return (
    <div class="file-preview__font">
      {font && (
        <>
          <div style={{ fontFamily: font.family }}>
            <b aria-hidden="true">Aa</b>
            {font.samples.map((letters) => (
              <p key={letters}>{letters}</p>
            ))}
          </div>
          {(font.rights || font.licence) && (
            <small>
              {font.rights}{" "}
              {font.licence && (
                <a href={font.licence} target="_blank" rel="noopener nofollow">
                  {t("details.licence")}
                </a>
              )}
            </small>
          )}
        </>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  FontSample.displayName = "FontSample";
}
