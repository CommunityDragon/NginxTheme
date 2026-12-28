// What the page accepts from an added extension (src/extensions/store/sandbox): its messages, the
// trees it draws and the addresses it names. Everything that is not exactly right must be refused.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  fileAddress,
  linkAddress,
  pictureSource,
} from "../../src/extensions/store/sandbox/addresses.ts";
import { checkTree } from "../../src/extensions/store/sandbox/check-kit.ts";
import { BrokenRule, readMessage } from "../../src/extensions/store/sandbox/check-message.ts";
import { LIMITS } from "../../src/extensions/store/sandbox/protocol.ts";

const PAGE = "https://explore.communitydragon.org/lol/latest/";

/** why the message is refused; "" when it is not */
function refusal(data: unknown) {
  try {
    readMessage(data);
    return "";
  } catch (error) {
    return error instanceof BrokenRule ? error.reason : String(error);
  }
}

test("a message is read, with what came beside it", () => {
  const bytes = new ArrayBuffer(3);
  const call = { type: "call", call: 1, what: "download", name: "a.png" };
  assert.deepEqual(readMessage([JSON.stringify(call), bytes]), {
    message: call,
    attachment: bytes,
  });
  assert.equal(refusal(JSON.stringify({ type: "ready" })), "");
});

test("anything else breaks the rules", () => {
  const wrong: unknown[] = [
    { type: "ready" },
    null,
    42,
    "not JSON",
    '"ready"',
    ["{}", 1, 2],
    '{"type":"constructor"}',
    '{"type":"evil"}',
    '{"type":"toast","text":7}',
    '{"type":"render","place":"body","tree":[]}',
    '{"type":"store","key":"a","value":{}}',
    '{"type":"call","call":1,"what":"eval","text":"1"}',
    '{"type":"call","call":"1","what":"copy","text":"1"}',
  ];
  for (const data of wrong) {
    assert.equal(refusal(data), "shape", JSON.stringify(data));
  }
  assert.equal(refusal("x".repeat(LIMITS.message + 1)), "size");
});

test("only our own files and pages can be named", () => {
  assert.equal(linkAddress("/lol/latest/game/?view=x", PAGE), "/lol/latest/game/?view=x");
  assert.equal(linkAddress("a.png", PAGE), `${PAGE}a.png`);
  assert.equal(
    fileAddress("https://raw.communitydragon.org/latest/a.png", PAGE),
    "https://raw.communitydragon.org/latest/a.png",
  );

  const refused = [
    "javascript:alert(1)",
    " JavaScript:alert(1)",
    "data:text/html,<script>",
    "https://example.com/",
    "//example.com/a.png",
    "https://raw.communitydragon.org.example.com/a.png",
    "https://raw.communitydragon.org@example.com/a.png",
    "https://me:pass@raw.communitydragon.org/a.png",
    "https://other.communitydragon.org/",
    "blob:https://explore.communitydragon.org/1",
    "file:///etc/passwd",
  ];
  for (const url of refused) {
    assert.equal(linkAddress(url, PAGE), null, url);
    assert.equal(fileAddress(url, PAGE), null, url);
  }
});

test("a picture inside a message is a small bitmap, never an SVG", () => {
  assert.ok(pictureSource("data:image/png;base64,iVBORw0KGgo=", PAGE));
  assert.equal(pictureSource("data:image/svg+xml;base64,PHN2Zz4=", PAGE), null);
  assert.equal(pictureSource(`data:image/png;base64,${"A".repeat(1_500_000)}`, PAGE), null);
});

test("a tree keeps what the kit has, and nothing else", () => {
  const { tree, problems } = checkTree(
    [
      { type: "text", text: "<b>hi</b>", key: "a", class: "evil", style: "color:red" },
      { type: "row", children: [{ type: "badge", text: "new" }, null] },
    ],
    PAGE,
  );
  assert.deepEqual(tree, [
    { type: "text", text: "<b>hi</b>", key: "a" },
    { type: "row", children: [{ type: "badge", text: "new" }] },
  ]);
  assert.deepEqual(problems, []);
});

test("a node that is wrong is left out and named", () => {
  const wrong = [
    { type: "html", text: "<b>" },
    { type: "constructor" },
    { type: "text" },
    { type: "link", text: "x", href: "javascript:alert(1)" },
    { type: "image", src: "https://example.com/a.png", alt: "" },
    { type: "button", text: "x", onClick: "alert(1)" },
    { type: "icon", icon: "../x" },
    { type: "swatches", colors: [{ color: "red;background:url(x)" }] },
    { type: "list", items: [{ text: "x", evil: 1, href: "https://example.com" }] },
  ];
  const { tree, problems } = checkTree([...wrong, { type: "divider" }], PAGE);
  assert.deepEqual(tree, [{ type: "divider" }]);
  assert.equal(problems.length, wrong.length);
});

test("a tree has a largest size and depth", () => {
  const many = Array.from({ length: LIMITS.nodes + 50 }, () => ({ type: "divider" }));
  assert.equal(checkTree(many, PAGE).tree.length, LIMITS.nodes);

  let deep: object = { type: "text", text: "bottom" };
  for (let depth = 0; depth < 100; depth += 1) {
    deep = { type: "stack", children: [deep] };
  }
  assert.ok(!JSON.stringify(checkTree(deep, PAGE).tree).includes("bottom"));
});

test("a row of buttons takes three buttons or links", () => {
  const button = { type: "button", text: "x", onClick: 1 };
  const { tree } = checkTree([{ type: "text", text: "no" }, ...Array(5).fill(button)], PAGE, true);
  assert.deepEqual(tree, [button, button, button]);
});
