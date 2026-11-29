// What the Recent list calls a folder: its last segment, and what tells two of one name apart

/** the last segment, or with i=2 the one above it */
export const segment = (p: string, i = 1) => {
  const a = p.replace(/\/$/, "").split("/");
  const s = a[a.length - i] || "";
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

// two folders of one name are told apart by the nearest folder above that differs, dimmed:
// /lor/latest/ and /2xko/latest/ read "lor/latest" and "2xko/latest"; when the parents match too,
// the first folder up that differs leads: "pbe/…/global" beside "latest/…/global"
export const twin = (p: string, list: string[]) => {
  const o = list.filter((q) => q !== p && segment(q) === segment(p));
  if (!o.length) return "";
  const n = p.replace(/\/$/, "").split("/").length;
  for (let k = 2; k < n; k++)
    if (o.every((q) => segment(q, k) !== segment(p, k)))
      return `${segment(p, k)}/${k > 2 ? "…/" : ""}`;
  return `${segment(p, 2)}/`;
};
