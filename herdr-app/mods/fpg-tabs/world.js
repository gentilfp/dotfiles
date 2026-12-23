// What is open now: the panes people see, and the chats with their hidden host terminals.

import { exec, panes, spaces, terminals } from "herdr";
import { busyTabs } from "./drag.js";

/** The hidden terminals that run herdr-chat's agents. */
export const hosts = () => terminals().filter((t) => t.labels?.["herdr-chat.role"] === "host" && t.state === "live");

const busy = (t) => ["working", "blocked"].includes(typeof t.status === "string" ? t.status : t.status?.state);

export const isBusy = (chat) => hosts().some((t) => t.labels["herdr-chat.chat"] === chat && busy(t));

/** For drag.js. A host's pane is left out: it takes no room and nobody can drag it. */
export function world() {
  const hidden = new Set(hosts().map((t) => t.address));
  return {
    panes: panes().filter((p) => !p.terminal || !hidden.has(p.terminal)),
    spaces: spaces(),
    busy: busyTabs(hosts().map((t) => ({ tab: t.labels["herdr.tab"], busy: busy(t) }))),
  };
}

/** The props a chat's pane was opened with. Only Herdr's layout document has them. */
export async function chatProps(pane) {
  const ask = (id, method, params) => JSON.stringify({ jsonrpc: "2.0", id, method, params });
  const r = await exec("/bin/sh", ["-c", 'printf "%s\\n" "$1" "$2" | hc connect', "sh",
    ask(1, "hello", { generation: 1 }), ask(2, "doc.get", { name: "herdr-app" })]);
  const answer = r.stdout.split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).find((x) => x?.id === 2);
  if (!answer?.result) throw new Error("Herdr's layout could not be read.");
  const find = (n) => (n?.id === pane ? n : (n?.children ?? []).map(find).find(Boolean));
  for (const s of answer.result.value?.spaces ?? []) for (const t of s.tabs ?? []) {
    const node = find(t.root);
    if (node) return node.content?.mod === "chat" ? node.content.props ?? null : null;
  }
  return null;
}
