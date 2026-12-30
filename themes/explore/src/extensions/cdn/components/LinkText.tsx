// A link with its parts: those that can be something else are underlined, and open the browser's own list.
import { Fragment, type FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { languageName } from "../../../lib/language-name";
import { type Piece, piecesOf } from "../state/link-text";
import type { ShortLinksState } from "../state/short-links";
import type { ThingLink } from "../state/thing-links";

/** LinkText's props */
export interface LinkTextProps {
  t: Translate;
  state: ShortLinksState;
  one: ThingLink;
}

/** what a part can be */
interface Choice {
  id: string;
  name: string;
}

/** a part of the link with all that it can be */
interface Choices {
  label: string;
  picked: string;
  choices: Choice[];
  onPick: (id: string) => void;
}

const FIXED = "fixed";

/** "latest", or the number that shows now */
function versionChoices({ t, state }: LinkTextProps): Choices {
  const { channel, versionInUse, picked, change } = state;
  const number = versionInUse.value;
  const hasNumber = number !== "" && number !== channel;
  return {
    label: t("version"),
    picked: picked.value.isFixed ? FIXED : "",
    choices: [
      { id: "", name: t(`version_${channel === "pbe" ? "pbe" : "latest"}`, { version: channel }) },
      ...(hasNumber ? [{ id: FIXED, name: t("version_fixed", { version: number }) }] : []),
    ],
    onPick: (id) => change({ isFixed: id === FIXED }),
  };
}

/** all that a part of this link can be; one choice is none */
function choicesOf(props: LinkTextProps, part: string): Choices {
  const { t, state, one } = props;
  const { link } = one;
  if (part === "version") {
    return versionChoices(props);
  }

  if (link.kind === state.shown.value?.kind && part === link.parts[0].name) {
    return {
      label: t("name_or_id"),
      picked: state.nameInLinks.value?.form ?? "",
      choices: state.names.value.map(({ text, form }) => ({ id: form, name: text })),
      onPick: (form) => state.change({ form }),
    };
  }

  if (state.facts.kinds[state.picks.value.kind].variants?.part.includes(`{${part}}`)) {
    return {
      label: t("skin"),
      picked: one.values[part],
      choices: state.variants.value.map(({ id, name }) => ({ id, name: `${id} · ${name}` })),
      onPick: (variant) => state.change({ variant }),
    };
  }

  return {
    label: part,
    picked: one.key,
    choices: state.thingLinks.value
      .filter((other) => other.link === link)
      .map(({ key, values, about }) => ({
        id: key,
        name: about ? `${values[part]} · ${about}` : values[part],
      })),
    onPick: (key) => state.change({ link: key }),
  };
}

/** the whole address, as it is copied */
export const LinkText: FunctionComponent<LinkTextProps> = (props) => {
  const { t, state, one } = props;
  const { language } = state.picked.value;
  const isSpoken = one.link.languages.includes(language);
  return (
    <p class="link-text">
      <span class="link-text__host">{state.host}/</span>
      <span class="link-text__path">
        {piecesOf(state.start.value, one.link, state.valuesOf(one)).map((piece, index) => (
          <Fragment key={piece.part ?? index}>
            {index > 0 && <span class="link-text__slash">/</span>}
            {/* a long link goes on in the next line after a slash */}
            {index > 0 && <wbr />}
            <PieceText {...props} piece={piece} />
          </Fragment>
        ))}
        {isSpoken && (
          <>
            ?lang=
            <PieceSelect text={language} {...languageChoices(t, state, one)} />
          </>
        )}
      </span>
    </p>
  );
};

if (import.meta.env.MODE === "development") {
  LinkText.displayName = "LinkText";
}

/** the languages of what the link leads to, by their own names */
export const languageChoices = (t: Translate, state: ShortLinksState, one: ThingLink): Choices => ({
  label: t("language"),
  picked: one.link.languages.includes(state.picked.value.language)
    ? state.picked.value.language
    : "",
  choices: one.link.languages.map((id) => ({ id, name: languageName(id) })),
  onPick: (language) => state.change({ language }),
});

function PieceText({ piece, ...props }: LinkTextProps & { piece: Piece }) {
  const { text, part } = piece;
  const choices = part && choicesOf(props, part);
  return choices && choices.choices.length > 1 ? (
    <PieceSelect text={text} {...choices} />
  ) : (
    <>{text}</>
  );
}

function PieceSelect({ text, label, picked, choices, onPick }: Choices & { text: string }) {
  return (
    <span class="link-text__part">
      {text}
      <select
        aria-label={label}
        title={label}
        value={picked}
        onChange={(e) => onPick(e.currentTarget.value)}
      >
        {choices.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </span>
  );
}
