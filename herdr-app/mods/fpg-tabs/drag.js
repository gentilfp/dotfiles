// The rules of a drag: where the pointer is, and what a drop there does. No imports, so node can test it.
//
// A drag starts in the tab bar (this mod) or in a pane's header (pane-id). Whoever starts it writes shared
// DRAG once and opens this mod's overlay, which follows the pointer and does the drop.
// Positions are layout px: window px divided by settings().zoom.

export const DRAG = "fpg-tabs.drag";
/** Shared: each pane header's box, by pane id. pane-id writes it. */
export const BOUNDS = "fpg-tabs.pane.bounds";
const THRESHOLD = 6;
const EDGE = 0.25;

const num = (n) => typeof n === "number" && Number.isFinite(n);

export function toBox(bounds, zoom = 1) {
  if (!bounds) return null;
  const x = bounds.origin?.x ?? bounds.x, y = bounds.origin?.y ?? bounds.y;
  const w = bounds.size?.width ?? bounds.width, h = bounds.size?.height ?? bounds.height;
  return [x, y, w, h].every(num) ? { x: x / zoom, y: y / zoom, w: w / zoom, h: h / zoom } : null;
}

export const toPoint = (p, zoom = 1) => (p && num(p.x) && num(p.y) ? { x: p.x / zoom, y: p.y / zoom } : null);

/** Whether the pointer went far enough from the press (both layout px) to be a drag and not a click. */
export const farEnough = (from, to) => Boolean(from && to) && Math.hypot(to.x - from.x, to.y - from.y) >= THRESHOLD;

const inside = (r, p) => Boolean(r && p) && p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;

/** Each pane's box from its header's. It ends above the nearest header below it, else at `bottom`. */
export function paneRects(headers, bottom) {
  return headers.map((p) => {
    let end = bottom;
    for (const q of headers) {
      if (q === p || q.y <= p.y + 1) continue;
      if (Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x) > 1) end = Math.min(end, q.y);
    }
    return { pane: p.pane, x: p.x, y: p.y, w: p.w, h: Math.max(0, end - p.y) };
  });
}

export const paneAt = (rects, p) => rects.find((r) => inside(r, p)) ?? null;

/** The nearest side of the pane. With `center`, the middle half is "center" (a swap). */
export function dropZone(rect, p, center = false) {
  if (!inside(rect, p)) return null;
  const fx = (p.x - rect.x) / rect.w, fy = (p.y - rect.y) / rect.h;
  const [far, side] = [[fx, "left"], [1 - fx, "right"], [fy, "top"], [1 - fy, "bottom"]].sort((a, b) => a[0] - b[0])[0];
  return center && far >= EDGE ? "center" : side;
}

/** The part of the pane the drop takes. */
export function zoneBox({ x, y, w, h }, zone) {
  if (zone === "left") return { x, y, w: w / 2, h };
  if (zone === "right") return { x: x + w / 2, y, w: w / 2, h };
  if (zone === "top") return { x, y, w, h: h / 2 };
  if (zone === "bottom") return { x, y: y + h / 2, w, h: h / 2 };
  return { x, y, w, h };
}

/** Herdr splits only right and down: left and top swap the two panes afterwards. */
export const splitOf = (side) => (side === "top" || side === "bottom" ? "down" : "right");
export const swapsAfter = (side) => side === "left" || side === "top";

/** Where among the drawn tabs ([{ id, x, w }], left to right) a drop at x goes, and where its line is. */
export function stripSlot(items, x) {
  if (!items.length) return null;
  const at = items.findIndex((it) => x < it.x + it.w / 2);
  const slot = at < 0 ? items.length : at;
  const last = items[items.length - 1];
  const line = slot === 0 ? items[0].x : slot === items.length ? last.x + last.w : (items[slot - 1].x + items[slot - 1].w + items[slot].x) / 2;
  return { line, before: items[slot]?.id ?? null, after: items[slot - 1]?.id ?? null };
}

/** tab.move's index (from 1) for the tab at `from` dropped in `slot`, or null when it stays. */
export function reorderIndex(from, slot) {
  if (from < 0 || slot === from || slot === from + 1) return null;
  return (slot > from ? slot - 1 : slot) + 1;
}

