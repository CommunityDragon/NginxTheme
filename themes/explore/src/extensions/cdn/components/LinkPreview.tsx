// What a link leads to, as large as there is room: a picture in its own size, a sound to play, the way to the
// 3D view, or the start of the data.
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import { JsonBlock } from "../../../components/JsonBlock";
import type { Translate } from "../../../lib/dict";
import type { ShortLinksState } from "../state/short-links";
import type { ThingLink } from "../state/thing-links";
import { iconOf, lookOf } from "./things";

/** LinkPreview's props */
export interface LinkPreviewProps {
  t: Translate;
  state: ShortLinksState;
  one: ThingLink;
  /** says how large a picture is, once it is there */
  onSize: (size: string) => void;
}

/** in a box of the same height for all of them */
export const LinkPreview: FunctionComponent<LinkPreviewProps> = (props) => {
  const { state, one } = props;
  const url = state.urlOfLink(one);
  switch (one.link.type) {
    case "picture":
      return <Picture {...props} url={url} />;
    case "sound":
      return (
        <div class="link-stage">
          {/* biome-ignore lint/a11y/useMediaCaption: the game's sounds come without a text */}
          <audio key={url} src={url} controls preload="metadata" />
        </div>
      );
    case "model":
      return <Model {...props} />;
    default:
      return <DataStart {...props} url={url} />;
  }
};

if (import.meta.env.MODE === "development") {
  LinkPreview.displayName = "LinkPreview";
}

type StageProps = LinkPreviewProps & { url: string };

/** where a picture is clear, the squares behind it show */
function Picture({ t, url, onSize }: StageProps) {
  const [failed, setFailed] = useState("");
  return (
    <div class="link-stage is-picture">
      {failed === url ? (
        <p>{t("no_picture")}</p>
      ) : (
        <img
          src={url}
          alt=""
          onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) =>
            onSize(`${naturalWidth} × ${naturalHeight}`)
          }
          onError={() => setFailed(url)}
        />
      )}
    </div>
  );
}

/** its picture, and the button to the page that turns it around */
function Model({ t, state }: LinkPreviewProps) {
  const listed = state.shown.value;
  if (!listed) {
    return null;
  }
  const { kind, thing } = listed;
  const icon = iconOf(state, listed);
  const page = state.facts.modelUrl(state.version, kind, thing.id, state.picked.value.variant);
  return (
    <div class="link-stage is-model">
      {icon && <img src={icon} alt="" class={lookOf(state, kind)} />}
      {page && (
        <a class="btn" href={page}>
          <Icon name="cube" class="sm" />
          {t("turn")}
        </a>
      )}
    </div>
  );
}

/** as much as one looks at; the link has all of it */
const DATA_LETTERS = 12_000;

function DataStart({ t, url }: StageProps) {
  const [answer, setAnswer] = useState<{ url: string; text: string }>();
  useEffect(() => {
    const leaving = new AbortController();
    fetch(url, { signal: leaving.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(response)))
      .then(
        (data) => setAnswer({ url, text: JSON.stringify(data, null, 2).slice(0, DATA_LETTERS) }),
        () => !leaving.signal.aborted && setAnswer({ url, text: "" }),
      );
    return () => leaving.abort();
  }, [url]);

  const isThere = answer?.url === url;
  return (
    <div class="link-stage is-data" aria-busy={!isThere}>
      {isThere && (answer.text ? <JsonBlock src={answer.text} /> : <p>{t("no_data")}</p>)}
    </div>
  );
}
