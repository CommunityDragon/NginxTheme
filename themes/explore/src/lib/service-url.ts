// The addresses of what the server makes of a game's files: its folders as JSON, small pictures, zips.

/** a service's address for a path of the site: ("json", "/lol/latest/") is "/json/lol/latest/" */
export const serviceUrl = (service: "json" | "zip" | `thumb/${number}`, path: string) =>
  `/${service}${path}`;
