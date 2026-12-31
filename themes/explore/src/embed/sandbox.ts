// A page may put the frame in a sandbox (<iframe sandbox="allow-scripts">). Then it has no origin, and no browser
// starts a worker for it from a file of the site. It may start one from a script of its own, which loads that file.

export function startWorkersInSandbox(site = location.origin) {
  const { Worker: BrowserWorker } = window;
  window.Worker = class extends BrowserWorker {
    constructor(url: string | URL) {
      const code = loaderOf(new URL(url, site).href, site);
      // Chrome starts one there as a script, and not as a module; import() works in both
      super(URL.createObjectURL(new Blob([code], { type: "text/javascript" })));
    }
  };
}

/** The script. It has no address that a path of the site ("/lol/latest/…") could begin from, and it keeps what the
 *  page says before the file is there */
const loaderOf = (file: string, site: string) => `
const load = self.fetch;
self.fetch = (url, options) => load(typeof url === "string" ? new URL(url, ${JSON.stringify(site)}) : url, options);
const early = [];
const keep = ({ data }) => early.push(data);
addEventListener("message", keep);
import(${JSON.stringify(file)}).then(() => {
  removeEventListener("message", keep);
  for (const data of early) dispatchEvent(new MessageEvent("message", { data }));
}).catch(reportError);`;
