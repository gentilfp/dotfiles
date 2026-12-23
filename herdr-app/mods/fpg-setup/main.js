// My setup: what is installed in this Herdr app, in one window. Four views: the layout as a map,
// the mods by where they come from, the shortcuts, and the plugins of the Herdr terminal app.
// With props { part: "button" } it is the button in the top bar that opens the window.

import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex, Input, InputState } from "gpui-base";
import { closeOverlay, commands, home, keys, layout, props, run, shared, theme } from "herdr";
import { loadSetup } from "./data.js";
import { describe, modOf, shortcut } from "./labels.js";
import { blocks, map } from "./map.js";

const MOD_GROUPS = [
  ["mine", "Mine, in dotfiles"],
  ["local", "Only on this machine"],
  ["third", "Third party"],
  ["shipped", "Shipped with Herdr"],
];

const KEY_GROUPS = [
  ["Spaces", /^space\./],
  ["Tabs", /^tab\./],
  ["Panes", /^pane\./],
  ["Agents", /^agent\./],
  ["Terminal", /^(terminal\.|send:)/],
  ["App and window", /./],
];

const appCommands = () => new Set(commands().map((c) => c.name));
const short = (path) => path.startsWith(home() + "/") ? "~" + path.slice(home().length) : path;

export default class Setup extends View {
  init(_props, cx) {
    if (props()?.part === "button") return;
    this.view = "layout";
    this.filter = "";
    this.data = null;
    // The folded rows a click opened: package ids and "shipped".
    this.open = new Set();
    this.handle = cx.focus_handle();
    this.input = InputState.new({ placeholder: "Type to filter…" });
    this.input.on("change", (_e, cx) => {
      this.filter = this.input.value();
      // The map has nothing to filter, so typing there searches the mods.
      if (this.filter && this.view === "layout") this.view = "mods";
      cx.notify();
    });
    this.input.focus();
    cx.spawn(async (cx) => {
      this.data = await loadSetup();
      cx.notify();
    });
  }

  matches(...texts) {
    const f = this.filter.trim().toLowerCase();
    return !f || texts.join(" ").toLowerCase().includes(f);
  }

  /** The mods, each with the blocks it fills and the keys that reach it. */
  mods() {
    const items = this.data?.mods.items ?? [];
    const names = new Set(items.map((m) => m.name));
    const placed = blocks(layout());
    const bound = this.bindings().map((k) => ({ ...k, mod: modOf(k.action, names, appCommands()) }));
    return items.map((m) => ({
      ...m,
      blocks: placed.filter((b) => b.mods.includes(m.name)),
      keys: bound.filter((k) => k.mod === m.name).map((k) => shortcut(k.keys)),
    }));
  }

  /** The keys that work in the shown layout. */
  bindings() {
    const other = (s) => s.startsWith("layout:") && s !== `layout:${shared("layout")}`;
    return keys().filter((k) => !other(k.section)).map((k) => ({
      ...k,
      action: typeof k.action === "string" ? k.action : JSON.stringify(k.action),
    }));
  }

  heading(t, text, count) {
    return h_flex().gap(7).pt(4).pb(3).items_center()
      .child(div().text_size(12).font_semibold().text_color(t.muted).child(text))
      .child(div().text_size(11).text_color(t.dim).child(String(count)));
  }

  message(t, text) {
    return div().py(20).text_size(12.5).text_color(t.dim).child(text);
  }

  chip(t, text) {
    return div().flex_none().h(20).px(7).flex().items_center().rounded(5).bg(t.hover).text_size(11.5).text_color(t.foreground).child(text);
  }

  scroller(id, children) {
    return v_flex().id(id).flex_1().min_h(0).overflow_y_scrollbar().gap(10).pr(10).children(children);
  }

  layoutView(t) {
    const tree = layout();
    if (!tree) return this.message(t, "No layout to show.");
    const pick = (name, cx) => {
      this.view = "mods";
      this.filter = name;
      this.input.set_value(name);
      cx.notify();
    };
    const mods = this.data?.mods;
    const installed = mods && !mods.error ? new Set(mods.items.map((m) => m.name)) : null;
    return v_flex().flex_1().min_h(0).gap(10)
      .child(div().text_size(12).text_color(t.dim).child(`Layout: ${shared("layout") ?? "unknown"}. Each box is a block, with its mod in color. Click one to see the mod.`))
      .child(div().flex_1().min_h(0).child(map(tree, t, pick, installed)));
  }

