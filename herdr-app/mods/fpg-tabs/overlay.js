// What you see while you drag a tab or a pane: a label at the pointer and where the drop lands.
// A see-through window over the whole app, open from the start of the drag to the release.

import { div, svg, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { checking, closeOverlay, layout, notify, openOverlay, props, run, settings, setShared, shared, spaces, theme } from "herdr";
import { BOUNDS, DRAG, dropZone, ghostAt, paneAt, paneRects, stripSlot, toPoint, verdict, zoneBox } from "./drag.js";
import { findNode } from "./sidebar.js";
import { world } from "./world.js";

/** Where the tab bar and its tabs are drawn. The bar writes it, and the overlay reads it. */
export const GEO = { bar: null, strip: null, tabs: new Map() };

/** drag: { kind, tab | pane, label, icon, tint, pos }. pane-id does the same for a pane's header. */
export function startDrag(drag) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  setShared(DRAG, { id, ...drag });
  openOverlay({ mod: "fpg-tabs", kind: "window", frame: "none", width: 1, height: 1, at: { x: 0, y: 0 }, props: { drag: id } });
}

export class DragOverlay {
  constructor(cx) {
    this.id = props().drag;
    this.pos = this.drag()?.pos ?? null;
    this.win = null;
    this.done = false;
    if (!checking() && !this.drag()) cx.timer.after(50, () => this.finish());
  }

  drag() {
    const drag = shared(DRAG);
    return drag?.id === this.id ? drag : null;
  }

  finish() {
    if (this.done) return;
    this.done = true;
    if (this.drag()) setShared(DRAG, null);
    closeOverlay(props().overlay);
  }

  /** What a drop at the pointer does, and what to light up. */
  aim() {
    const drag = this.drag(), pos = this.pos;
    if (!drag || !pos || !this.win) return { ok: false, words: "", act: null };
    const now = world(), space = now.spaces.find((s) => s.active), tab = space?.tabs.find((c) => c.active);
    if (!space || !tab) return { ok: false, words: "", act: null };
    const { bar, strip } = GEO;

    if (bar && pos.x >= bar.x && pos.x < bar.x + bar.w && pos.y < bar.y + bar.h) {
      const order = space.tabs.map((c) => c.id);
      // Tabs scrolled out of the bar have no place to drop beside.
      const drawn = order.filter((id) => GEO.tabs.has(id)).map((id) => ({ id, ...GEO.tabs.get(id) }))
        .filter((b) => !strip || (b.x + b.w > strip.x + 2 && b.x < strip.x + strip.w - 2));
      const at = stripSlot(drawn, pos.x);
      if (!at) return { ok: false, words: "", act: null };
      const slot = at.before ? order.indexOf(at.before) : order.indexOf(at.after) + 1;
      return { ...verdict(drag, { kind: "slot", slot }, now), line: at.line };
    }

    const here = now.panes.filter((p) => p.tab === tab.id), zoomed = here.find((p) => p.zoomed);
    const boxes = shared(BOUNDS) ?? {};
    const headers = (zoomed ? [zoomed] : here).filter((p) => boxes[p.pane]).map((p) => ({ pane: p.pane, ...boxes[p.pane] }));
    const margin = findNode(layout(), "work-bottom");
    const rect = paneAt(paneRects(headers, this.win.h - (margin && !margin.hidden ? margin.size?.px ?? 0 : 0)), pos);
    if (!rect) return { ok: false, words: "", act: null };
    const zone = dropZone(rect, pos, drag.kind === "pane" && here.some((p) => p.pane === drag.pane));
    return { ...verdict(drag, { kind: "zone", pane: rect.pane, zone }, now), box: zoneBox(rect, zone) };
  }

  drop() {
    const { act, words } = this.aim();
    const label = this.drag()?.label || "it";
    this.finish();
    if (!act) {
      if (words) notify({ title: `Could not move ${label}`, body: words, level: "warning" });
      return;
    }
    if (act.do === "reorder") run("tab.move", { id: act.id, index: act.index });
    else if (act.do === "swap") run("pane.swap", { pane: act.pane, target: act.target });
    // The tab bar does it, one move at a time: this window is gone before a move ends.
    else run(`fpg-tabs.move:${JSON.stringify(act)}`);
  }

  render() {
    const t = theme(), zoom = settings().zoom || 1, drag = this.drag();
    const { ok, words, box, line } = this.aim();
    const label = drag?.label ?? "";
    const width = 44 + label.length * 7 + (words ? 12 + words.length * 6.4 : 0);
    const at = drag && this.pos && this.win ? ghostAt(this.pos, width, this.win) : null;
    return div().id("fpg-tabs-drag").relative().size_full().cursor_grabbing()
      .on_size_change((size, cx) => { this.win = { w: size.width / zoom, h: size.height / zoom }; cx.notify(); })
      .on_window_mouse_move((e, cx) => {
        // Released outside the window: nobody told us, so this is the first sign.
        if (e.pressed_button !== "left") { this.finish(); return; }
        this.pos = toPoint(e.position, zoom);
        cx.notify();
      })
      .on_window_mouse_up("left", (e) => { this.pos = toPoint(e.position, zoom) ?? this.pos; this.drop(); })
      .on_mouse_down("left", (_e, cx) => { cx.stop_propagation(); this.finish(); })
      .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); this.finish(); })
      .when(Boolean(ok && box), (el) => el.child(div().absolute().left(box.x).top(box.y).w(box.w).h(box.h)
        .rounded(8).border(2).border_color(t.accent).bg(t.accent.slice(0, 7) + "2e")))
      .when(Boolean(ok && line !== undefined && GEO.bar), (el) => el.child(div().absolute().left(line - 1).top(GEO.bar.y + GEO.bar.h - 32).w(2).h(28)
        .rounded(1).bg(t.accent)))
      .when(Boolean(at), (el) => el.child(h_flex().absolute().left(at.x).top(at.y).h(28).px(10).gap(7).items_center().rounded(7)
        .bg(t.popover).border(1).border_color(ok ? t.accent : t.border).text_size(12.5)
        .when(Boolean(drag.icon), (row) => row.child(drag.tint ? svg(drag.icon).size(14).flex_none().text_color(t.muted) : image(drag.icon).size(14).flex_none()))
        .child(div().flex_none().whitespace_nowrap().text_color(t.foreground).child(label))
        .when(Boolean(words), (row) => row.child(div().flex_none().whitespace_nowrap().text_size(11.5).text_color(t.muted).child(words)))));
  }
}
