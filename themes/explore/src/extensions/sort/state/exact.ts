// Exact sizes and dates by name, from the folder's JSON listing: the listing shows rounded sizes
// and minutes

/** a getter that fetches them once, on its first call */
export function exactValues() {
  let exact: Promise<Map<string, [number, number]> | null> | undefined;
  return () =>
    (exact ??= fetch(`/json${location.pathname}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((entries: { name: string; mtime?: string; size?: number }[] | null) => {
        if (!Array.isArray(entries)) return null;
        const byName = new Map<string, [number, number]>();
        for (const entry of entries)
          byName.set(entry.name, [entry.size ?? -1, Date.parse(entry.mtime || "") || 0]);
        return byName;
      })
      .catch(() => null));
}
