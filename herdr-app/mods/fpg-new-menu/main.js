// The menu of the + button in fpg-tabs. To change what is in it, edit ITEMS.
//
// The popup has no frame of its own: it is wide enough for the menu and, to its right, the open submenu.
// Keys: up and down move, right or Enter opens a submenu, left goes back, Enter picks, Esc closes.
// Command: `fpg-new-menu.show:<id>` opens a submenu of the menu on screen.

import { View, div, svg, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { appHome, closeOverlay, focused, keys, nextCommand, notify, openOverlay, props, readTextFile, run, spaces, theme } from "herdr";

// `key` is the action in keys.json whose shortcut the row shows. `tint` is for one-color icons.
const ITEMS = [
  { id: "terminal", name: "Terminal", icon: "icons/shell.svg", tint: true, key: "tab.new", act: () => run("tab.new", { space: here()?.id }) },
  { id: "chat", name: "Chat", icon: "mods/chat/icons/message.svg", tint: true, key: "mod.open:new-chat", items: [
    { id: "claude", name: "Claude", icon: "mods/chat/icons/providers/claude.svg", act: () => openChat("claude") },
    { id: "pi", name: "Pi", icon: "mods/chat/icons/providers/pi.svg", tint: true, act: () => openChat("pi") },
    { id: "agy", name: "Antigravity", icon: "mods/chat/icons/providers/agy.svg", act: () => openChat("agy") },
  ] },
  { id: "browser", name: "Browser", icon: "mods/chat/icons/globe.svg", tint: true, act: openBrowser },
  null, // a line
  { id: "spaces", name: "Spaces", icon: "mods/workspace-chrome/layers.svg", tint: true, items: [
    { id: "space-new", name: "New space", icon: "mods/workspace-chrome/plus.svg", tint: true, key: "space.new", act: () => run("space.new") },
    { id: "worktree-new", name: "New worktree…", icon: "mods/workspace-chrome/branch.svg", tint: true, act: () => openWorktree("new", 460, 280) },
    { id: "worktree-open", name: "Open worktree…", icon: "mods/workspace-chrome/branch.svg", tint: true, act: () => openWorktree("open", 560, 480) },
  ] },
];

const WIDTH = 200, ROW = 31, LINE = 11, PAD = 5;

const here = () => spaces().find((s) => s.active);
const problem = (title, body) => notify({ title, body, level: "error" });

/** A chat in a new tab, in the focused terminal's folder (else the space's), as herdr-chat's new-chat opens it. */
function openChat(provider) {
  const f = focused();
  const space = here();
  if (space?.machine) return problem("New chat", `This space is on ${space.machine}. Chats run on this computer only.`);
  const cwd = f?.cwd || space?.folder || null;
  const chat = `c-${Array.from({ length: 8 }, () => Math.floor(Math.random() * 16).toString(16)).join("")}`;
  run("tab.new", { ...(space ? { space: space.id } : {}), name: provider, mod: "chat", props: { chat, provider, ...(cwd ? { cwd } : {}) } });
}

/** herdr-web-browser's installer writes how to start it in programs.json. The path differs per machine. */
async function openBrowser() {
  const space = here()?.id;
  let argv;
  try { argv = JSON.parse(await readTextFile(`${appHome()}/programs.json`)).programs["herdr-web-browser"].run; } catch {}
  if (!argv) return problem("Browser", "herdr-web-browser is not in programs.json. Install it again.");
  run("tab.new", { space, argv });
}

function openWorktree(action, width, height) {
  const space = here();
  if (!space) return problem("Worktree", "Open a space first.");
  openOverlay({ mod: "worktree", kind: "dialog", width, height, props: { space: space.id, folder: focused()?.cwd, action } });
}

const SIGNS = { ctrl: "⌃", alt: "⌥", shift: "⇧", cmd: "⌘" };
function shortcut(action) {
  const bound = action && keys().find((k) => k.section === "global" && k.action === action)?.keys;
  return bound ? bound.split("-").map((k) => SIGNS[k] ?? k.toUpperCase()).join("") : "";
}

const rows = (list) => list.filter(Boolean);
const heightOf = (list) => list.reduce((h, x) => h + (x ? ROW : LINE), PAD * 2 + 2);
const topOf = (id) => ITEMS.slice(0, ITEMS.findIndex((x) => x?.id === id)).reduce((h, x) => h + (x ? ROW : LINE), 0);

export default class NewMenu extends View {
  init(_props, cx) {
    this.at = null; // the highlighted row of the menu
    this.open = null; // the item whose submenu shows
    this.sub = null; // the highlighted row of the submenu
    this.handle = cx.focus_handle();
    this.handle.focus();
    cx.spawn(async (cx) => {
      for (;;) {
        const c = await nextCommand();
        const item = c.startsWith("show:") && ITEMS.find((x) => x?.id === c.slice(5));
        if (item?.items) { this.at = this.open = item.id; this.sub = null; }
        cx.notify();
      }
    });
  }

  pick(item) {
    closeOverlay(props().overlay);
    item.act();
  }

  // The pointer crosses other rows on its way to a submenu, so an open one waits a moment before it closes.
  enter(item, cx) {
    this.at = item.id;
    this.sub = null;
    const show = () => { this.open = item.items ? item.id : null; };
    if (!this.open || this.open === item.id) show();
    else cx.timer.after(180, (cx) => {
      if (this.at !== item.id || this.sub) return;
      show();
      cx?.notify?.();
    });
    cx.notify();
  }

  key(e, cx) {
    const item = ITEMS.find((x) => x?.id === this.at);
    const inside = this.sub !== null;
    const list = rows(inside ? item.items : ITEMS);
    const i = list.findIndex((x) => x.id === (inside ? this.sub : this.at));
    const move = (n) => {
      const id = list[i < 0 ? (n > 0 ? 0 : list.length - 1) : (i + n + list.length) % list.length].id;
      if (inside) this.sub = id;
      else { this.at = id; this.open = null; }
    };
    if (e.key === "down") move(1);
    else if (e.key === "up") move(-1);
    else if (e.key === "left") { this.sub = null; this.open = null; }
    else if ((e.key === "right" || e.key === "enter") && !inside && item?.items) { this.open = item.id; this.sub = item.items[0].id; }
    else if (e.key === "enter" && list[i]) return this.pick(list[i]);
    else return;
    cx.notify();
  }

  row(t, item, lit, onEnter) {
    const icon = item.tint ? svg(item.icon).text_color(t.foreground) : image(item.icon);
    return h_flex().id(item.id).h(ROW).px(9).gap(10).rounded(7).items_center().flex_none().cursor_pointer()
      .text_color(t.foreground).when(lit, (el) => el.bg(t.selected))
      .on_hover((on, cx) => { if (on) onEnter(cx); })
      .on_click((_e, cx) => { if (item.items) { this.at = this.open = item.id; cx.notify(); } else this.pick(item); })
      .child(icon.size(14).flex_none())
      .child(div().flex_1().whitespace_nowrap().child(item.name))
      .child(div().text_size(11).text_color(t.dim).child(shortcut(item.key)))
      .when(Boolean(item.items), (el) => el.child(svg("mods/workspace-chrome/chevron-right.svg").size(12).flex_none().text_color(t.dim)));
  }

  panel(t, id, list, draw) {
    return v_flex().id(id).absolute().w(WIDTH).h(heightOf(list)).p(PAD).rounded(10).bg(t.popover).border(1).border_color(t.border).shadow_lg()
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .children(list.map((x) => (x ? draw(x) : div().h(1).mx(4).my(5).flex_none().bg(t.border))));
  }

  render() {
    const t = theme();
    const parent = ITEMS.find((x) => x?.id === this.open);
    return div().id("fpg-new-menu").relative().w(404).h(216).text_size(12.8)
      .track_focus(this.handle).on_key_down((e, cx) => this.key(e, cx))
      // The empty part beside the menu is still the popup: a click there closes it, as anywhere else.
      .on_mouse_down("left", () => closeOverlay(props().overlay))
      .child(this.panel(t, "menu", ITEMS, (x) => this.row(t, x, x.id === this.at, (cx) => this.enter(x, cx))).left(0).top(0))
      .when(Boolean(parent), (el) => el.child(this.panel(t, "submenu", parent.items,
        (x) => this.row(t, x, x.id === this.sub, (cx) => { this.at = parent.id; this.sub = x.id; cx.notify(); })).left(WIDTH + 4).top(topOf(parent.id))));
  }
}
