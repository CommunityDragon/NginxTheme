// Preact markup as a DocumentFragment, for code that builds the DOM by hand.
import { type ComponentChildren, render } from "preact";

/** children rendered into a DocumentFragment, for markup spliced in by hand: no Preact root owns
 *  it, so nothing is ever re-rendered in place */
export const fragment = (children: ComponentChildren) => {
  const documentFragment = document.createDocumentFragment();
  render(children, documentFragment);
  return documentFragment;
};
