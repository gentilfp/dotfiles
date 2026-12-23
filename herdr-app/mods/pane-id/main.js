import { View, div, svg, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { openOverlay, panes, props, run, settings, setShared, shared, theme, home, notify } from "herdr";

// Dragging this header moves the pane. fpg-tabs draws the drag and does the drop; mods cannot import each
// other, so these two names and the shape of the drag are the same as in its drag.js and overlay.js.
const DRAG = "fpg-tabs.drag";
const BOUNDS = "fpg-tabs.pane.bounds";

function icon(p, size, color) {
  if (!p?.icon) return null;
  return p.tint ? svg(p.icon).size(size).flex_none().text_color(color) : image(p.icon).w(size).h(size).flex_none();
}

function folder(cwd) {
  if (!cwd) return "";
  const h = home();
  return cwd === h ? "~" : cwd.startsWith(h + "/") ? "~" + cwd.slice(h.length) : cwd;
}

function programInk(theme, background) {
  const rgb = [1, 3, 5].map(i => parseInt(background.slice(i, i + 2), 16));
  const linear = channel => {
    const srgb = channel / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  const light = 0.2126 * linear(rgb[0]) + 0.7152 * linear(rgb[1]) + 0.0722 * linear(rgb[2]);
  const black = (light + 0.05) / 0.05;
  const white = 1.05 / (light + 0.05);
  const ink = black >= white ? 0 : 255;
  const mix = weight => "#" + rgb.map(channel =>
    Math.round(channel + (ink - channel) * weight).toString(16).padStart(2, "0")
  ).join("");
  const foreground = mix(1);
  return {
    ...theme, foreground, muted: foreground, dim: mix(0.78), hover: mix(0.12),
    accent: foreground, working: foreground, blocked: foreground, done: foreground,
  };
}

export default class Pane extends View {
  init() {
    this.hovered = false;
    this.press = null;
  }

  close() {
    const { [props()?.pane]: mine, ...rest } = shared(BOUNDS) ?? {};
    if (mine) setShared(BOUNDS, rest);
  }

  // Runs on every pointer move in the window, so it writes only when the header is somewhere else.
  report(bounds) {
    if (!bounds) return;
    const zoom = settings().zoom || 1, pane = props()?.pane;
    const box = { x: bounds.x / zoom, y: bounds.y / zoom, w: bounds.width / zoom, h: bounds.height / zoom };
    const all = shared(BOUNDS) ?? {}, old = all[pane];
    if (old && ["x", "y", "w", "h"].every((k) => Math.abs(old[k] - box[k]) < 0.5)) return;
    const live = new Set(panes().map((p) => p.pane));
    setShared(BOUNDS, { ...Object.fromEntries(Object.entries(all).filter(([id]) => live.has(id))), [pane]: box });
  }

  moved(e, label, program) {
    this.report(e.bounds);
    if (e.pressed_button !== "left") this.press = null;
    if (!this.press) return;
    const zoom = settings().zoom || 1;
    if (Math.hypot(e.position.x - this.press.x, e.position.y - this.press.y) / zoom < 6) return;
    this.press = null;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setShared(DRAG, { id, kind: "pane", pane: props()?.pane, label, icon: program?.icon ?? null, tint: program?.tint ?? false,
      pos: { x: e.position.x / zoom, y: e.position.y / zoom } });
    openOverlay({ mod: "fpg-tabs", kind: "window", frame: "none", width: 1, height: 1, at: { x: 0, y: 0 }, props: { drag: id } });
  }

  button(t, id, icon, command, args) {
    return div()
      .id(id)
      .p(3)
      .rounded(4)
      .text_color(t.dim)
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => {
        cx.stop_propagation();
        run(command, args);
      })
      .child(svg(`mods/pane/${icon}.svg`).size(14));
  }

  render() {
    const pane = props()?.pane;
    const all = panes();
    const p = all.find(p => p.pane === pane);
    if (!p) return div();
    const base = theme();
    const background = p.program_background;
    const t = background ? programInk(base, background) : base;
    // A program that sets no title leaves the terminal's address ("t16"): that isn't a name.
    const title = p.title && p.title !== p.terminal && !/^t\d+$/.test(p.title) ? p.title : null;
    const name = p.name || ((p.program?.agent || p.program?.shell) && p.program.name) || title || p.program?.name || "terminal";
    const pic = icon(p.program, 14, p.focused ? t.foreground : t.dim);
    const st = p.status;
    const terminal = p.terminal;
    return h_flex()
      .id(`pane-head-${pane}`)
      .size_full()
      .px(14)
      .gap(8)
      .items_center()
      .when(!background, el => el.bg(t.background))
      .text_size(12.5)
      .on_hover((hovered, cx) => { this.hovered = hovered; cx.notify(); })
      .on_mouse_down("left", (e) => { this.press = { x: e.position.x, y: e.position.y }; })
      .on_window_mouse_move((e) => this.moved(e, name, p.program))
      .on_click(() => run("pane.focus", { pane }))
      .when(Boolean(pic), (el) => el.child(div().flex_none().opacity(p.focused || background ? 1 : 0.6).child(pic)))
      .child(div().flex_none().truncate().max_w(260).font_medium().text_color(p.focused ? t.foreground : t.muted).child(name))
      .when(Boolean(terminal), el => el.child(div().id(`ph-id-${pane}`).flex_none().h(18).px(6).flex().items_center().rounded(5)
        .bg(t.hover).font_family("monospace").text_size(11).text_color(t.dim).cursor_pointer()
        .hover(s => s.text_color(t.foreground)).tooltip(`Copy ${terminal} (hc send ${terminal} "...")`)
        .on_click((_e, cx) => {
          cx.stop_propagation();
          cx.write_to_clipboard(terminal);
          notify({ title: `Copied ${terminal}`, body: `hc send ${terminal} "..."`, level: "success", timeout: 2000 });
        })
        .child(terminal)))
      .when(p.zoomed, el => el.child(h_flex().id(`ph-zoomed-${pane}`).flex_none().h(20).px(7).gap(5).items_center().rounded(6)
        .bg(t.accent + "24").text_size(11).font_medium().text_color(t.accent).cursor_pointer()
        .hover(s => s.bg(t.accent + "38")).tooltip("Show all panes")
        .on_click((_e, cx) => { cx.stop_propagation(); run("pane.zoom", { pane }); })
        .child(svg("mods/pane/unzoom.svg").size(12))
        .child(`Zoomed · ${all.filter(o => o.tab === p.tab).length} panes`)))
      .child(div().flex_1().truncate().text_color(t.dim).child(p.branch ? `${folder(p.cwd)} · ${p.branch}` : folder(p.cwd)))
      .when(st === "working", el => el.child(svg("mods/workspace-chrome/spinner.svg").size(12).flex_none().text_color(t.working).spin(900)))
      .when(st === "blocked", el => el.child(div().flex_none().px(6).h(18).flex().items_center().rounded(5).bg(t.blocked + "26").text_size(10.5).font_semibold().text_color(t.blocked).child("Needs you")))
      .when(st === "done", el => el.child(div().size(7).flex_none().rounded(4).bg(t.done)))
      .when(this.hovered, el => el
        .child(this.button(t, `ph-r-${pane}`, "split-right", "pane.split", { direction: "right", pane }))
        .child(this.button(t, `ph-d-${pane}`, "split-down", "pane.split", { direction: "down", pane }))
        .child(this.button(t, `ph-z-${pane}`, p.zoomed ? "unzoom" : "zoom", "pane.zoom", { pane }))
        .child(this.button(t, `ph-x-${pane}`, "close", "pane.close", { pane })));
  }
}
