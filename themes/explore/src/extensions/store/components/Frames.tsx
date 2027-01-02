// The sandboxes: one hidden frame for each added extension that runs. `sandbox="allow-scripts"`
// alone gives it an origin of its own: no cookies, no storage, no way to this page, to another
// tab, to a popup or a form. In it a worker runs the extension's code (the extensions repo,
// sdk/frame.html), so an endless loop there does not hold up this page either.
import type { FunctionComponent } from "preact";
import { sessions } from "../sandbox/running";

export const Frames: FunctionComponent = () => (
  <>
    {sessions.value
      .filter((session) => session.state.value !== "stopped")
      .map((session) => {
        const { id, version } = session.entry;
        return (
          <iframe
            key={`${session.host} ${id} ${version} ${session.isOwnPage}`}
            title={id}
            sandbox="allow-scripts"
            referrerpolicy="no-referrer"
            allow=""
            src={`${session.host}/x/${id}/${version}/frame.html`}
            hidden
            tabIndex={-1}
            onLoad={(event) => session.connectFrame(event.currentTarget)}
          />
        );
      })}
  </>
);

if (import.meta.env.MODE === "development") {
  Frames.displayName = "Frames";
}