const machineOf = (space) => space?.machine ?? null;
const spaceOf = (world, tab) => world.spaces.find((s) => (s.tabs ?? []).some((c) => c.id === tab)) ?? null;
const inTab = (world, tab) => world.panes.filter((p) => p.tab === tab);

/** The pane is all its space has: moving it out would close the space. */
export function lastOfSpace(world, pane) {
  const space = spaceOf(world, pane.tab);
  return Boolean(space) && space.tabs.length === 1 && inTab(world, pane.tab).length === 1;
}

/** The tabs where every chat is working. hosts: [{ tab, busy }]. With an idle chat beside a working one, the pane
 *  alone does not say which is which, so the drop is allowed and moves.js checks the chat itself. */
export function busyTabs(hosts) {
  return [...new Set(hosts.map((h) => h.tab))].filter((tab) => tab && hosts.every((h) => h.tab !== tab || h.busy));
}

/** Why this pane can't leave its place, or null. */
export function stuck(world, pane) {
  if (!pane) return "It's gone";
  if (!pane.terminal && pane.mod !== "chat") return "Only terminals and chats can move";
  if (pane.mod === "chat" && world.busy?.includes(pane.tab)) return "This chat is working: move it when it finishes";
  return null;
}

/**
 * What a drop does: { ok, words, act }.
 * drag: { kind: "tab", tab } or { kind: "pane", pane }.
 * target: { kind: "zone", pane, zone } or { kind: "slot", slot }, or null.
 * world: { panes (the ones people see), spaces, busy: busyTabs() }.
 * act: { do: "reorder", id, index } | { do: "swap", pane, target }
 *   | { do: "move", pane, beside, side } | { do: "move", pane, index, space }.
 */
export function verdict(drag, target, world) {
  const no = (words) => ({ ok: false, words, act: null });
  const yes = (words, act) => ({ ok: true, words, act });
  if (!drag || !target) return no("");
  const active = world.spaces.find((s) => s.active) ?? null;

  if (drag.kind === "tab" && target.kind === "slot") {
    const index = reorderIndex((active?.tabs ?? []).findIndex((c) => c.id === drag.tab), target.slot);
    return index === null ? no("") : yes("Move tab here", { do: "reorder", id: drag.tab, index });
  }

  const mine = drag.kind === "tab" ? inTab(world, drag.tab) : [];
  if (mine.length > 1) return no("This tab is split: drag its panes one by one");
  const src = drag.kind === "tab" ? mine[0] : world.panes.find((p) => p.pane === drag.pane);
  const from = src ? spaceOf(world, src.tab) : null;

  if (target.kind === "slot") {
    if (src && inTab(world, src.tab).length === 1) return no("Already its own tab");
    const why = stuck(world, src);
    if (why) return no(why);
    if (machineOf(from) !== machineOf(active)) return no("It's on another machine");
    return yes("Make it a tab", { do: "move", pane: src.pane, index: target.slot + 1, space: active.id });
  }

  const beside = world.panes.find((p) => p.pane === target.pane);
  if (!beside || !target.zone) return no("");
  if (src && beside.pane === src.pane) return no(drag.kind === "tab" ? "Show another tab first, then drag this one" : "");
  if (target.zone === "center") return src ? yes("Swap", { do: "swap", pane: src.pane, target: beside.pane }) : no("It's gone");
  if (src?.mod === "chat" && src.tab === beside.tab) return no("Use the dots at the top of the pane to move a chat here");
  const why = stuck(world, src);
  if (why) return no(why);
  if (machineOf(from) !== machineOf(spaceOf(world, beside.tab))) return no("It's on another machine");
  if (src.tab !== beside.tab && lastOfSpace(world, src)) return no("It's the last tab of its space");
  const words = { left: "Split left", right: "Split right", top: "Split above", bottom: "Split below" }[target.zone];
  return yes(src.mod === "chat" ? `${words} (the chat restarts)` : words, { do: "move", pane: src.pane, beside: beside.pane, side: target.zone });
}

/** A label's place beside the pointer, kept inside the window. */
export function ghostAt(p, width, win) {
  return { x: Math.max(4, Math.min(p.x + 14, win.w - width - 4)), y: Math.max(4, Math.min(p.y + 14, win.h - 32)) };
}
