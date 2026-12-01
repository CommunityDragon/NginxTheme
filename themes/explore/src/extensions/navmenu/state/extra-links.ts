// master's navbar has six items per menu; two of them live here rather than in the shell because
// the critical path has no bytes left. Only the native-popover fallback shows five.

/** a link added to a menu: after its `after`-th link, in the shell's own markup (key: its i18n
 *  key, the title and description are the English text until i18n swaps them) */
interface ExtraLink {
  /** the menu's id */
  menu: string;
  after: number;
  href: string;
  icon: string;
  key: string;
  title: string;
  description: string;
}

const addLink = ({ menu, after, href, icon, key, title, description }: ExtraLink) => {
  const previous = document.getElementById(menu)?.querySelectorAll("a")[after];
  previous?.insertAdjacentHTML(
    "afterend",
    `<a href="${href}"><svg class=i><use href=#i-${icon} /></svg><span class=tx><span data-i=${key}.title>${title}</span><small data-i=${key}.description>${description}</small></span></a>`,
  );
};

/** Universe in Projects and Blog in Links, each after the second item */
export function addExtraLinks() {
  addLink({
    menu: "ppop",
    after: 1,
    href: "https://universe.communitydragon.org/events",
    icon: "folder",
    key: "navbar.projectsMenu.universe",
    title: "Universe",
    description: "Riot's event pages and assets, archived by year",
  });
  addLink({
    menu: "lpop",
    after: 1,
    href: "https://www.communitydragon.org/blog",
    icon: "globe",
    key: "navbar.linksMenu.blog",
    title: "Blog",
    description: "Our blog page regarding updates to CommunityDragon",
  });
}
