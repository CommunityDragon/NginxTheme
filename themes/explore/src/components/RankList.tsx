// A list with a number per rank of an ability, or per star of a champion, in the middle of a text.
import type { FunctionComponent } from "preact";
import { ranksIn } from "../lib/game-text";

/** RankList's props */
export interface RankListProps {
  text: string;
  /** how many numbers a list has; none for a text to leave as it is */
  ranks?: number;
  /** the picked one, from 1 */
  rank?: number;
  /** the text is a number and nothing else, which stands out of the words around it */
  isNumber?: boolean;
}

/** shows which of its numbers counts */
export const RankList: FunctionComponent<RankListProps> = ({ text, ranks, rank, isNumber }) => {
  const found = ranks ? ranksIn(text, ranks) : undefined;
  if (!found) {
    return isNumber ? <span class="num">{text}</span> : <>{text}</>;
  }
  const { before, numbers, after } = found;
  return (
    <>
      {before}
      <span class="rank-list num">
        {numbers.map((number, index) => {
          const slash = index > 0 && "/";
          const isPicked = index + 1 === rank;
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
};

if (import.meta.env.MODE === "development") {
  RankList.displayName = "RankList";
}
