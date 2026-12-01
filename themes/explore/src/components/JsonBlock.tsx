// A highlighted JSON block. The highlighter returns markup, so a 200 KB object is one innerHTML,
// not tens of thousands of nodes for Preact to diff.
import type { FunctionComponent } from "preact";
import { highlightJson } from "../lib/json-highlight";

/** JsonBlock's props */
export interface JsonBlockProps {
  /** the JSON text */
  src: string;
}

/** a <pre class="json-block"> of highlighted JSON */
export const JsonBlock: FunctionComponent<JsonBlockProps> = ({ src }) => (
  <pre class="json-block" dangerouslySetInnerHTML={{ __html: highlightJson(src) }} />
);

if (import.meta.env.MODE === "development") {
  JsonBlock.displayName = "JsonBlock";
}
