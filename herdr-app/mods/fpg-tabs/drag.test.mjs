// node --test drag.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { busyTabs, dropZone, farEnough, lastOfSpace, paneAt, paneRects, reorderIndex, stripSlot, toBox, verdict } from "./drag.js";

const term = (pane, tab) => ({ pane, tab, terminal: `t-${pane}` });
const chat = (pane, tab) => ({ pane, tab, terminal: null, mod: "chat" });
const world = (over = {}) => ({
  panes: [term("a", "A"), term("b", "B"), term("c1", "C"), term("c2", "C"), chat("d", "D"), term("e", "E")],
  spaces: [{ id: "s", active: true, machine: null, tabs: ["A", "B", "C", "D"].map((id) => ({ id })) }, { id: "o", active: false, machine: null, tabs: [{ id: "E" }] }],
  busy: [], ...over,
});
const zone = (pane, side) => ({ kind: "zone", pane, zone: side });

test("panes end above the header below them", () => {
  const rects = paneRects([{ pane: "l", x: 0, y: 50, w: 400, h: 32 }, { pane: "rt", x: 401, y: 50, w: 400, h: 32 }, { pane: "rb", x: 401, y: 400, w: 400, h: 32 }], 800);
  assert.deepEqual(rects.map((r) => r.h), [750, 350, 400]);
  assert.equal(paneAt(rects, { x: 500, y: 390 }).pane, "rt");
  assert.equal(paneAt(rects, { x: 500, y: 410 }).pane, "rb");
  assert.equal(paneAt(rects, { x: 900, y: 410 }), null);
});

test("a drop takes the nearest side, and the middle swaps only when asked", () => {
  const r = { x: 0, y: 0, w: 100, h: 100 };
  assert.equal(dropZone(r, { x: 10, y: 50 }), "left");
  assert.equal(dropZone(r, { x: 90, y: 50 }), "right");
  assert.equal(dropZone(r, { x: 50, y: 10 }), "top");
  assert.equal(dropZone(r, { x: 50, y: 95 }), "bottom");
  assert.equal(dropZone(r, { x: 50, y: 50 }, true), "center");
  assert.notEqual(dropZone(r, { x: 50, y: 50 }), "center");
});

test("a click is not a drag", () => {
  assert.equal(farEnough({ x: 0, y: 0 }, { x: 3, y: 3 }), false);
  assert.equal(farEnough({ x: 0, y: 0 }, { x: 0, y: 7 }), true);
  assert.equal(farEnough(null, { x: 0, y: 7 }), false);
});

test("boxes follow the zoom", () => assert.deepEqual(toBox({ x: 20, y: 10, width: 200, height: 40 }, 2), { x: 10, y: 5, w: 100, h: 20 }));

test("a tab dropped in the bar is reordered", () => {
  const items = [{ id: "A", x: 0, w: 100 }, { id: "B", x: 100, w: 100 }];
  assert.deepEqual(stripSlot(items, 60), { line: 100, before: "B", after: "A" });
  assert.deepEqual(stripSlot(items, 190), { line: 200, before: null, after: "B" });
  assert.equal(stripSlot([], 5), null);
  assert.equal(reorderIndex(0, 1), null);
  assert.equal(reorderIndex(0, 3), 3);
  assert.equal(reorderIndex(3, 0), 1);
  assert.deepEqual(verdict({ kind: "tab", tab: "A" }, { kind: "slot", slot: 3 }, world()).act, { do: "reorder", id: "A", index: 3 });
});

test("a tab dropped on a pane splits it", () => {
  assert.deepEqual(verdict({ kind: "tab", tab: "B" }, zone("a", "left"), world()).act, { do: "move", pane: "b", beside: "a", side: "left" });
  assert.equal(verdict({ kind: "tab", tab: "A" }, zone("a", "left"), world()).ok, false);
  assert.match(verdict({ kind: "tab", tab: "C" }, zone("a", "left"), world()).words, /split/);
});

test("a pane dropped in the bar becomes a tab, unless it is one", () => {
  assert.deepEqual(verdict({ kind: "pane", pane: "c2" }, { kind: "slot", slot: 1 }, world()).act, { do: "move", pane: "c2", index: 2, space: "s" });
  assert.equal(verdict({ kind: "pane", pane: "a" }, { kind: "slot", slot: 1 }, world()).ok, false);
});

test("panes of one tab swap in the middle", () => {
  assert.deepEqual(verdict({ kind: "pane", pane: "c2" }, zone("c1", "center"), world()).act, { do: "swap", pane: "c2", target: "c1" });
});

test("a chat moves only when idle, and only to another tab", () => {
  assert.equal(verdict({ kind: "tab", tab: "D" }, zone("a", "right"), world()).ok, true);
  assert.match(verdict({ kind: "tab", tab: "D" }, zone("a", "right"), world({ busy: ["D"] })).words, /working/);
  const together = world({ panes: [term("a", "A"), chat("d", "A")] });
  assert.equal(verdict({ kind: "pane", pane: "d" }, zone("a", "left"), together).ok, false);
});

test("a working chat does not hold back an idle one in its tab", () => {
  assert.deepEqual(busyTabs([{ tab: "D", busy: true }]), ["D"]);
  assert.deepEqual(busyTabs([{ tab: "D", busy: true }, { tab: "D", busy: false }]), []);
  assert.deepEqual(busyTabs([{ tab: "D", busy: false }, { tab: "E", busy: true }, { tab: undefined, busy: true }]), ["E"]);
});

test("other mods, other machines and a space's last tab stay", () => {
  const w = world();
  assert.equal(lastOfSpace(w, w.panes.find((p) => p.pane === "e")), true);
  assert.match(verdict({ kind: "pane", pane: "e" }, zone("a", "left"), w).words, /last tab/);
  const files = world({ panes: [term("a", "A"), { pane: "b", tab: "B", terminal: null, mod: "gitview-tab" }] });
  assert.equal(verdict({ kind: "tab", tab: "B" }, zone("a", "left"), files).ok, false);
  const far = world(); far.spaces[1] = { id: "o", machine: "vps", tabs: [{ id: "E" }, { id: "F" }] };
  assert.match(verdict({ kind: "pane", pane: "e" }, zone("a", "left"), far).words, /machine/);
});
