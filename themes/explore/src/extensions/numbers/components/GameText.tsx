// A text of the game in its colours. With someone to work it out for, a number that goes by level or
// stats has what it comes to in front of its formula, and a list with a number per rank shows which.
import type { ComponentChildren, FunctionComponent } from "preact";
import { useMemo } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import { type Described, textLang } from "../state/files";
import { type Piece, readMarkup, type Tagged, textOf } from "../state/markup";
import { ranksIn } from "../state/names";
import { resultOf, type Wearer, written } from "../state/work-out";

/** GameText's props */
export interface GameTextProps {
  t: Translate;
  /** what it is about, with the numbers of the picked mode */
  thing: Described;
  /** for whom the numbers are worked out; without it they stay formulas */
  wearer?: Wearer;
}

/** the text as one block */
export const GameText: FunctionComponent<GameTextProps> = ({ t, thing, wearer }) => {
  const { markup, description } = thing;
  const pieces = useMemo(() => readMarkup(markup ?? description), [markup, description]);
  return (
    <div class="game-text" lang={textLang}>
      <Pieces t={t} pieces={pieces} thing={thing} wearer={wearer} />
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
  b: "is-name",
  rules: "is-aside",
  flavortext: "is-aside",
  i: "is-aside",
};

type PiecesProps = GameTextProps & { pieces: Piece[] };

function Pieces({ t, pieces, thing, wearer }: PiecesProps) {
  return pieces.map((piece, index) => {
    const key = `${index}`;
    if (typeof piece === "string") {
      return <Words key={key} t={t} text={piece} wearer={wearer} />;
    }
    return <Tag key={key} t={t} piece={piece} thing={thing} wearer={wearer} />;
  });
}

function Tag({ t, piece, thing, wearer }: GameTextProps & { piece: Tagged }) {
  const { tag, children, number } = piece;
  if (tag === "br" || tag === "hr") {
    return <br />;
  }
  if (number) {
    return <GameNumber piece={piece} thing={thing} wearer={wearer} />;
  }
  const inside = <Pieces t={t} pieces={children} thing={thing} wearer={wearer} />;
  if (tag === "li") {
    // the game has empty ones, to keep room for what it draws itself
    return textOf(children).trim() ? <span class="game-text__point">{inside}</span> : null;
  }
  return LOOKS[tag] ? <span class={LOOKS[tag]}>{inside}</span> : inside;
}

/** a number the game keeps to itself until a match runs: "@f1@" */
const ONLY_IN_GAME = /(@[^@\s]+@)/;

/** text without tags; a list per rank can be in it too */
function Words({ t, text, wearer }: { t: Translate; text: string; wearer?: Wearer }) {
  return text.split(ONLY_IN_GAME).map((part, index) => {
    const key = `${index}`;
    if (ONLY_IN_GAME.test(part)) {
      return (
        <abbr key={key} class="game-text__unknown" title={t("onlyInGame")}>
          ?
        </abbr>
      );
    }
    return <RankList key={key} text={part} wearer={wearer} />;
  });
}

function GameNumber({ piece, thing, wearer }: Omit<GameTextProps, "t"> & { piece: Tagged }) {
  const text = textOf(piece.children);
  const { of, times, unit } = piece.number ?? { of: "", times: 1, unit: "" };
  const result = wearer && resultOf(of, thing, wearer);
  if (result === undefined) {
    return <RankList text={text} wearer={wearer} isNumber />;
  }
  return (
    <Result value={`${written(result * times)}${unit}`}>
      <RankList text={text} wearer={wearer} />
    </Result>
  );
}

/** what something comes to, and the formula behind it */
export function Result({ value, children }: { value: string; children: ComponentChildren }) {
  return (
    <span class="result">
      <b class="num">{value}</b>
      <span class="result__formula">{children}</span>
    </span>
  );
}

/** RankList's props */
export interface RankListProps {
  text: string;
  wearer?: Wearer;
  /** the text is a number and nothing else, which stands out of the words around it */
  isNumber?: boolean;
}

/** a text whose list with a number per rank shows the one of the picked rank */
export function RankList({ text, wearer, isNumber }: RankListProps) {
  const found = wearer && ranksIn(text, wearer.ranks);
  if (!found) {
    return isNumber ? <span class="num">{text}</span> : text;
  }
  const { before, numbers, after } = found;
  return (
    <>
      {before}
      <span class="rank-list num">
        {numbers.map((number, index) => {
          const slash = index > 0 && "/";
          const isPicked = index + 1 === wearer.rank;
          return (
            <span key={`${index}`}>
              {slash}
              {isPicked ? <b>{number}</b> : number}
            </span>
          );
        })}
      </span>
      {after}
    </>
  );
}
