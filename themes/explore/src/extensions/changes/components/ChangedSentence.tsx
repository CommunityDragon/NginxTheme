// A sentence that changed: its different words marked, or both versions when it was written anew.
import type { FunctionComponent } from "preact";
import { TextDiff } from "../../../components/TextDiff";
import type { Translate } from "../../../lib/dict";
import { isRewritten } from "../state/rewritten";

/** ChangedSentence's props */
export interface ChangedSentenceProps {
  t: Translate;
  from: string;
  to: string;
  lang?: string;
}

/** both versions beside each other, or one under the other on a phone, as in the list of texts */
export const ChangedSentence: FunctionComponent<ChangedSentenceProps> = ({ t, from, to, lang }) => {
  if (!isRewritten(from, to)) {
    return <TextDiff from={from} to={to} lang={lang} />;
  }

  return (
    <div class="changes-text__sides">
      <Version title={t("before")} text={from} lang={lang} />
      <Version title={t("now")} text={to} lang={lang} />
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  ChangedSentence.displayName = "ChangedSentence";
}

const Version = ({ title, text, lang }: { title: string; text: string; lang?: string }) => (
  <div class="changes-text__side">
    <span class="changes-text__when">{title}</span>
    <p class="text-diff" lang={lang}>
      {text}
    </p>
  </div>
);
