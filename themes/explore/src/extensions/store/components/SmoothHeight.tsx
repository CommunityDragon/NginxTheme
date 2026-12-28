// A box whose height follows its content smoothly: what is under it slides instead of jumping.
import type { ComponentChildren, FunctionComponent } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";

export interface SmoothHeightProps {
  children: ComponentChildren;
  /** px kept while the content is still on its way */
  reserved?: number;
  /** told the content's height after each change */
  onHeight?: (height: number) => void;
}

const DURATION_MS = 200;

export const SmoothHeight: FunctionComponent<SmoothHeightProps> = ({
  children,
  reserved = 0,
  onHeight,
}) => {
  const box = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  /** the box's height as it was last seen */
  const before = useRef<number>();
  const slide = () => {
    const outer = box.current as HTMLDivElement;
    const height = (content.current as HTMLDivElement).offsetHeight;
    const now = Math.max(reserved, height);
    const from = before.current ?? now;
    before.current = now;
    const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!isStill && Math.abs(now - from) > 1) {
      const keyframes = [
        { height: `${from}px`, overflow: "clip" },
        { height: `${now}px`, overflow: "clip" },
      ];
      outer.animate(keyframes, { duration: DURATION_MS, easing: "ease-out" });
    }
    onHeight?.(height);
  };
  const latest = useRef(slide);
  latest.current = slide;

  // after each drawing, before it is on the screen: the new height is never seen without the slide
  useLayoutEffect(slide);
  // and for what changes by itself, such as a picture that came in
  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => latest.current());
    observer.observe(content.current as HTMLDivElement);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} style={{ minHeight: `${reserved}px` }}>
      {/* flow-root: the margin of what is in it counts as its height */}
      <div ref={content} style={{ display: "flow-root" }}>
        {children}
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  SmoothHeight.displayName = "SmoothHeight";
}
