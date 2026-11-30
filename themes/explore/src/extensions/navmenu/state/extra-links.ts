// master's navbar has six items per menu; two of them live here rather than in the shell because
// the critical path has no bytes left. Only the native-popover fallback shows five.

const addLink = (
  id: string,
  after: number,
  href: string,
  icon: string,
  key: string,
  title: string,
  description: string,
) => {
  const previous = document.getElementById(id)?.querySelectorAll("a")[after];
  previous?.insertAdjacentHTML(
    "afterend",
    `<a href="${href}"><svg class=i><use href=#i-${icon} /></svg><span class=tx><span data-i=${key}.title>${title}</span><small data-i=${key}.description>${description}</small></span></a>`,
  );
};

/** Universe in Projects and Blog in Links, each after the second item */
export function addExtraLinks() {
  addLink(
    "ppop",
    1,
    "https://universe.communitydragon.org/events",
    "folder",
    "navbar.projectsMenu.universe",
    "Universe",
    "Riot's event pages and assets, archived by year",
  );
  addLink(
    "lpop",
    1,
    "https://www.communitydragon.org/blog",
    "globe",
    "navbar.linksMenu.blog",
    "Blog",
    "Our blog page regarding updates to CommunityDragon",
  );
}
