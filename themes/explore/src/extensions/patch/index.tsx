// The patch crumb's popover: the same folder in the other channel, recent patches (from the feed
// extension's cache, cd.feed) and All patches. Filled on every open; if the first press already
// opened it before this chunk arrived, it is filled at mount.
//
// mount() sets up, in order:
// 1. marks the popover (data-m), so a second mount does nothing;
// 2. fills it on every open (beforetoggle);
// 3. fills it now when it is already open.
import type { Ctx } from "../../core/ext/api";

/** fills the patch popover, now and on every open */
export default function mount({ CD }: Ctx) {
  const doc = document;
  const byId = (id: string) => doc.getElementById(id);
  const popover = byId("patchpop");
  if (!popover || popover.dataset.m) return;
  popover.dataset.m = "1";
  const fill = () => {
    // under a game root (/lol/latest/…) the channel is the second segment
    const channelIndex = CD.gameRoot ? 1 : 0;
    const root = `/${CD.gameRoot || "lol"}`;
    const rest = CD.segments
      .slice(channelIndex + 1)
      .map(encodeURIComponent)
      .join("/");
    const subPath = rest ? `${rest}/` : "";
    const link = (anchor: HTMLAnchorElement, channel: string) => {
      anchor.href = `${root}/${channel}/${subPath}`;
      anchor.classList.toggle("on", channel === CD.segments[channelIndex]);
    };
    for (const anchor of popover.querySelectorAll<HTMLAnchorElement>("[data-pc]"))
      link(anchor, anchor.dataset.pc as string);
    const all = popover.querySelector<HTMLAnchorElement>("[data-all]");
    if (all) all.href = `${root}/`;
    // recent patch folders and their release dates, cached by the feed extension on the home page
    let recentPatches: [string, number][] = [];
    try {
      recentPatches = (JSON.parse(CD.getStored("cd.feed") || "{}").p || []).filter(
        (patchEntry: [string, number]) => /^\d+\.\d+$/.test(patchEntry[0]),
      );
    } catch {}
    const box = byId("ppRecent");
    // the feed's patches are League's
    if (!box || !recentPatches.length || CD.game !== "lol") return;
    const makeElement = (tag: string, className: string, text = "") => {
      const element = doc.createElement(tag);
      element.className = className;
      element.textContent = text;
      return element;
    };
    box.replaceChildren(
      makeElement("div", "gap"),
      makeElement("div", "popover-menu__label", CD.t("land.recent", "Recent updates")),
      ...recentPatches.slice(0, 4).map(([patch, releasedAt]) => {
        const anchor = makeElement("a", "") as HTMLAnchorElement;
        link(anchor, patch);
        anchor.append(
          makeElement("span", "tx", patch),
          makeElement(
            "span",
            "v",
            new Date(releasedAt)
              .toLocaleDateString(CD.lang === "en" ? "en-GB" : CD.lang, {
                day: "numeric",
                month: "short",
              })
              .replace(/\bSept\b(?!\.)/, "Sep"),
          ),
        );
        return anchor;
      }),
      makeElement("div", "gap"),
    );
  };
  popover.addEventListener("beforetoggle", (e) => {
    if ((e as ToggleEvent).newState === "open") fill();
  });
  if (popover.matches(":popover-open")) fill();
}
