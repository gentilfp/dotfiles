// What is installed on this machine, read when the window opens.

import { appHome, exec } from "herdr";

// One line per mod: name, link target (empty for a real folder), mod.json on one line.
const LIST_MODS = `
cd "$1/mods" || exit 1
for d in *; do
  [ -d "$d" ] || continue
  printf '%s\\t%s\\t' "$d" "$(readlink "$d")"
  [ -f "$d/mod.json" ] && tr '\\n\\t' '  ' < "$d/mod.json"
  printf '\\n'
done`;

// keys.json is a link into dotfiles/herdr-app, which also holds third-party.json.
const READ_MANIFEST = `
keys=$(readlink "$1/keys.json") || exit 1
dir=$(dirname "$keys")
printf '%s\\n' "$dir"
cat "$dir/third-party.json"`;

async function sh(script, ...args) {
  const r = await exec("sh", ["-c", script, "sh", ...args]);
  if (r.code !== 0) throw new Error(r.stderr.trim() || `exit code ${r.code}`);
  return r.stdout;
}

function parse(text, fallback) {
  try { return JSON.parse(text); } catch { return fallback; }
}

async function loadMods() {
  const base = appHome();
  const [list, shippedText, manifestText] = await Promise.all([
    sh(LIST_MODS, base),
    sh('cat "$1/installed.json"', base),
    sh(READ_MANIFEST, base).catch(() => ""),
  ]);
  const shipped = parse(shippedText, {});
  const cut = manifestText.indexOf("\n");
  const dotfiles = cut > 0 ? manifestText.slice(0, cut) : null;
  const packages = parse(manifestText.slice(cut + 1), {}).packages ?? [];

  return list.split("\n").filter(Boolean).map((line) => {
    const [name, link, json] = line.split("\t");
    const pack = packages.find((p) => p.mods.includes(name));
    const mod = { name, link, title: parse(json, {}).title ?? "" };
    if (dotfiles && link.startsWith(dotfiles + "/")) return { ...mod, group: "mine", from: "dotfiles" };
    if (pack) return { ...mod, group: "third", from: pack.id, repo: pack.repo };
    if (Object.hasOwn(shipped, name)) return { ...mod, group: "shipped", from: "Herdr" };
    return { ...mod, group: "local", from: link || "a folder in ~/.config/herdr-app/mods" };
  });
}

async function loadPlugins() {
  const r = await exec("herdr", ["plugin", "list", "--json"]);
  if (r.code !== 0) throw new Error(r.stderr.trim() || `exit code ${r.code}`);
  return JSON.parse(r.stdout).result.plugins;
}

/** Each source loads on its own, so one that fails does not hide the other. */
export async function loadSetup() {
  const [mods, plugins] = await Promise.allSettled([loadMods(), loadPlugins()]);
  const unpack = (r) => r.status === "fulfilled" ? { items: r.value } : { items: [], error: String(r.reason?.message ?? r.reason) };
  return { mods: unpack(mods), plugins: unpack(plugins) };
}
