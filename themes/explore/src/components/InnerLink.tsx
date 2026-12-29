// A link to another page of the same view, which shows it itself: it opens in a new tab like any link, and
// without loading the site anew on a plain click.
import type { ComponentChildren, FunctionComponent } from "preact";

/** InnerLink's props */
export interface InnerLinkProps extends InnerLinkLook {
  href: string;
  onPick: () => void;
}

/** what a link looks like, wherever it leads */
export interface InnerLinkLook {
  class?: string;
  title?: string;
  lang?: string;
  /** it is what shows now */
  isCurrent?: boolean;
  children: ComponentChildren;
}

/** calls onPick on a plain click, unless it is what shows already */
export const InnerLink: FunctionComponent<InnerLinkProps> = (props) => {
  const { href, onPick, class: className, title, lang, isCurrent, children } = props;
  return (
    <a
      class={className}
      href={href}
      title={title}
      lang={lang}
      aria-current={isCurrent ? "page" : undefined}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) {
          return;
        }
        e.preventDefault();
        if (!isCurrent) {
          onPick();
        }
      }}
    >
      {children}
    </a>
  );
};

if (import.meta.env.MODE === "development") {
  InnerLink.displayName = "InnerLink";
}
