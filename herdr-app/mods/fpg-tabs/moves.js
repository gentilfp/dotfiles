// Moves a pane to another tab, or to a tab of its own. Herdr has no command for it (herdr-app#434), so:
// - a terminal leaves its pane (terminal.park) and gets a new one (terminal.keep). Its program keeps running;
// - a chat closes and opens again under the same chat id. herdr-chat then resumes its session. The agent
//   restarts, so only an idle chat moves.
// When Herdr gets pane.move, this file is the only one to change.

import { exec, focused, notify, panes, run, spaces } from "herdr";
import { lastOfSpace, splitOf, stuck, swapsAfter } from "./drag.js";
import { chatProps, hosts, isBusy, world } from "./world.js";

const PROVIDERS = ["pi", "claude", "codex", "agy", "omp", "devin"];

async function until(cx, test, ms) {
  const end = Date.now() + ms;
  for (;;) {
    const v = test();
    if (v || Date.now() >= end) return v;
    await cx.sleep(50);
  }
}

// run() gives no answer in a mod. The command line does, so a refused command stops the move.
async function command(name, args) {
  const r = await exec("herdr-app", ["do", name, JSON.stringify(args)]);
  let out = {};
  try { out = JSON.parse(r.stdout || "{}"); } catch {}
  if (r.code !== 0 || out.error) throw new Error(out.error || r.stderr.trim() || `${name} failed`);
}

const paneById = (id) => panes().find((p) => p.pane === id);
const tabById = (id) => spaces().flatMap((s) => s.tabs).find((c) => c.id === id);

/** Shows the pane's tab, unzoomed, with the pane focused: terminal.keep splits the focused pane. */
async function aimAt(cx, target) {
  const space = spaces().find((s) => s.tabs.some((c) => c.id === target.tab));
  if (space && !space.active) await command("space.select", { id: space.id });
  await command("tab.select", { id: target.tab });
  const zoomed = panes().find((p) => p.tab === target.tab && p.zoomed);
  if (zoomed) await command("pane.zoom", { pane: zoomed.pane });
  await command("pane.focus", { pane: target.pane });
  if (!await until(cx, () => focused()?.pane === target.pane, 2000)) throw new Error("The pane you dropped it on could not be focused.");
}

async function moveTerminal(cx, src, to, name) {
  const { terminal } = src;
  const shown = () => panes().find((p) => p.terminal === terminal);
  await command("terminal.park", { terminal });
  if (!await until(cx, () => !shown(), 4000)) throw new Error("Herdr did not take it out of its pane.");
  try {
    if (to.target) await aimAt(cx, to.target);
    else if (!spaces().find((s) => s.id === to.space)?.active) await command("space.select", { id: to.space });
    await command("terminal.keep", { terminal, place: to.target ? splitOf(to.side) : "tab" });
    if (!await until(cx, shown, 4000)) throw new Error("It did not get a new pane.");
  } catch (e) {
    // It has no pane now but still runs: a tab of its own is better than losing sight of it.
    if (!shown()) await command("terminal.keep", { terminal, place: "tab" }).catch(() => {});
    throw e;
  }
  const pane = shown();
  // Herdr names the new tab after the terminal ("t12"). Without a name it follows the program, as before.
  if (!to.target && !name && tabById(pane.tab)?.name === terminal) run("tab.rename", { id: pane.tab, name: "" });
  return pane;
}

async function moveChat(cx, src, to, name) {
  const p = await chatProps(src.pane);
  if (!p?.chat) throw new Error("This chat's id could not be read.");
  if (p.peek || p.subagent) throw new Error("A sub-agent's chat stays where it is.");
  if (isBusy(p.chat)) throw new Error("The chat is working. Move it when it is idle.");
  const alone = world().panes.filter((x) => x.tab === src.tab).length === 1;
  // A tab closes with its hidden host. In a split, herdr-chat ends the host when its pane goes.
  await command(alone ? "tab.close" : "pane.close", alone ? { id: src.tab, confirmed: true } : { pane: src.pane });
  if (!await until(cx, () => !paneById(src.pane), 4000)) throw new Error("The chat's old pane did not close.");
  await until(cx, () => !hosts().some((t) => t.labels["herdr-chat.chat"] === p.chat), 10000);

  const before = new Set(panes().map((x) => x.pane));
  const fresh = () => panes().find((x) => x.mod === "chat" && !before.has(x.pane));
  const title = name || p.provider || "chat";
  const asTab = () => command("tab.new", { name: title, ...(to.space ? { space: to.space } : {}), mod: "chat", props: p });
  try {
    if (to.target) {
      await aimAt(cx, to.target);
      await command("pane.split", { direction: splitOf(to.side), pane: to.target.pane, mod: "chat", props: p });
    } else await asTab();
    if (!await until(cx, fresh, 4000)) throw new Error("The chat did not get a new pane.");
  } catch (e) {
    if (!fresh()) await asTab().catch(() => {});
    throw e;
  }
  return fresh();
}

