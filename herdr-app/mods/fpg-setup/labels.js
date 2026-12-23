// Names for shortcuts and actions.

const MODIFIERS = { ctrl: "⌃", alt: "⌥", shift: "⇧", cmd: "⌘", super: "⌘" };
const ORDER = ["ctrl", "alt", "shift", "cmd", "super"];
const NAMES = {
  left: "←", right: "→", up: "↑", down: "↓", enter: "↩", tab: "⇥", escape: "Esc",
  backspace: "⌫", space: "Space", pageup: "Page Up", pagedown: "Page Down",
};

/** "cmd-shift-k" becomes "⇧⌘K". A sequence of strokes is separated by a space. */
export function shortcut(keys) {
  return keys.split(" ").map((stroke) => {
    // The key itself can be "-", as in "cmd--".
    const key = stroke.endsWith("-") ? "-" : stroke.slice(stroke.lastIndexOf("-") + 1);
    const held = stroke.slice(0, stroke.length - key.length).split("-").filter(Boolean);
    const mods = ORDER.filter((m) => held.includes(m)).map((m) => MODIFIERS[m]).join("");
    return mods + (NAMES[key] ?? (key.length === 1 ? key.toUpperCase() : key[0].toUpperCase() + key.slice(1)));
  }).join(" ");
}

/** The mod a key opens or sends a command to, or null for an app command.
 *  `appCommands` settles names that are both: "pane.zoom" is the app's, though a mod is called "pane". */
export function modOf(action, modNames, appCommands) {
  if (action.startsWith("mod.open:")) return action.slice("mod.open:".length);
  if (appCommands.has(action.split(":")[0])) return null;
  const name = action.split(".")[0];
  return modNames.has(name) ? name : null;
}

export function describe(action, titles) {
  if (action.startsWith("send:")) return "Type " + JSON.stringify(action.slice(5));
  if (action.startsWith("mod.open:")) {
    const name = action.slice("mod.open:".length);
    return titles.get(name) || `Open ${name}`;
  }
  const at = action.indexOf(":");
  const name = at < 0 ? action : action.slice(0, at);
  const words = name.replace(/[._]/g, " ") + (at < 0 ? "" : " " + action.slice(at + 1));
  return words[0].toUpperCase() + words.slice(1);
}
