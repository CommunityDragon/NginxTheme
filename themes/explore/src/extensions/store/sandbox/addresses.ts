// The addresses an added extension may use: files only on our own file hosts, pages only on this
// site. Pure: the page's own address comes in as a parameter.

/** where the files are, besides the site the page is on */
const FILE_HOSTS = [
  "https://raw.communitydragon.org",
  "https://explore.communitydragon.org",
  "https://raw.communitydragon.cn",
  "https://explore.communitydragon.cn",
];

/** a picture inside a message: these kinds only, none of which can hold a script */
const DATA_PICTURE = /^data:image\/(?:png|jpeg|webp|gif);base64,[a-z\d+/=]+$/i;
/** characters of such a picture: 1 MB as base64 */
const DATA_PICTURE_LENGTH = 1_400_000;

/** the address, read as a link on the page at `pageUrl`; null when it is not http(s) */
function parse(url: string, pageUrl: string): URL | null {
  try {
    const address = new URL(url, pageUrl);
    const isWeb = address.protocol === "https:" || address.protocol === "http:";
    // a name and password in an address is only ever a trick
    return isWeb && address.username === "" && address.password === "" ? address : null;
  } catch {
    return null;
  }
}

/** a file on one of our file hosts, as a full address; null for any other */
export function fileAddress(url: string, pageUrl: string): string | null {
  const address = parse(url, pageUrl);
  if (address === null) {
    return null;
  }
  const isOurs = address.origin === new URL(pageUrl).origin || FILE_HOSTS.includes(address.origin);
  return isOurs ? address.href : null;
}

/** Where a link may lead: a page or a file of ours. A page of this site comes back as a path, so
 *  the page can keep it in its own edition (/cn/); everything else as a full address. Null for any
 *  other */
export function linkAddress(url: string, pageUrl: string): string | null {
  const href = fileAddress(url, pageUrl);
  if (href === null) {
    return null;
  }
  const address = new URL(href);
  const isPageHere = address.origin === new URL(pageUrl).origin && address.pathname.endsWith("/");
  return isPageHere ? address.pathname + address.search + address.hash : href;
}

/** what an image node may show: one of our files, or a small picture inside the message */
export function pictureSource(source: string, pageUrl: string): string | null {
  if (source.startsWith("data:")) {
    return source.length <= DATA_PICTURE_LENGTH && DATA_PICTURE.test(source) ? source : null;
  }
  return fileAddress(source, pageUrl);
}
