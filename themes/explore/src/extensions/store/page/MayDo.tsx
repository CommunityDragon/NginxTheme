// What an extension may do, in plain words: what it asked for, and on its own page also what every
// one can and none can.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { KitIcon } from "../kit/KitIcon";
import type { Permission } from "../sandbox/protocol";

export interface MayDoProps {
  t: Translate;
  permissions: Permission[];
  hosts: string[];
  /** with what every extension can see, and what none can */
  isWhole?: boolean;
}

export const MayDo: FunctionComponent<MayDoProps> = ({ t, permissions, hosts, isWhole }) => (
  <ul class="store-may">
    {isWhole && <Point icon="check" text={t("may.always")} />}
    {permissions.map((permission) => (
      <Point key={permission} icon="check" text={t(`may.${permission}`)} />
    ))}
    {hosts.map((host) => (
      <Point key={host} icon="globe" text={t("may.host", { host: host.replace("https://", "") })} />
    ))}
    {isWhole && <Point icon="x" text={t("may.never")} />}
  </ul>
);

const Point: FunctionComponent<{ icon: string; text: string }> = ({ icon, text }) => (
  <li>
    <KitIcon name={icon} class="sm" />
    <span>{text}</span>
  </li>
);

if (import.meta.env.MODE === "development") {
  MayDo.displayName = "MayDo";
  Point.displayName = "MayDoPoint";
}
