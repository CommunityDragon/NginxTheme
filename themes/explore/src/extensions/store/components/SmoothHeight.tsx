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
  const latest = useRef(onHeight);
  latest.current = onHeight;

  useLayoutEffect(() => {
    const outer = box.current as HTMLDivElement;
    const inner = content.current as HTMLDivElement;
    let before = Math.max(reserved, inner.offsetHeight);
    const observer = new ResizeObserver(() => {
      const height = inner.offsetHeight;
      latest.current?.(height);
      const now = Math.max(outer.offsetHeight, height);
      const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!isStill && Math.abs(now - before) > 1) {
        const keyframes = [
          { height: `${before}px`, overflow: "clip" },
          { height: `${now}px`, overflow: "clip" },
        ];
        outer.animate(keyframes, { duration: DURATION_MS, easing: "ease-out" });
      }
      before = now;
    });
    observer.observe(inner);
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