/** The name herdr-chat gives the tab of its chat (main.js renameTab), or null with no chat or several there. */
function chatTitle(tab) {
  const there = hosts().filter((t) => t.labels["herdr.tab"] === tab);
  const title = there.length === 1 ? there[0].title ?? "" : "";
  return title ? (title.length > 32 ? title.slice(0, 31).trimEnd() + "…" : title) : null;
}

/** m: { pane, beside, side } or { pane, index, space }, as drag.js's verdict says. */
export async function move(cx, m) {
  const now = world();
  const src = now.panes.find((p) => p.pane === m.pane);
  const label = src?.name || src?.program?.name || src?.title || "the pane";
  try {
    const why = stuck({ ...now, busy: [] }, src);
    if (why) throw new Error(`${why}.`);
    const target = m.beside ? now.panes.find((p) => p.pane === m.beside) : null;
    if (m.beside && !target) throw new Error("The pane you dropped it on is gone.");
    if (target?.pane === src.pane) return;
    if (target?.tab !== src.tab && lastOfSpace(now, src)) throw new Error("It is the last tab of its space, and the space would close.");
    // The name someone gave it, from the pane or from the tab it had for itself.
    const tab = tabById(src.tab);
    const alone = now.panes.filter((p) => p.tab === src.tab).length === 1;
    // Not herdr-chat's own: it calls a tab after its conversation, and does it again in the new place.
    const auto = src.mod === "chat" ? chatTitle(src.tab) : null;
    const given = tab?.named && ![src.terminal, auto, ...PROVIDERS].includes(tab.name) ? tab.name : null;
    const name = src.name || (alone ? given : null);
    const to = target ? { target, side: m.side } : { space: m.space };
    const pane = await (src.terminal ? moveTerminal : moveChat)(cx, src, to, name);
    if (auto && !alone && tabById(src.tab)?.name === auto) run("tab.rename", { id: src.tab, name: "" });
    if (target) {
      if (swapsAfter(m.side)) await command("pane.swap", { pane: pane.pane, target: target.pane });
      if (name) run("pane.rename", { pane: pane.pane, name });
    } else {
      if (name) run("tab.rename", { id: pane.tab, name });
      if (m.index) run("tab.move", { id: pane.tab, index: m.index });
    }
    run("pane.focus", { pane: pane.pane });
  } catch (e) {
    notify({ title: `Could not move ${label}`, body: String(e?.message ?? e), level: "error" });
  }
}

/** The focused pane of a split, to a tab right after the one it is in. */
export function popOut(cx) {
  const at = focused();
  const now = world();
  const src = now.panes.find((p) => p.pane === at?.pane);
  if (!src) return;
  const space = now.spaces.find((s) => s.tabs.some((c) => c.id === src.tab));
  if (now.panes.filter((p) => p.tab === src.tab).length === 1) {
    notify({ title: "It is already its own tab", level: "info", timeout: 2500 });
    return;
  }
  return move(cx, { pane: src.pane, space: space.id, index: space.tabs.findIndex((c) => c.id === src.tab) + 2 });
}

/** A new chat beside the focused pane, in the same folder. */
export function splitChat(provider, direction) {
  const f = focused();
  const space = spaces().find((s) => s.id === f?.space);
  const problem = (body) => notify({ title: "New chat", body, level: "error" });
  if (!f?.pane) return problem("Click a terminal or a chat first. The new chat opens beside it.");
  if (space?.machine) return problem(`This space is on ${space.machine}. Chats run on this computer only.`);
  // A chat has no folder of its own here: its host terminal does. With two chats in the tab, the space's folder is used.
  const near = f.terminal ? [] : hosts().filter((t) => t.labels["herdr.tab"] === f.tab);
  const cwd = f.cwd || (near.length === 1 ? near[0].cwd : null) || space?.folder || null;
  const chat = `c-${Array.from({ length: 8 }, () => Math.floor(Math.random() * 16).toString(16)).join("")}`;
  run("pane.split", { direction, pane: f.pane, mod: "chat", props: { chat, provider, ...(cwd ? { cwd } : {}) } });
}

/** One command of this mod, in the order they come. */
export async function handle(cx, text) {
  if (text === "pop-out") return popOut(cx);
  if (text.startsWith("move:")) return move(cx, JSON.parse(text.slice(5)));
  const [provider, direction] = text.split("-");
  if (PROVIDERS.includes(provider) && (direction === "right" || direction === "down")) splitChat(provider, direction);
}
