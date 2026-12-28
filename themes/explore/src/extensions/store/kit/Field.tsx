// The kit's fields: text, a choice, a switch and a file. What the visitor typed goes to the
// extension and comes back with its next tree; until then the field keeps what was typed, so a slow
// answer never takes a letter away.
import type { FunctionComponent } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { ToggleSwitch } from "../../../components/ToggleSwitch";
import type { KitNode } from "../sandbox/protocol";
import type { Session } from "../sandbox/session";
import { KitIcon } from "./KitIcon";

type NodeOf<Type extends KitNode["type"]> = Extract<KitNode, { type: Type }>;
type FieldNode = NodeOf<"input"> | NodeOf<"select"> | NodeOf<"toggle">;

export interface FieldProps {
  node: KitNode;
  session: Session;
}

/** one of the fields, with its label */
export const Field: FunctionComponent<FieldProps> = ({ node, session }) => {
  const field = node as FieldNode;
  switch (field.type) {
    case "input":
      return <TextField node={field} session={session} />;
    case "select":
      return (
        <label class="kit-field">
          <span>{field.label}</span>
          <span class="kit-select">
            <select
              value={field.value}
              onChange={(event) =>
                session.act(field.onChange, { value: event.currentTarget.value })
              }
            >
              {field.options.map(({ value, text }) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
            <KitIcon name="down" class="sm" />
          </span>
        </label>
      );
    case "toggle":
      return (
        <div class="kit-toggle">
          <span>{field.label}</span>
          <ToggleSwitch
            checked={field.value}
            label={field.label}
            onToggle={() => session.act(field.onChange, { value: !field.value })}
          />
        </div>
      );
    default:
      return null;
  }
};

/** how many of the last typed texts are remembered: an answer to one of them is an old one */
const REMEMBERED = 50;

const TextField: FunctionComponent<{ node: NodeOf<"input">; session: Session }> = ({
  node,
  session,
}) => {
  const element = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const typed = useRef<string[]>([]);

  // the extension's value goes in, unless it only says back what was typed a moment ago
  useLayoutEffect(() => {
    const field = element.current;
    if (field && field.value !== node.value && !typed.current.includes(node.value)) {
      field.value = node.value;
    }
    if (field?.value === node.value) {
      typed.current = [];
    }
  }, [node.value]);

  const send = (handler: number | undefined, value: string) => {
    typed.current = [...typed.current.slice(-REMEMBERED), value];
    if (handler !== undefined) {
      session.act(handler, { value });
    }
  };
  const shared = {
    ref: element,
    placeholder: node.placeholder,
    autocomplete: "off",
    spellcheck: false,
    onInput: () => send(node.onInput, element.current?.value ?? ""),
    onChange: () => send(node.onChange, element.current?.value ?? ""),
  };
  const isLong = (node.rows ?? 1) > 1;
  return (
    <label class="kit-field">
      <span>{node.label}</span>
      {isLong ? (
        <textarea {...shared} rows={node.rows} />
      ) : (
        <input {...shared} type={node.kind ?? "text"} />
      )}
    </label>
  );
};

/** a button that lets the visitor pick a file for the extension */
export const FileButton: FunctionComponent<{ node: NodeOf<"file">; session: Session }> = ({
  node,
  session,
}) => (
  <label class="btn kit-file">
    <KitIcon name={node.icon ?? "upload"} class="sm" />
    <span>{node.text}</span>
    <input
      type="file"
      accept={node.accept.join(",")}
      onChange={(event) => {
        const field = event.currentTarget;
        const file = field.files?.[0];
        if (file) {
          session.act(node.onPick, { file });
        }
        // the same file can be picked again
        field.value = "";
      }}
    />
  </label>
);

if (import.meta.env.MODE === "development") {
  Field.displayName = "KitField";
  TextField.displayName = "KitTextField";
  FileButton.displayName = "KitFileButton";
}
