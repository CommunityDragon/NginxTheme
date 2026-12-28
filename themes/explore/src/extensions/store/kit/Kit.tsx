// Draws the tree an added extension sent for one place. The tree was read by
// sandbox/check-kit.ts, so every field is there and harmless; text is only ever text here, and
// nothing of the extension's becomes markup, a class or a style (but a swatch's colour).
import type { ComponentChildren, FunctionComponent } from "preact";
import type { KitNode, ListItem } from "../sandbox/protocol";
import type { Act, Session } from "../sandbox/session";
import { CanvasPicture } from "./CanvasPicture";
import { Field, FileButton } from "./Field";
import { KitIcon } from "./KitIcon";

export interface KitProps {
  nodes: KitNode[];
  session: Session;
  /** buttons and links as the page draws them in a row of its own (the path bar, the top bar) */
  look?: "toolbar";
}

/** the nodes, one under the other or, in a row place, as its buttons */
export const Kit: FunctionComponent<KitProps> = ({ nodes, session, look }) => (
  <>
    {nodes.map((node, index) => (
      <Node key={node.key ?? `${node.type}${index}`} node={node} session={session} look={look} />
    ))}
  </>
);

type NodeOf<Type extends KitNode["type"]> = Extract<KitNode, { type: Type }>;
type NodeProps = Omit<KitProps, "nodes"> & { node: KitNode };

const Node: FunctionComponent<NodeProps> = ({ node, session, look }) => {
  switch (node.type) {
    case "text":
      return (
        <p class={`kit-text is-${node.tone ?? "normal"}${node.small ? " is-small" : ""}`}>
          {node.text}
        </p>
      );
    case "heading":
      return <h4 class="kit-heading">{node.text}</h4>;
    case "link":
      return (
        <a class={look ? "toolbar-button" : "kit-link"} href={node.href} title={node.text}>
          {node.icon && <KitIcon name={node.icon} class="sm" />}
          <span>{node.text}</span>
        </a>
      );
    case "button":
      return <Button node={node} session={session} look={look} />;
    case "icon":
      return (
        <span class="kit-icon">
          <KitIcon name={node.icon} />
          {node.label && <span class="kit-hidden">{node.label}</span>}
        </span>
      );
    case "badge":
      return <span class={`kit-badge is-${node.tone ?? "normal"}`}>{node.text}</span>;
    case "list":
      return <List node={node} session={session} />;
    case "facts":
      return (
        <dl class="kit-facts">
          {node.rows.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      );
    case "image":
      return (
        <img
          class="kit-image"
          src={node.src}
          alt={node.alt}
          width={node.width}
          height={node.height}
          loading="lazy"
          decoding="async"
        />
      );
    case "swatches":
      return <Swatches node={node} session={session} />;
    case "progress":
      return (
        <div class="kit-progress">
          <span>{node.label}</span>
          <progress max={1} value={node.value} aria-label={node.label} />
        </div>
      );
    case "tabs":
      return <Tabs node={node} session={session} />;
    case "divider":
      return <hr class="kit-divider" />;
    case "code":
      return <pre class="kit-code">{node.text}</pre>;
    case "canvas":
      return <CanvasPicture node={node} picture={session.pictureOf(node.name)} />;
    case "file":
      return <FileButton node={node} session={session} />;
    case "row":
      return (
        <div class={node.between ? "kit-row is-between" : "kit-row"}>
          <Kit nodes={node.children} session={session} />
        </div>
      );
    case "stack":
      return (
        <div class="kit-stack">
          <Kit nodes={node.children} session={session} />
        </div>
      );
    default:
      return <Field node={node} session={session} />;
  }
};

const Button: FunctionComponent<NodeProps & { node: NodeOf<"button"> }> = ({
  node,
  session,
  look,
}) => {
  const isIconOnly = !node.text;
  const classes = [
    look ? "toolbar-button" : "btn",
    !look && node.primary ? "primary" : "",
    isIconOnly ? "is-icon" : "",
    node.busy ? "is-busy" : "",
  ];
  return (
    <button
      type="button"
      class={classes.filter(Boolean).join(" ")}
      disabled={node.disabled}
      aria-busy={node.busy}
      aria-label={node.label ?? (isIconOnly ? node.icon : undefined)}
      title={node.label}
      onClick={(event) => session.act(node.onClick, { click: event })}
    >
      {node.icon && <KitIcon name={node.icon} class="sm" />}
      {node.text && <span>{node.text}</span>}
    </button>
  );
};

/** lines, each a plain one, a link or a button */
const List: FunctionComponent<{ node: NodeOf<"list">; session: Session }> = ({ node, session }) =>
  node.items.length > 0 ? (
    <ul class="kit-list">
      {node.items.map((item, index) => (
        <li key={item.key ?? index}>{line(item, (act) => session.act(item.onClick ?? 0, act))}</li>
      ))}
    </ul>
  ) : (
    <p class="kit-text is-muted">{node.empty}</p>
  );

function line(item: ListItem, act: (act: Act) => void): ComponentChildren {
  const content = (
    <>
      {item.image && <img src={item.image} alt="" loading="lazy" decoding="async" />}
      {item.icon && !item.image && <KitIcon name={item.icon} />}
      <span class="kit-list__text">
        <b>{item.text}</b>
        {item.detail && <span>{item.detail}</span>}
      </span>
    </>
  );
  if (item.href) {
    return <a href={item.href}>{content}</a>;
  }
  if (item.onClick !== undefined) {
    return (
      <button type="button" onClick={(event) => act({ click: event })}>
        {content}
      </button>
    );
  }
  return <div>{content}</div>;
}

const Swatches: FunctionComponent<{ node: NodeOf<"swatches">; session: Session }> = ({
  node,
  session,
}) => (
  <div class="kit-swatches">
    {node.colors.map(({ color, label }, index) => {
      const swatch = (
        <>
          <i style={{ background: color }} />
          <span>{label ?? color}</span>
        </>
      );
      return node.onPick === undefined ? (
        <div key={index}>{swatch}</div>
      ) : (
        <button
          type="button"
          key={index}
          onClick={(event) => session.act(node.onPick as number, { value: index, click: event })}
        >
          {swatch}
        </button>
      );
    })}
  </div>
);

const Tabs: FunctionComponent<{ node: NodeOf<"tabs">; session: Session }> = ({ node, session }) => (
  <div class="segmented-control kit-tabs" role="group" aria-label={node.label}>
    {node.options.map(({ value, text }) => (
      <button
        type="button"
        key={value}
        class={value === node.value ? "on" : ""}
        aria-pressed={value === node.value}
        onClick={(event) => session.act(node.onChange, { value, click: event })}
      >
        {text}
      </button>
    ))}
  </div>
);

if (import.meta.env.MODE === "development") {
  Kit.displayName = "Kit";
  Node.displayName = "KitNode";
  Button.displayName = "KitButton";
  List.displayName = "KitList";
  Swatches.displayName = "KitSwatches";
  Tabs.displayName = "KitTabs";
}
