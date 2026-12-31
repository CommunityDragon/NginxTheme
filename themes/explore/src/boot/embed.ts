// A frame on somebody else's page: ?view=model&embed=1 shows a 3D view with nothing but its stage. The server sends
// every folder the same page, so it ends here, before its body: this one stays empty until the frame is on the screen,
// and src/embed fills it. Of the site itself nothing is loaded.
import { fullPageOf, isEmbedAsked, readEmbedWords } from "../lib/embed-address";
import { doc, html } from "./dom";
import { searchParams } from "./route";

const asked = searchParams.get("view") || "";

/** the view in the frame, "" on every page of the site */
export const embeddedView =
  isEmbedAsked(searchParams) && __EMBED__.views.includes(asked) ? asked : "";

/** the language that the address asks for, "" for none */
export const embedLanguage = embeddedView && readEmbedWords(searchParams).lang;

if (embeddedView) {
  // A browser draws nothing before it has read a body itself. The rest of the usual page becomes one hidden text in it,
  // which src/embed throws away. stop() would end the page sooner, but a frame that was stopped never tells the page
  // around it that it has loaded.
  doc.write("<body><plaintext hidden>");
}

export function startEmbed() {
  const { background } = readEmbedWords(searchParams);
  const page = fullPageOf(location.origin + location.pathname + location.search);
  html.className = "js dark embed";
  html.style.cssText = `height:100%;background:${background ? background.replace(/^(?!t)/, "#") : "radial-gradient(80% 60% at 50% 42%,#2b2d35,#17181c)"};--logo:url(${__EMBED__.logo})`;
  if (background === "transparent") {
    // a browser puts a sheet under a page whose scheme is not that of the frame (lib/embed-address)
    html.style.colorScheme = "light";
  }

  doc.querySelector<HTMLMetaElement>("meta[name=robots]")?.setAttribute("content", "noindex");
  add("link", { rel: "canonical", href: page }, doc.head);

  new IntersectionObserver((entries, observer) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      observer.disconnect();
      add("link", { rel: "stylesheet", href: __EMBED__.styles }, doc.head);
      add("script", { type: "module", src: __EMBED__.script }, doc.head).onerror = () => {
        const link = { href: page, target: "_blank", rel: "noopener", style: "color:#fff" };
        add("a", link, doc.body).textContent = "CommunityDragon";
      };
    }
  }).observe(html);
}

function add<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  attributes: Record<string, string>,
  parent: HTMLElement,
) {
  const element = doc.createElement(tag);
  for (const name in attributes) {
    element.setAttribute(name, attributes[name]);
  }
  return parent.appendChild(element);
}
