// What the Recent list calls a folder: its last segment, and what tells two of one name apart.

/** the path's last segment, or with fromEnd = 2 the one above it, and so on */
export const segment = (path: string, fromEnd = 1) => {
  const parts = path.replace(/\/$/, "").split("/");
  const part = parts[parts.length - fromEnd] || "";
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
};

/** what tells two folders of one name apart ("" when the name is unique in the list): the
 *  nearest folder above that differs, dimmed. /lor/latest/ and /2xko/latest/ read "lor/latest" and
 *  "2xko/latest"; when the parents match too, the first folder up that differs leads:
 *  "pbe/…/global" beside "latest/…/global" */
export const twin = (path: string, list: string[]) => {
  const sameName = list.filter((other) => other !== path && segment(other) === segment(path));
  if (!sameName.length) {
    return "";
  }
  const depth = path.replace(/\/$/, "").split("/").length;
  for (let k = 2; k < depth; k++) {
    if (sameName.every((other) => segment(other, k) !== segment(path, k))) {
      return `${segment(path, k)}/${k > 2 ? "…/" : ""}`;
    }
  }
  return `${segment(path, 2)}/`;
};
