// The kit's canvas: a picture an added extension drew off-screen in its sandbox and sent as an
// ImageBitmap. Its box has the picture's shape from the start, so nothing moves when it lands.
import type { Signal } from "@preact/signals";
import type { FunctionComponent } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import type { KitNode } from "../sandbox/protocol";

export interface CanvasPictureProps {
  node: Extract<KitNode, { type: "canvas" }>;
  picture: Signal<ImageBitmap | null>;
}

export const CanvasPicture: FunctionComponent<CanvasPictureProps> = ({ node, picture }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const bitmap = picture.value;

  useLayoutEffect(() => {
    const element = canvas.current;
    if (!element || !bitmap) {
      return;
    }
    element.width = bitmap.width;
    element.height = bitmap.height;
    element.getContext("2d")?.drawImage(bitmap, 0, 0);
  }, [bitmap]);

  return (
    <canvas
      ref={canvas}
      class="kit-canvas"
      role="img"
      aria-label={node.alt}
      style={{ aspectRatio: `${node.width} / ${node.height}`, maxWidth: `${node.width}px` }}
    />
  );
};

if (import.meta.env.MODE === "development") {
  CanvasPicture.displayName = "CanvasPicture";
}
