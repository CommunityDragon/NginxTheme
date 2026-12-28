// The mark on an extension that runs in developer mode, so nobody takes it for one from the list.
import type { FunctionComponent } from "preact";
import type { PageExt } from "../../../api";
import type { Session } from "../sandbox/session";
import { storePageUrl } from "../state/address";

export interface TestMarkProps {
  ext: PageExt;
  session: Session;
}

export const TestMark: FunctionComponent<TestMarkProps> = ({ ext, session }) =>
  session.isDev ? (
    <a class="kit-badge is-warn" href={storePageUrl({ show: "dev" })} title={ext.t("dev.title")}>
      {ext.t("dev.mark")}
    </a>
  ) : null;

if (import.meta.env.MODE === "development") {
  TestMark.displayName = "TestMark";
}
