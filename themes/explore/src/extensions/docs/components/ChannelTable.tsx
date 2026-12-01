// The article's table of patch channels.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";

/** ChannelTable's props */
export interface ChannelTableProps {
  /** the extension's strings */
  t: Translate;
}

/** the patch folders at the top of raw: the moving channels and a fixed patch */
export const ChannelTable: FunctionComponent<ChannelTableProps> = ({ t }) => (
  <table>
    <thead>
      <tr>
        <th>{t("th_folder")}</th>
        <th>{t("th_what")}</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>
          <code>latest/</code>
        </td>
        <td>{t("latest")}</td>
      </tr>
      <tr>
        <td>
          <code>pbe/</code>
        </td>
        <td>{t("pbe")}</td>
      </tr>
      <tr>
        <td>
          <code>16.23/</code>
        </td>
        <td>{t("fixed")}</td>
      </tr>
    </tbody>
  </table>
);

if (import.meta.env.MODE === "development") {
  ChannelTable.displayName = "ChannelTable";
}
