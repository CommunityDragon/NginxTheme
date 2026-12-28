// The edition: the Chinese site (every page under /cn/, or a host of its own) or the global one.
// Both serve the same files; only the pages differ. The Chinese one is always zh-CN, links to KOOK
// instead of Discord and keeps its links under its base. The server strips the base before it looks
// for the folder, so everything below reads `pathname`, never location.pathname.
const CN_PATH = /^\/cn(?=\/|$)/;
const CN_HOST = /(^|\.)communitydragon\.cn$/;

/** what the address of every page here starts with: "/cn" under /cn/, "" elsewhere */
export const base = CN_PATH.test(location.pathname) ? "/cn" : "";
/** "cn" or "global" */
export const edition = base || CN_HOST.test(location.hostname) ? "cn" : "global";
/** the address without the base, still encoded: "/lol/latest/" for /cn/lol/latest/ */
export const pathname = location.pathname.slice(base.length) || "/";
