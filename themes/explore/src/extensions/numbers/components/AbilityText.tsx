// A text of the game about something here. With someone to work it out for, a number that goes by level or
// stats has what it comes to in front of its formula, and a list with a number per rank shows which.
import type { ComponentChildren, FunctionComponent } from "preact";
import { GameText, Words } from "../../../components/GameText";
import { RankList } from "../../../components/RankList";
import { written } from "../../../lib/amounts";
import type { Translate } from "../../../lib/dict";
import { type Tagged, textOf } from "../../../lib/game-text";
import { type Described, textLang } from "../state/files";
import { resultOf, type Wearer } from "../state/work-out";

/** AbilityText's props */
export interface AbilityTextProps {
  t: Translate;
  /** what it is about, with the numbers of the picked mode */
  thing: Described;
  /** for whom the numbers are worked out; without it they stay formulas */
  wearer?: Wearer;
}

/** the text as one block */
export const AbilityText: FunctionComponent<AbilityTextProps> = ({ t, thing, wearer }) => (
  <GameText
    markup={thing.markup ?? thing.description}
    lang={textLang}
    number={(piece) => <GameNumber piece={piece} thing={thing} wearer={wearer} />}
    words={(text) => (
      <Words text={text} onlyInGame={t("onlyInGame")}>
        {(part) => <RankList text={part} ranks={wearer?.ranks} rank={wearer?.rank} />}
      </Words>
    )}
  />
);

if (import.meta.env.MODE === "development") {
  AbilityText.displayName = "AbilityText";
}

function GameNumber({ piece, thing, wearer }: Omit<AbilityTextProps, "t"> & { piece: Tagged }) {
  const text = textOf(piece.children);
  const { of, times, unit } = piece.number ?? { of: "", times: 1, unit: "" };
  const result = wearer && resultOf(of, thing, wearer);
  if (result === undefined) {
    return <RankList text={text} ranks={wearer?.ranks} rank={wearer?.rank} isNumber />;
  }
  return (
    <Result value={`${written(result * times)}${unit}`}>
      <RankList text={text} ranks={wearer?.ranks} rank={wearer?.rank} />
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