  /** Where some mods sit in the layout, as one text. */
  placeText(mods) {
    const where = mods.flatMap((m) => m.blocks).map((b) => b.id + (b.hidden ? " (hidden)" : "")).join(", ");
    return where ? `In the layout: ${where}` : "";
  }

  modRow(t, m, nested = false) {
    return h_flex().id(`mod-${m.name}`).min_h(32).pl(nested ? 46 : 8).pr(8).gap(12).items_center().rounded(7).hover((s) => s.bg(t.hover))
      .child(div().w(nested ? 172 : 210).flex_none().truncate().font_medium().text_color(t.foreground).child(m.name))
      .child(div().w(230).flex_none().truncate().text_color(t.muted).child(m.title))
      .child(div().flex_1().min_w(0).truncate().text_color(t.dim).child(this.placeText([m])))
      .children(m.keys.slice(0, 2).map((k) => this.chip(t, k)))
      .when(m.group === "local", (el) => el.child(
        div().w(170).flex_none().truncate().text_size(11.5).text_color(t.dim).tooltip(short(m.from)).id(`from-${m.name}`).child(short(m.from))));
  }

  /** A row that opens to show its mods. A filter opens every row, so matches are never folded away. */
  fold(t, id, label, mods, summary = true) {
    const open = Boolean(this.filter.trim()) || this.open.has(id);
    const toggle = (cx) => {
      if (!this.open.delete(id)) this.open.add(id);
      cx.notify();
    };
    return v_flex()
      .child(h_flex().id(`fold-${id}`).min_h(32).px(8).gap(8).items_center().rounded(7).cursor_pointer().hover((s) => s.bg(t.hover))
        .on_click((_e, cx) => toggle(cx))
        .child(svg(`mods/files/chevron-${open ? "down" : "right"}.svg`).size(14).flex_none().text_color(t.dim))
        .child(div().w(192).flex_none().truncate().font_medium().text_color(t.foreground).child(label))
        .child(div().w(234).flex_none().text_color(t.muted).child(`${mods.length} ${mods.length === 1 ? "mod" : "mods"}`))
        .child(div().flex_1().min_w(0).truncate().text_color(t.dim).child(summary && !open ? this.placeText(mods) : ""))
        .children(summary && !open ? mods.flatMap((m) => m.keys).slice(0, 4).map((k) => this.chip(t, k)) : []))
      .children(open ? mods.map((m) => this.modRow(t, m, true)) : []);
  }

  modsView(t) {
    if (!this.data) return this.message(t, "Loading…");
    if (this.data.mods.error) return this.message(t, `Could not read the mods: ${this.data.mods.error}`);
    const all = this.mods().filter((m) => this.matches(m.name, m.title, m.from, ...m.blocks.map((b) => b.id)));
    if (!all.length) return this.message(t, "No mod matches.");
    const rows = {
      third: (mods) => [...new Set(mods.map((m) => m.from))].map((id) => this.fold(t, id, id, mods.filter((m) => m.from === id))),
      shipped: (mods) => [this.fold(t, "shipped", "Herdr", mods, false)],
    };
    return this.scroller("mods-list", MOD_GROUPS.map(([id, label]) => [id, label, all.filter((m) => m.group === id)])
      .filter(([, , mods]) => mods.length)
      .map(([id, label, mods]) => v_flex().child(this.heading(t, label, mods.length))
        .children(rows[id]?.(mods) ?? mods.map((m) => this.modRow(t, m)))));
  }

  keysView(t) {
    const mods = this.data?.mods.items ?? [];
    const names = new Set(mods.map((m) => m.name));
    const titles = new Map(mods.map((m) => [m.name, m.title]));
    const rows = this.bindings().map((k) => ({ ...k, mod: modOf(k.action, names, appCommands()), text: describe(k.action, titles), label: shortcut(k.keys) }))
      .filter((k) => this.matches(k.keys, k.label, k.text, k.mod ?? "", k.action));
    const group = (k) => k.mod ? "Mods" : KEY_GROUPS.find(([, re]) => re.test(k.action))[0];
    const groups = ["Mods", ...KEY_GROUPS.map(([name]) => name)].map((name) => [name, rows.filter((k) => group(k) === name)]).filter(([, r]) => r.length);
    if (!groups.length) return this.message(t, "No shortcut matches.");
    return this.scroller("keys-list", groups.map(([name, list]) =>
      v_flex().child(this.heading(t, name, list.length)).children(list.map((k) =>
        h_flex().h(30).px(8).gap(12).items_center()
          .child(div().w(170).flex_none().text_color(t.accent).child(k.label))
          .child(div().flex_1().min_w(0).truncate().text_color(t.foreground).child(k.text))
          .child(div().flex_none().text_size(11.5).text_color(t.dim).child([k.mod, k.section === "terminal" ? "in a terminal" : null].filter(Boolean).join(" · ")))))));
  }

