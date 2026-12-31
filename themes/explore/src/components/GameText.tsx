// A text of the game in its colours. The numbers in it, the words between its tags and the names of other
// things are drawn by the view that shows it.
import { type ComponentChildren, Fragment, type FunctionComponent } from "preact";
import { useMemo } from "preact/hooks";
import { type Piece, readMarkup, type Tagged, textOf, VARIABLE } from "../lib/game-text";

/** GameText's props */
export interface GameTextProps extends Drawing {
  /** the text with the game's tags, and <number> around each number */
  markup: string;
  lang?: string;
  /** why a number is missing, said under a text that has a "?" for one */
  onlyInGame?: string;
}

/** how a view draws what is in a text */
interface Drawing {
  /** a <number> */
  number: (piece: Tagged) => ComponentChildren;
  /** text without tags; it can have a list of numbers in it */
  words: (text: string) => ComponentChildren;
  /** a tag that says what it is `of`, with what is inside of it: a link to a card */
  name?: (piece: Tagged, inside: ComponentChildren) => ComponentChildren;
}

/** the text as one block */
export const GameText: FunctionComponent<GameTextProps> = (props) => {
  const { markup, lang, onlyInGame, words, ...drawing } = props;
  const pieces = useMemo(() => readMarkup(markup), [markup]);
  const isMissingOne = onlyInGame !== undefined && VARIABLE.test(markup);
  return (
    <div class="game-text" lang={lang}>
      <Pieces
        pieces={pieces}
        words={isMissingOne ? (text) => withUnknown(text, words) : words}
        {...drawing}
      />
      {isMissingOne && (
        <p class="game-text__note" lang={window.CD.lang}>
          <Unknown /> {onlyInGame}
        </p>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  GameText.displayName = "GameText";
}

/** what the game colours, by its tags */
const LOOKS: Record<string, string> = {
  magicdamage: "is-magic",
  scaleap: "is-magic",
  scalemr: "is-magic",
  magicpen: "is-magic",
  physicaldamage: "is-physical",
  scalead: "is-physical",
  scalelethality: "is-physical",
  armorpen: "is-physical",
  truedamage: "is-true",
  healing: "is-healing",
  scalehealth: "is-healing",
  health: "is-healing",
  lifesteal: "is-healing",
  omnivamp: "is-healing",
  shield: "is-shield",
  scalearmor: "is-shield",
  scalemana: "is-mana",
  energy: "is-mana",
  speed: "is-speed",
  attackspeed: "is-speed",
  gold: "is-speed",
  status: "is-status",
  keywordstealth: "is-status",
  danger: "is-status",
  keywordmajor: "is-name",
  keyword: "is-name",
  spellname: "is-name",
  passive: "is-name",
  active: "is-name",
  spellpassive: "is-name",
  spellactive: "is-name",
  recast: "is-name",
  toggle: "is-name",
  charge: "is-name",
  release: "is-name",
  tap: "is-name",
  hold: "is-name",
  evolve: "is-name",
  onhit: "is-name",
  attention: "is-name",
  jadeunique: "is-name",
  raritylegendary: "is-name",
  raritymythic: "is-name",
  specialrules: "is-name",
  tftbold: "is-name",
  tftkeyword: "is-name",
  tftradiantitembonus: "is-name",
  b: "is-name",
  rules: "is-aside",
  flavortext: "is-aside",
  i: "is-aside",
};

function Pieces({ pieces, ...drawing }: Drawing & { pieces: Piece[] }) {
  return pieces.map((piece, index) => (
    <Fragment key={`${index}`}>
      {typeof piece === "string" ? drawing.words(piece) : <Tag piece={piece} {...drawing} />}
    </Fragment>
  ));
}

function Tag({ piece, ...drawing }: Drawing & { piece: Tagged }) {
  const { tag, children } = piece;
  if (tag === "br" || tag === "hr") {
    return <br />;
  }
  if (piece.number) {
    return <>{drawing.number(piece)}</>;
  }
  const inside = <Pieces pieces={children} {...drawing} />;
  if (piece.of && drawing.name) {
    return <>{drawing.name(piece, inside)}</>;
  }
  if (tag === "li") {
    // the game has empty ones, to keep room for what it draws itself
    return textOf(children).trim() ? <span class="game-text__point">{inside}</span> : null;
  }
  return LOOKS[tag] ? <span class={LOOKS[tag]}>{inside}</span> : inside;
}

const Unknown = () => <span class="game-text__unknown">?</span>;

/** text with a "?" for each number that only a running match knows */
const withUnknown = (text: string, words: Drawing["words"]) =>
  text
    .split(VARIABLE)
    .map((part, index) => (
      <Fragment key={`${index}`}>{VARIABLE.test(part) ? <Unknown /> : words(part)}</Fragment>
    ));
