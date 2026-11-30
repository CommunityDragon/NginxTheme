// The page the blocks are on: its document, and where a link to a path opens

/** the document, in a name that minifies */
export const doc = document;

/** a file opens in its folder with the details panel on it; a folder opens itself */
export const openHref = (path: string) => {
  const cut = path.lastIndexOf("/") + 1;
  return path.endsWith("/") ? path : `${path.slice(0, cut)}#f=${path.slice(cut)}`;
};
