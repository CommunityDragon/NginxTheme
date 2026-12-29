// The game's own code of a team: a button that copies it, or on an empty board one that reads it from
// the clipboard. A code that somebody pastes on the page (Ctrl+V) fills the board too.
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { t } from "../../../api";
import { readTeamCode, teamCode } from "../../../lib/tft-team";
import type { PlannerData, Unit } from "../../../workers/tftplan/protocol";

/** TeamCode's props */
export interface TeamCodeProps {
  /** the team's unit keys, in order */
  team: string[];
  /** every unit by key */
  unitsByKey: Map<string, Unit>;
  /** the set's units */
  data: PlannerData;
  /** puts a team on the board */
  onTeam: (keys: string[]) => void;
  /** shows a short message (what is wrong with a code) */
  toast: (message: string) => void;
}

/** the button under the board that copies or pastes the team's code */
export const TeamCode: FunctionComponent<TeamCodeProps> = (props) => {
  const { team, unitsByKey, data, onTeam, toast } = props;
  const [copied, setCopied] = useState(false);

  const fill = (code: string) => {
    const read = readTeamCode(code);
    const keys = data.u.filter((unit) => unit[5] && read?.numbers.includes(unit[5]));
    if (read && read.set !== data.set) {
      toast(t("tftplan.codeSet", { n: data.set }));
    } else if (keys.length) {
      onTeam(keys.map((unit) => unit[0]));
    } else {
      toast(t("tftplan.codeBad"));
    }
  };

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const text = event.clipboardData?.getData("text") || "";
      if (readTeamCode(text) && !(event.target as Element).closest?.("input, textarea")) {
        fill(text);
      }
    };
    addEventListener("paste", onPaste);
    return () => removeEventListener("paste", onPaste);
  }, [data, onTeam]);

  // a browser that does not let the page read the clipboard gives nothing
  const paste = async () => fill((await navigator.clipboard?.readText?.().catch(() => "")) || "");

  const copy = () => {
    const numbers = team.map((key) => unitsByKey.get(key)?.[5] || 0);
    navigator.clipboard?.writeText(teamCode(numbers, data.set)).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      },
      () => {},
    );
  };

  const label = copied ? "list.copied" : "tftplan.codeCopy";
  return (
    <button type="button" class="btn team-code" onClick={team.length ? copy : paste}>
      {t(team.length ? label : "tftplan.codePaste")}
    </button>
  );
};

if (import.meta.env.MODE === "development") {
  TeamCode.displayName = "TeamCode";
}
