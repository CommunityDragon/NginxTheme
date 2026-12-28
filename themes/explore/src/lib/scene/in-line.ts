// Keeps downloads that matter less from crowding out the others.
import type { Downloads } from "./downloads.ts";

/** the same downloads with only so many on their way at once: the others wait in line */
export function inLine(downloads: Downloads, atOnce: number): Downloads {
  const waiting: (() => void)[] = [];
  let busy = 0;
  const bytes = async (url: string, size?: number) => {
    if (busy >= atOnce) {
      await new Promise<void>((resolve) => waiting.push(resolve));
    } else {
      busy += 1;
    }
    try {
      return await downloads.bytes(url, size);
    } finally {
      const next = waiting.shift();
      if (next) {
        // it takes this one's turn
        next();
      } else {
        busy -= 1;
      }
    }
  };
  return { ...downloads, bytes };
}
