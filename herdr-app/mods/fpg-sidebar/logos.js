// A space's own logo, in place of its color dot. Set it from the space's menu or by dropping an
// image on the space. They live in ~/.config/fpg-herdr, outside the dotfiles repo: logos.json maps
// a space's name (any case) to an SVG or PNG in logos/, and both can also be edited by hand. A
// space that isn't listed keeps its dot, letter or emoji.

import { image } from "gpui-kit";
import { appHome, checking, exec, home, notify, pickFiles, readTextFile, run, setShared, shared, spaces, watchFolder } from "herdr";
import { MOD } from "./folders.js";

const REQUEST = `${MOD}.logo`;
const folder = () => `${home()}/.config/fpg-herdr`;
const listFile = () => `${folder()}/logos.json`;
// Herdr draws images from its own home only, so a link there leads to the folder.
const LINK = "data/fpg-herdr";
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
// A file saveLogo named. Files put in logos/ by hand are never removed.
const MADE = /-[0-9a-z]{8,}\.(svg|png)$/;

let logos = {};

// Keeps the logos as the folder has them, also when another machine's changes arrive. `changed`
// draws the sidebar again.
export async function followLogos(changed) {
  if (!checking()) {
    await exec("sh", ["-c", 'mkdir -p "$1/logos" "$(dirname "$2")" && ln -sfn "$1" "$2"', "sh", folder(), `${appHome()}/${LINK}`]);
  }
  for (;;) {
    // A list saved half-edited keeps the logos as they were.
    await loadLogos().catch(() => null);
    changed();
    if (checking()) return;
    await watchFolder(folder());
  }
}

export async function loadLogos() {
  logos = JSON.parse(await readTextFile(listFile()) ?? "{}");
}

const logoFile = (name) => Object.entries(logos).find(([key]) => same(key, name))?.[1] ?? null;

// The logo for a space's name at this size, or null to keep its usual mark.
export function spaceLogo(name, size) {
  const file = logoFile(name);
  return file ? image(`${LINK}/logos/${file}`).size(size).flex_none().rounded(3) : null;
}

export const hasLogo = (name) => logoFile(name) !== null;

// Gives the space with this name a copy of an image file as its logo; null removes the logo.
export async function saveLogo(name, source) {
  try {
    await loadLogos();
    const old = logoFile(name);
    const next = Object.fromEntries(Object.entries(logos).filter(([key]) => !same(key, name)));
    // A new file name each time, so the old picture isn't drawn from a cache.
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "space";
    const file = source ? `${slug}-${Date.now().toString(36)}.${/\.svg$/i.test(source) ? "svg" : "png"}` : "";
    if (file) next[name.trim()] = file;
    const unused = old && MADE.test(old) && !Object.values(next).includes(old) ? old : "";
    const r = await exec("sh", [`${appHome()}/mods/${MOD}/save-logo`, listFile(), JSON.stringify(next, null, 2), file, source ?? "", unused], { timeout: 15000 });
    if (r.code !== 0) throw new Error(r.stderr.trim() || "Could not save the logo.");
    logos = next;
  } catch (e) {
    notify({ level: "error", title: "Logo not changed", body: String(e?.message ?? e) });
  }
}

// The menu closes before the file picker opens, so it leaves the work to the sidebar:
// "fpg-sidebar.logo" wakes the sidebar, which reads here what was asked.
export function askLogo(space, action) {
  setShared(REQUEST, { space, action });
  run(`${MOD}.logo`);
}

export async function answerLogo() {
  const asked = shared(REQUEST);
  if (!asked) return;
  setShared(REQUEST, null);
  const name = spaces().find((s) => s.id === asked.space)?.name;
  if (!name) return;
  if (asked.action === "remove") return saveLogo(name, null);
  const picked = await pickFiles({ prompt: "Use as logo" });
  if (picked?.length) await saveLogo(name, picked[0]);
}
