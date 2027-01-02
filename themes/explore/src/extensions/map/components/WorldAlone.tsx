// A map of VALORANT or a stage of 2XKO without the page around it (../embed.tsx).
import { computed } from "@preact/signals";
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import type { EmbedHost, EmbedStatus } from "../../../lib/embed-view";
import { type WorldNames, worldGameOf } from "../state/world/games";
import { createWorldViewer, type WorldViewer } from "../state/world/viewer";
import type { SmallView } from "./MapPreview";
import { PlaceNames } from "./PlaceNames";
import { WalkPad } from "./WalkPad";
import "../worlds.css";

/** WorldAlone's props */
export interface WorldAloneProps {
  t: Translate;
  viewer: WorldViewer;
}

/** the canvas with the names of the places over it, or what walks through the map */
export const WorldAlone: FunctionComponent<WorldAloneProps> = ({ t, viewer }) => {
  const view = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pad = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const gone = new AbortController();
    if (canvas.current && view.current && pad.current) {
      const parts = { canvas: canvas.current, view: view.current, pad: pad.current };
      viewer.attach(parts, gone.signal);
    }
    return () => gone.abort();
  }, []);

  const hasNames =
    viewer.hasNames.value && viewer.status.value === "ready" && !viewer.isWalking.value;
  const callouts = hasNames ? viewer.callouts.value : [];
  return (
    <>
      <div class="map-stage__view" ref={view}>
        <canvas
          ref={canvas}
          class="map-stage__canvas"
          tabIndex={0}
          aria-label={t("canvasWorld", { name: viewer.name.value })}
        />
        <PlaceNames
          places={callouts}
          map={viewer.id.value}
          labels={viewer.labels}
          redraw={viewer.placeNames}
          onPick={(index) => viewer.lookAt(callouts[index])}
        />
      </div>
      <WalkPad t={t} viewer={viewer} pad={pad} />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  WorldAlone.displayName = "WorldAlone";
}

/** the names are a file more, which only the places of a map need, and not those in English */
const noNames = async (): Promise<WorldNames> => ({ names: new Map(), lang: undefined });

export function openAlone({ stage, ...host }: EmbedHost): SmallView {
  const { t } = host;
  const game = worldGameOf(host.route.patch);
  const hasWords = !stage.isSmall && game.hasCallouts && window.CD.lang !== "en";
  const viewer = createWorldViewer(host, hasWords ? game : { ...game, loadNames: noNames }, stage);
  return {
    name: viewer.name,
    status: computed(() => statusOf(t, viewer)),
    Stage: () => <WorldAlone t={t} viewer={viewer} />,
    retry: viewer.retry,
    follow: viewer.retry,
    rest: viewer.rest,
    turnBy: viewer.turnBy,
    oneFinger: "nothing",
    zoomBy: viewer.zoomBy,
    canZoom: computed(() => !viewer.isWalking.value),
  };
}

function statusOf(t: Translate, viewer: WorldViewer): EmbedStatus {
  const { value: now } = viewer.status;
  if (!viewer.canDraw.value) {
    return { kind: "noWebgl", text: "" };
  }
  if (now === "ready") {
    return { kind: now, text: "" };
  }
  if (now === "loading") {
    const { value: progress } = viewer.progress;
    return { kind: now, text: t("loading", { percent: Math.round(progress * 100) }), progress };
  }
  return {
    kind: "trouble",
    text: t(now === "failed" ? now : "notHere"),
    canRetry: now === "failed",
  };
}