  pluginsView(t) {
    if (!this.data) return this.message(t, "Loading…");
    if (this.data.plugins.error) return this.message(t, `Could not list the plugins: ${this.data.plugins.error}`);
    const rows = this.data.plugins.items.filter((p) => this.matches(p.name, p.plugin_id, p.description ?? ""));
    return v_flex().flex_1().min_h(0).gap(10)
      .child(div().text_size(12).text_color(t.dim).child("Plugins belong to Herdr in the terminal (herdr plugin list). This app uses mods."))
      .child(rows.length ? this.scroller("plugins-list", rows.map((p) =>
        v_flex().px(10).py(8).gap(3).rounded(7).border_1().border_color(t.border)
          .child(h_flex().gap(8).items_center()
            .child(div().font_medium().text_color(t.foreground).child(p.name))
            .child(div().text_color(t.dim).child(p.version ?? ""))
            .child(this.chip(t, p.enabled ? "Enabled" : "Disabled")))
          .child(div().text_color(t.muted).child(p.description ?? ""))
          .child(div().text_size(11.5).text_color(t.dim).child(short(p.plugin_root ?? "")))
          .children((p.warnings ?? []).map((w) => div().text_size(11.5).text_color(t.blocked).child(`Warning: ${w}`)))))
        : this.message(t, this.filter ? "No plugin matches." : "No plugins installed."));
  }

  button(t) {
    return h_flex().size_full().pt(11).items_center().justify_center()
      .child(div().id("setup-open").h(28).px(9).flex().items_center().rounded(7).text_size(12.5).text_color(t.muted).cursor_pointer()
        .hover((s) => s.bg(t.hover).text_color(t.foreground)).tooltip("Layout, mods, shortcuts and plugins")
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_click(() => run("mod.open", { name: "fpg-setup" })).child("Setup"));
  }

  render() {
    const t = theme();
    if (props()?.part === "button") return this.button(t);
    const counts = { mods: this.data?.mods.items.length, keys: this.bindings().length, plugins: this.data?.plugins.items.length };
    const views = [["layout", "Layout"], ["mods", "Mods"], ["keys", "Shortcuts"], ["plugins", "Plugins"]];
    const close = () => closeOverlay(props().overlay);
    const body = { layout: () => this.layoutView(t), mods: () => this.modsView(t), keys: () => this.keysView(t), plugins: () => this.pluginsView(t) };
    return v_flex().id("setup").track_focus(this.handle)
      .on_key_down((e) => { if (e.key === "escape") close(); })
      .size_full().min_h(0).p(18).gap(12).bg(t.popover).text_size(12.5)
      .child(h_flex().flex_none().items_center().gap(4)
        .child(div().text_size(15).font_semibold().text_color(t.foreground).pr(14).child("My setup"))
        .children(views.map(([id, label]) => h_flex().id(`view-${id}`).h(28).px(10).gap(6).items_center().rounded(7).cursor_pointer()
          .text_color(this.view === id ? t.foreground : t.muted)
          .when(this.view === id, (el) => el.bg(t.selected))
          .hover((s) => s.bg(t.hover))
          .on_click((_e, cx) => { this.view = id; this.filter = ""; this.input.set_value(""); cx.notify(); })
          .child(label)
          .when(counts[id] !== undefined, (el) => el.child(div().text_size(11).text_color(t.dim).child(String(counts[id]))))))
        .child(div().flex_1())
        .child(div().id("setup-esc").px(6).py(2).rounded(5).text_size(11).text_color(t.dim).cursor_pointer()
          .hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click(close).child("Esc")))
      .child(Input.new(this.input).h(34).flex_none().px(10).rounded(8).border_1().border_color(t.border).bg(t.background).text_size(12.5).text_color(t.foreground))
      .child(body[this.view]());
  }
}
