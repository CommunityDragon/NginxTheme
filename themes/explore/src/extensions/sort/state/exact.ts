// Exact sizes and dates by name, from the folder's JSON listing: the listing shows rounded sizes
// and minutes

/** a getter that fetches them once, on its first call */
export function exactValues() {
  let exact: Promise<Map<string, [number, number]> | null> | undefined;
  return () =>
    (exact ??= fetch(`/json${location.pathname}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((a: { name: string; mtime?: string; size?: number }[] | null) => {
        if (!Array.isArray(a)) return null;
        const m = new Map<string, [number, number]>();
        for (const x of a) m.set(x.name, [x.size ?? -1, Date.parse(x.mtime || "") || 0]);
        return m;
      })
      .catch(() => null));
}
