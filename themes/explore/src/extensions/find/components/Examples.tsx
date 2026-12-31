// What to try: some words, and beside them pictures that they find, each of which finds others like it.
import type { FunctionComponent } from "preact";
import { useEffect } from "preact/hooks";
import { InnerLink } from "../../../components/InnerLink";
import { splitPath } from "../../../lib/file-url";
import type { Question } from "../state/address";
import { PICTURES_EACH } from "../state/examples";
import { nameOf, smallOf } from "../state/pictures";
import type { FoundPicture } from "../state/service";
import type { FindProps } from "./FindView";

const PLACES = Array.from({ length: PICTURES_EACH }, (_, place) => place);

/** as high before the pictures are there, and without them */
export const Examples: FunctionComponent<FindProps> = ({ t, finder }) => {
  const { examples, linkTo, open } = finder;
  const game = finder.game.value;
  useEffect(() => {
    examples.load(game);
  }, [game]);

  return (
    <section class="numbers-group">
      <h3>{t("try")}</h3>
      <ul class="find-examples">
        {examples.words.map((words) => {
          const question: Question = { kind: "words", words };
          const pictures = examples.pictures.value[words];
          return (
            <li key={words}>
              <InnerLink class="chip" href={linkTo(question)} onPick={() => open(question)}>
                {words}
              </InnerLink>
              <span class="find-examples__pictures" aria-busy={pictures === undefined}>
                {PLACES.map((place) => (
                  <Example key={place} finder={finder} picture={pictures?.[place]} />
                ))}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  Examples.displayName = "Examples";
}

function Example({ finder, picture }: Pick<FindProps, "finder"> & { picture?: FoundPicture }) {
  if (!picture) {
    return <span class="find-example" />;
  }
  const question: Question = { kind: "like", like: nameOf(picture) };
  return (
    <InnerLink
      class="find-example is-checked"
      href={finder.linkTo(question)}
      title={splitPath(picture.path).name}
      onPick={() => finder.open(question)}
    >
      <img src={smallOf(picture, 160)} alt="" decoding="async" />
    </InnerLink>
  );
}
